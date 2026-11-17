import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Contratos de locação > Alterar parcelas (SAX desktop: u_cadastroParcelasLocacao.pas).
 * Grade com as parcelas do contrato (GET /locacao/:id/parcelas); nas em aberto e em prévia dá para trocar o número, o
 * tipo de recebimento, o valor bruto (só com a 449.12: sem ela o campo fica travado e o clique mostra o aviso), o
 * desconto e o vencimento. As regras são conferidas aqui ao digitar e de novo pela API ao gravar
 * (PUT /locacao/:id/parcelas, só com as parcelas alteradas e os valores lidos, para recusar o que outra pessoa mudou).
 */

const SITUACAO = { A: ["warning", "Em aberto"], P: ["info", "Prévia"], F: ["success", "Faturada"], C: ["secondary", "Cancelada"] };
const CAMPOS = ["parcela", "tipo_recebimento", "valor_bruto", "valor_desconto", "vencimento"];
const codigo = $("#id").val();
let contrato = null;
let parcelas = [];
let originais = new Map();
let tipos = [];

const editavel = (p) => p.situacao === "A" || p.situacao === "P";
const centavos = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "1.234,56" ou "1234.56" → número; vazio → null; inválido → NaN. */
function lerValor(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return null;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? centavos(n) : NaN;
}
const nomeTipo = (c) => { const t = tipos.find((x) => Number(x.codigo) === Number(c)); return t ? t.nome : (Number(c) ? `Tipo ${c}` : "Sem tipo"); };
const alterada = (p) => { const o = originais.get(p.controle); return CAMPOS.some((c) => String(o[c] ?? "") !== String(p[c] ?? "")); };
const alteradas = () => parcelas.filter(alterada);
const rotulo = (p) => `Parcela ${p.parcela}${p.imovel_nome ? ` (${p.imovel_nome})` : ""}`;

// ---------------------------------------------------------------- carregar

async function carregar() {
    $("#grade_parcelas tbody").html('<tr><td colspan="8" class="text-muted">Carregando…</td></tr>');
    const [rContrato, rParcelas, rOpcoes] = await Promise.all([
        api_requisicao("GET", `/locacao/${encodeURIComponent(codigo)}`),
        api_requisicao("GET", `/locacao/${encodeURIComponent(codigo)}/parcelas`),
        tipos.length ? Promise.resolve(null) : api_requisicao("GET", "/locacao/opcoes"),
    ]);
    if (!rContrato.ok || !rParcelas.ok) {
        $("#grade_parcelas tbody").html('<tr><td colspan="8" class="text-danger">Não foi possível carregar as parcelas.</td></tr>');
        return avisarErroApi(rContrato.ok ? rParcelas : rContrato, "Não foi possível carregar o contrato");
    }
    contrato = rContrato.dados;
    if (rOpcoes && rOpcoes.ok) tipos = (rOpcoes.dados && rOpcoes.dados.tipos_recebimento) || [];
    parcelas = ((rParcelas.dados && rParcelas.dados.data) || []).map((p) => ({ ...p, valor_bruto: centavos(p.valor_bruto), valor_desconto: centavos(p.valor_desconto) }));
    originais = new Map(parcelas.map((p) => [p.controle, { ...p }]));
    desenharCabecalho();
    desenharFiltroImovel();
    desenharTipos();
    desenhar();
}

function desenharCabecalho() {
    const c = contrato;
    $("#subtitulo_contrato").html(`${escapar(c.locatario_nome || `Locatário ${c.locatario}`)} · vigência ${dataBr(c.vigencia_inicial)} a ${dataBr(c.vigencia_final)} · ${escapar(c.empresa_nome || `Empresa ${c.filial}`)}`);
    const avisos = [];
    if (c.situacao === "C") avisos.push("Contrato cancelado: as parcelas não faturadas foram canceladas e não podem ser alteradas.");
    else if (c.situacao === "I") avisos.push("Contrato inativo: as parcelas não faturadas foram canceladas ao desativar. Ative o contrato para alterá-las.");
    if (c.data_aprovacao) avisos.push(`Contrato aprovado em ${dataBr(c.data_aprovacao)}: confira com a administração antes de mudar valores e vencimentos.`);
    avisos.push('Calcular as parcelas de novo no cadastro do contrato refaz as parcelas em aberto e desfaz as alterações feitas aqui.');
    $("#aviso_contrato").toggleClass("d-none", !avisos.length).toggleClass("alert-warning", c.situacao !== "A" || !!c.data_aprovacao).toggleClass("alert-info", c.situacao === "A" && !c.data_aprovacao)
        .html(avisos.map((a) => `<div><i class="fas fa-info-circle mr-1"></i>${a}</div>`).join(""));
}

function desenharFiltroImovel() {
    const imoveis = new Map();
    parcelas.forEach((p) => imoveis.set(`${p.tipo_imovel}|${p.imovel}`, p.imovel_nome || `Imóvel ${p.imovel}`));
    const atual = $("#filtro_imovel").val();
    $("#filtro_imovel").html('<option value="">Todos</option>' + [...imoveis].map(([k, n]) => `<option value="${escapar(k)}">${escapar(n)}</option>`).join("")).val(imoveis.has(atual) ? atual : "");
    $("#grupo_filtro_imovel").toggleClass("d-none", imoveis.size < 2);
}

function desenharTipos() {
    const opcoes = tipos.map((t) => `<option value="${escapar(t.codigo)}">${escapar(t.codigo)} - ${escapar(t.nome)}</option>`).join("");
    $("#tipo_todas").html(`<option value="">Selecione…</option>${opcoes}`);
    if (contrato && contrato.tipo_recebimento) $("#tipo_todas").val(String(contrato.tipo_recebimento));
}

// ---------------------------------------------------------------- grade

function visiveis() {
    const sit = $("#filtro_situacao").val();
    const imovel = $("#filtro_imovel").val();
    return parcelas.filter((p) => (sit === "todas" || (sit === "abertas" ? editavel(p) : p.situacao === sit))
        && (!imovel || `${p.tipo_imovel}|${p.imovel}` === imovel));
}

function opcoesTipo(atual) {
    const lista = tipos.some((t) => Number(t.codigo) === Number(atual)) ? tipos : [{ codigo: atual, nome: Number(atual) ? `Tipo ${atual} (inativo)` : "Sem tipo" }, ...tipos];
    return lista.map((t) => `<option value="${escapar(t.codigo)}"${Number(t.codigo) === Number(atual) ? " selected" : ""}>${escapar(Number(t.codigo) ? `${t.codigo} - ${t.nome}` : t.nome)}</option>`).join("");
}

function linha(p) {
    const [cor, texto] = SITUACAO[p.situacao] || ["light", p.situacao];
    const selo = `<span class="badge badge-${cor}">${texto}</span>${p.alterou_vencimento === "S" || (originais.get(p.controle) || {}).vencimento !== p.vencimento ? ' <span class="venc-alterado text-muted" title="Vencimento alterado manualmente">venc. alterado</span>' : ""}`;
    const periodo = p.inicio ? `<div class="grid-subtitulo grid-numero">${dataBr(p.inicio)} a ${dataBr(p.fim)}</div>` : "";
    const comum = `<td data-rotulo="Imóvel / período"><div><div>${escapar(p.imovel_nome || p.imovel)}</div>${periodo}</div></td>`;
    if (!editavel(p)) {
        return `<tr class="parcela-travada situacao-${p.situacao}" data-controle="${p.controle}">
            <td data-rotulo="Parcela" class="grid-numero">${escapar(p.parcela)}</td>${comum}
            <td data-rotulo="Tipo de recebimento">${escapar(nomeTipo(p.tipo_recebimento))}</td>
            <td data-rotulo="Bruto" class="text-right grid-numero">${moeda(p.valor_bruto)}</td>
            <td data-rotulo="Desconto" class="text-right grid-numero">${moeda(p.valor_desconto)}</td>
            <td data-rotulo="Valor" class="text-right grid-numero">${moeda(p.valor)}</td>
            <td data-rotulo="Vencimento" class="grid-numero">${dataBr(p.vencimento) || "—"}</td>
            <td data-rotulo="Situação">${selo}</td></tr>`;
    }
    const aviso = avisoPermissao("valor_bruto");
    const bruto = aviso
        ? `<input type="text" class="form-control campo-valor" value="${numeroBr(p.valor_bruto)}" readonly data-sem-permissao="${escapar(aviso)}" title="Alterar o valor bruto exige a permissão 449.12" aria-label="Valor bruto da parcela ${escapar(p.parcela)}">`
        : `<input type="text" inputmode="decimal" class="form-control campo-valor" data-campo="valor_bruto" value="${numeroBr(p.valor_bruto)}" aria-label="Valor bruto da parcela ${escapar(p.parcela)}">`;
    return `<tr class="${alterada(p) ? "parcela-alterada" : ""}" data-controle="${p.controle}">
        <td data-rotulo="Parcela"><input type="number" min="1" step="1" inputmode="numeric" class="form-control campo-parcela" data-campo="parcela" value="${escapar(p.parcela)}" aria-label="Número da parcela"></td>${comum}
        <td data-rotulo="Tipo de recebimento"><select class="form-control campo-tipo" data-campo="tipo_recebimento" aria-label="Tipo de recebimento da parcela ${escapar(p.parcela)}">${opcoesTipo(p.tipo_recebimento)}</select></td>
        <td data-rotulo="Bruto" class="text-right">${bruto}</td>
        <td data-rotulo="Desconto" class="text-right"><input type="text" inputmode="decimal" class="form-control campo-valor" data-campo="valor_desconto" value="${numeroBr(p.valor_desconto)}" aria-label="Desconto da parcela ${escapar(p.parcela)}"></td>
        <td data-rotulo="Valor" class="text-right grid-numero valor-parcela">${moeda(p.valor)}</td>
        <td data-rotulo="Vencimento"><input type="date" class="form-control campo-data" data-campo="vencimento" value="${escapar(p.vencimento || "")}" min="${escapar(contrato.vigencia_inicial || "")}" max="${escapar(contrato.vigencia_final || "")}" aria-label="Vencimento da parcela ${escapar(p.parcela)}"></td>
        <td data-rotulo="Situação">${selo}</td></tr>`;
}

function desenhar() {
    const lista = visiveis();
    $("#grade_parcelas tbody").html(lista.length ? lista.map(linha).join("")
        : `<tr><td colspan="8" class="text-muted">${parcelas.length ? "Nenhuma parcela com estes filtros." : "Este contrato não tem parcelas. Calcule as parcelas no cadastro do contrato."}</td></tr>`);
    atualizarTotais();
}

function atualizarTotais() {
    const validas = parcelas.filter((p) => p.situacao !== "C");
    const soma = (lista, campo) => lista.reduce((t, p) => t + (Number(p[campo]) || 0), 0);
    $("#total_bruto").text(moeda(soma(validas, "valor_bruto")));
    $("#total_desconto").text(moeda(soma(validas, "valor_desconto")));
    $("#total_valor").text(moeda(soma(validas, "valor")));
    $("#total_faturado").text(moeda(soma(parcelas.filter((p) => p.situacao === "F"), "valor")));
    const abertas = parcelas.filter(editavel).length;
    const n = alteradas().length;
    $("#resumo_parcelas").html(`${visiveis().length} de ${parcelas.length} parcela(s) · ${abertas} em aberto ou em prévia${n ? ` · <b>${n} alterada(s), ainda não gravada(s)</b>` : ""}`);
    $("#btn_gravar").prop("disabled", !n).html(`<i class="fas fa-save mr-1"></i> Gravar alterações${n ? ` (${n})` : ""}`);
}

// ---------------------------------------------------------------- edição (as mesmas regras do desktop; a API confere de novo)

function recusar($campo, mensagem, valorAnterior) {
    toastr["warning"](mensagem, "Parcela");
    $campo.val(valorAnterior).addClass("is-invalid");
    setTimeout(() => $campo.removeClass("is-invalid"), 2500);
}

function aoMudar() {
    const $campo = $(this);
    const p = parcelas.find((x) => x.controle === Number($campo.closest("tr").data("controle")));
    if (!p || !editavel(p)) return;
    const campo = $campo.data("campo");
    const nome = rotulo(p);

    if (campo === "parcela") {
        const n = Number($campo.val());
        const total = parcelas.filter((x) => x.imovel === p.imovel && x.tipo_imovel === p.tipo_imovel).length;
        if (!Number.isInteger(n) || n < 1 || n > total) return recusar($campo, `${nome}: o número deve ser de 1 a ${total} (parcelas deste imóvel).`, p.parcela);
        p.parcela = n;
    } else if (campo === "vencimento") {
        const v = $campo.val();
        if (!v) return recusar($campo, `${nome}: informe o vencimento.`, p.vencimento);
        if ((contrato.vigencia_inicial && v < contrato.vigencia_inicial) || (contrato.vigencia_final && v > contrato.vigencia_final)) {
            return recusar($campo, `${nome}: o vencimento fica fora da vigência do contrato (${dataBr(contrato.vigencia_inicial)} a ${dataBr(contrato.vigencia_final)}).`, p.vencimento);
        }
        p.vencimento = v;
    } else if (campo === "valor_bruto") {
        const b = lerValor($campo.val());
        if (b === null || Number.isNaN(b) || b < 0) return recusar($campo, `${nome}: o valor bruto não pode ser vazio nem negativo.`, numeroBr(p.valor_bruto));
        if (b < p.valor_desconto) return recusar($campo, `${nome}: o valor bruto não pode ser menor que o desconto (${numeroBr(p.valor_desconto)}).`, numeroBr(p.valor_bruto));
        p.valor_bruto = b;
    } else if (campo === "valor_desconto") {
        const d = lerValor($campo.val()) ?? 0;
        if (Number.isNaN(d) || d < 0) return recusar($campo, `${nome}: o desconto não pode ser negativo.`, numeroBr(p.valor_desconto));
        if (d > p.valor_bruto) return recusar($campo, `${nome}: o desconto não pode ser maior que o valor bruto (${numeroBr(p.valor_bruto)}).`, numeroBr(p.valor_desconto));
        p.valor_desconto = d;
    } else if (campo === "tipo_recebimento") {
        p.tipo_recebimento = Number($campo.val()) || 0;
    }
    p.valor = centavos(p.valor_bruto - p.valor_desconto);
    // Redesenha só a linha (mantém o foco no próximo campo ao usar Tab)
    const $linha = $campo.closest("tr");
    $linha.toggleClass("parcela-alterada", alterada(p)).find(".valor-parcela").text(moeda(p.valor));
    if (campo === "valor_bruto" || campo === "valor_desconto") $campo.val(numeroBr(p[campo]));
    atualizarTotais();
}

function tipoParaTodas() {
    const t = Number($("#tipo_todas").val());
    if (!t) return Swal.fire({ icon: "warning", title: "Tipo de recebimento", text: "Escolha o tipo de recebimento." }).then(() => $("#tipo_todas").trigger("focus"));
    const mudar = parcelas.filter((p) => editavel(p) && Number(p.tipo_recebimento) !== t);
    if (!mudar.length) return Swal.fire({ icon: "info", title: "Tipo de recebimento", text: "Nenhuma parcela em aberto ou em prévia com outro tipo de recebimento." });
    mudar.forEach((p) => { p.tipo_recebimento = t; });
    desenhar();
    toastr["info"](`${mudar.length} parcela(s) com o tipo de recebimento trocado. Clique em "Gravar alterações" para confirmar.`, "Tipo de recebimento");
}

/** Números repetidos no mesmo imóvel (fora as canceladas). */
function repetidas() {
    const vistos = new Set();
    const saida = new Set();
    parcelas.filter((p) => p.situacao !== "C").forEach((p) => {
        const chave = `${p.tipo_imovel}|${p.imovel}|${p.parcela}`;
        if (vistos.has(chave)) saida.add(`Parcela ${p.parcela} do imóvel ${p.imovel_nome || p.imovel}`);
        vistos.add(chave);
    });
    return [...saida];
}

const listaHtml = (itens) => `<ul class="text-left mb-0">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;

async function gravar() {
    const lista = alteradas();
    if (!lista.length) return Swal.fire({ icon: "info", title: "Parcelas", text: "Nenhuma parcela foi alterada." });
    const rep = repetidas();
    const confirma = await Swal.fire({
        icon: rep.length ? "warning" : "question",
        title: rep.length ? "Números de parcela repetidos" : `Gravar ${lista.length} parcela(s) alterada(s)?`,
        html: rep.length ? `<p>Há números de parcela repetidos no mesmo imóvel:</p>${listaHtml(rep)}<p class="mt-2 mb-0">Deseja gravar assim mesmo?</p>`
            : `${listaHtml(lista.map(rotulo))}`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
    });
    if (!confirma.isConfirmed) return;
    const corpo = {
        confirmar_repetidas: rep.length ? "S" : "N",
        parcelas: lista.map((p) => {
            const o = originais.get(p.controle);
            const item = { controle: p.controle, original: Object.fromEntries(CAMPOS.map((c) => [c, o[c]])) };
            CAMPOS.forEach((c) => { if (String(o[c] ?? "") !== String(p[c] ?? "")) item[c] = p[c]; });
            return item;
        }),
    };
    const $botao = $("#btn_gravar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/locacao/${encodeURIComponent(codigo)}/parcelas`, corpo);
    if (!r.ok) {
        $botao.prop("disabled", false);
        const erros = (r.dados && Array.isArray(r.dados.erros)) ? r.dados.erros : [];
        if ((r.status === 409 || r.status === 422) && erros.length) {
            const mudou = r.status === 409;
            await Swal.fire({
                icon: "warning",
                title: mudou ? "Parcelas mudaram enquanto a tela estava aberta" : "Revise as parcelas",
                html: `${listaHtml(erros)}${mudou ? '<p class="mt-2 mb-0">Clique em "Atualizar" para carregar as parcelas como estão agora e faça as alterações de novo.</p>' : ""}`,
            });
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar as parcelas");
    }
    toastr["success"]((r.dados && r.dados.message) || "Parcelas alteradas.", "Sucesso");
    // Histórico já aberto: recarrega a página para ele mostrar a alteração (fechado, ele carrega ao abrir)
    if ($("#secao_historico").hasClass("show")) return location.reload();
    await carregar();
}

async function atualizar() {
    if (alteradas().length) {
        const r = await Swal.fire({ icon: "question", title: "Descartar as alterações?", text: "As alterações ainda não gravadas serão descartadas. Deseja atualizar a lista?", showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Voltar" });
        if (!r.isConfirmed) return;
    }
    carregar();
}

$(function () {
    $("#grade_parcelas").on("change", "[data-campo]", aoMudar);
    $("#filtro_situacao, #filtro_imovel").on("change", desenhar);
    $("#btn_tipo_todas").on("click", tipoParaTodas);
    $("#btn_gravar").on("click", gravar);
    $("#btn_atualizar").on("click", atualizar);
    // Aviso de alterações não gravadas ao sair
    window.addEventListener("beforeunload", (e) => { if (alteradas().length) { e.preventDefault(); e.returnValue = ""; } });
    $("#btn_voltar").attr("href", `${base()}/realty/leases/view/${encodeURIComponent(codigo)}`);
    iniciarHistorico({ tabela: "locacoes", registroId: codigo });
    carregar();
});
