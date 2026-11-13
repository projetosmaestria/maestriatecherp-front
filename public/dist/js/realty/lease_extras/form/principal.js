import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarLocacao, nomeLocatario } from "../../../helpers/buscas/locacao.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Cadastro do lançamento extra da locação (criar, editar e visualizar), como u_cadastroExtraLocacao.pas:
 *   - locação (número digitado ou busca de locação; só ativas das empresas liberadas), imóvel da locação, serviço,
 *     cobrança ou desconto, valor (maior que zero), repassar ao proprietário, somar na base do IR e observação;
 *   - na inclusão: quantidade de parcelas (1 a 120), vencimento da 1ª e dia do vencimento das seguintes (no mês
 *     seguinte, limitado ao último dia do mês); a prévia das parcelas aparece antes de salvar; cada parcela tem o
 *     valor cheio e todas são gravadas juntas;
 *   - na alteração: um lançamento (vencimento no lugar das parcelas); faturado e cancelado não são alterados; em aberto
 *     já numa ordem de aluguel pede confirmação;
 *   - lançamento igual já gravado (mesma locação, imóvel, serviço, vencimento e valor) pede confirmação.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 para a duplicidade).
 */

const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturado</span>',
    C: '<span class="badge badge-secondary">Cancelado</span>',
};
const AJUDA_DEB_CRE = { C: "Cobrar do locatário: soma ao aluguel.", D: "Descontar do locatário: abate do aluguel." };
const SITUACAO_LOCACAO = { I: "inativa", C: "cancelada" };
const MAX_PARCELAS = 120;

let modo = "create";
let alterado = false;
let registro = null;
let locacao = null;

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inteiro = (seletor) => Number.parseInt($(seletor).val(), 10);
const lerValor = () => Number(String($("#valor").val() || "").replace(",", "."));

/** Datas das parcelas: a 1ª na data informada; as seguintes no mês seguinte, no dia escolhido (até o último dia do mês). */
function datasDasParcelas(primeira, quantidade, dia) {
    const [ano, mes] = primeira.split("-").map(Number);
    const datas = [primeira];
    for (let i = 1; i < quantidade; i++) {
        const alvo = new Date(Date.UTC(ano, mes - 1 + i, 1));
        const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
        alvo.setUTCDate(Math.min(dia, ultimo));
        datas.push(alvo.toISOString().slice(0, 10));
    }
    return datas;
}

/** Prévia das parcelas (só na inclusão). */
function desenharPrevia() {
    if (modo !== "create") return;
    const primeira = $("#vencimento").val();
    const qtd = inteiro("#parcelas");
    const dia = inteiro("#dia_vencimento");
    const $previa = $("#previa_parcelas");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(primeira || "")) return $previa.text("Informe o vencimento da 1ª parcela.");
    if (!(qtd >= 1 && qtd <= MAX_PARCELAS)) return $previa.text(`A quantidade de parcelas deve ficar entre 1 e ${MAX_PARCELAS}.`);
    if (qtd > 1 && !(dia >= 1 && dia <= 31)) return $previa.text("O dia do vencimento das seguintes deve ficar entre 1 e 31.");
    const valor = lerValor() > 0 ? lerValor() : 0;
    const desconto = $("#deb_cre").val() === "D";
    const linhas = datasDasParcelas(primeira, qtd, dia || 1).map((d, i) => `<tr><td class="grid-numero">${i + 1}</td><td>${dataBr(d)}</td>
        <td class="text-right grid-numero${desconto ? " text-danger" : ""}">${valor ? `${desconto ? "−" : "+"} ${moeda(valor)}` : "—"}</td></tr>`).join("");
    $previa.removeClass("text-muted").html(`
        <div class="table-responsive" style="max-height:260px;overflow:auto">
            <table class="table table-sm grid-padrao mb-1">
                <thead><tr><th>Parcela</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead>
                <tbody>${linhas}</tbody>
            </table>
        </div>
        <div class="text-muted">${qtd} ${qtd === 1 ? "lançamento" : "lançamentos"}${valor ? ` · total de ${desconto ? "descontos" : "cobranças"}: ${moeda(valor * qtd)}` : ""}</div>`);
}

function atualizarAjudaDebCre() {
    $("#ajuda_deb_cre").text(AJUDA_DEB_CRE[$("#deb_cre").val()] || "");
}

/** Texto de apoio da locação: locatário, empresa, vigência e a situação quando não está ativa. */
function desenharLocacao() {
    $("#alerta_locacao").addClass("d-none").text("");
    if (!locacao) return;
    const vigencia = [dataBr(locacao.vigencia_inicial), dataBr(locacao.vigencia_final)].filter(Boolean).join(" a ");
    $("#info_locacao").html(`<b>${escapar(nomeLocatario(locacao))}</b> · empresa ${escapar(locacao.filial)}${locacao.empresa_nome ? ` - ${escapar(locacao.empresa_nome)}` : ""}${vigencia ? ` · vigência ${vigencia}` : ""}`);
    const mesma = registro && Number(registro.locacao) === Number(locacao.numero);
    if (locacao.situacao !== "A") {
        $("#alerta_locacao").removeClass("d-none").text(mesma
            ? `Atenção: a locação está ${SITUACAO_LOCACAO[locacao.situacao] || "inativa"}.`
            : `A locação está ${SITUACAO_LOCACAO[locacao.situacao] || "inativa"}: não recebe lançamentos novos.`);
    }
}

/** Imóveis da locação no select (valor "imóvel|tipo"); `selecionar`: o imóvel a deixar escolhido. */
function desenharImoveis(selecionar = "") {
    const $sel = $("#imovel").empty();
    const imoveis = locacao ? locacao.imoveis : [];
    if (!locacao) { $sel.append(new Option("Escolha antes a locação", "")); return; }
    if (!imoveis.length) { $sel.append(new Option("A locação não tem imóvel ativo", "")); return; }
    if (imoveis.length > 1 && !selecionar) $sel.append(new Option("Escolha o imóvel", ""));
    imoveis.forEach((i) => $sel.append(new Option(`${String(i.imovel).padStart(4, "0")} / ${i.nome || `Imóvel ${i.imovel}`}${i.tipo_imovel === "S" ? " (sub-box)" : ""}${i.ativo === "N" ? " - inativo" : ""}`, `${i.imovel}|${i.tipo_imovel}`)));
    // Com um só imóvel, já vem escolhido
    $sel.val(selecionar || (imoveis.length === 1 ? `${imoveis[0].imovel}|${imoveis[0].tipo_imovel}` : ""));
}

/** Lê a locação digitada ou escolhida (GET /locacao_extra/locacao/:numero) e monta o select de imóveis. */
async function carregarLocacao(selecionar = "") {
    const numero = inteiro("#locacao");
    locacao = null;
    $("#info_locacao").text("Carregando a locação...");
    if (!(numero > 0)) {
        $("#info_locacao").text("Digite o número ou busque pelo locatário, imóvel ou empresa (só locações ativas das empresas liberadas para você).");
        desenharImoveis();
        return;
    }
    const [imovel, tipo] = String(selecionar || "").split("|");
    const resultado = await api_requisicao("GET", `/locacao_extra/locacao/${numero}${imovel ? `?incluir=${encodeURIComponent(imovel)}&tipo=${encodeURIComponent(tipo || "B")}` : ""}`);
    if (!resultado.ok) {
        $("#info_locacao").text("");
        $("#alerta_locacao").removeClass("d-none").text(resultado.status === 404 ? `Locação ${numero} não encontrada nas empresas liberadas para você.` : "Não foi possível carregar a locação agora.");
        desenharImoveis();
        return;
    }
    locacao = resultado.dados;
    desenharLocacao();
    desenharImoveis(selecionar);
}

function escolherLocacao() {
    // Busca de locação única do projeto (helpers/buscas/locacao.js): só as ativas
    buscarLocacao({
        titulo: "Locação",
        aoSelecionar: (r) => {
            $("#locacao").val(r.numero).removeClass("is-invalid");
            marcarAlterado();
            carregarLocacao().then(() => $("#imovel").trigger("focus"));
        },
    });
}

function escolherServico() {
    // Busca de serviço única do projeto (helpers/buscas/servico.js): só os ativos
    buscarServico({
        titulo: "Serviço",
        aoSelecionar: (s) => {
            $("#servico").val(s.codigo);
            $("#servico_texto").val(textoServico(s)).removeClass("is-invalid");
            marcarAlterado();
            $("#valor").trigger("focus");
        },
    });
}

function preencher(r) {
    registro = r;
    $("#locacao").val(r.locacao);
    $("#info_locacao").html(`<b>${escapar(r.locatario_nome || `Cliente ${r.locatario}`)}</b> · empresa ${escapar(r.filial)}${r.empresa_nome ? ` - ${escapar(r.empresa_nome)}` : ""}`);
    $("#servico").val(r.servico);
    $("#servico_texto").val(`${r.servico} - ${r.servico_nome}`);
    $("#deb_cre").val(r.deb_cre === "D" ? "D" : "C");
    $("#valor").val(Number(r.valor || 0).toFixed(2));
    $("#vencimento").val(r.vencimento || "");
    $("#parcela_texto").text(r.parcela || "—");
    $("#repassar").prop("checked", r.repassar === "S");
    $("#soma_base_ir").prop("checked", r.soma_base_ir === "S");
    $("#observacao").val(r.observacao || "");
    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao));
    $("#ordem_texto").text(r.ordem || "—");
    $("#repasse_texto").html(SITUACOES[r.situacao_repasse] || "—");
    $("#empresa_texto").text(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`);
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");
    atualizarAjudaDebCre();

    const avisos = {
        F: "Lançamento faturado: não pode ser alterado nem excluído.",
        C: "Lançamento cancelado (a locação foi cancelada ou desativada): não pode ser alterado, mas pode ser excluído.",
        P: `Lançamento na ordem de faturamento prévia nº ${escapar(r.ordem)}: pode ser alterado (o próximo faturamento usa o valor novo), mas não excluído.`,
    };
    const aviso = avisos[r.situacao] || (r.ordem ? `Lançamento em aberto já na ordem de aluguel nº ${escapar(r.ordem)}.` : "");
    if (aviso) $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-${r.situacao === "A" ? "exclamation-triangle" : "lock"} mr-1"></i> ${aviso}`);
    if (r.situacao === "F" || r.situacao === "C") {
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").on("click", (e) => e.preventDefault());
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/locacao_extra/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar o lançamento");
        location.href = `${urlBase()}/realty/lease_extras`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && (registro.situacao === "F" || registro.situacao === "C")) {
        await Swal.fire({ icon: "info", title: "Lançamento não pode ser alterado", text: registro.situacao === "F" ? "Este lançamento já foi faturado definitivamente." : "Este lançamento foi cancelado." });
        location.href = `${urlBase()}/realty/lease_extras/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    const imovel = `${registro.imovel}|${registro.tipo_imovel}`;
    if (leitura()) {
        $("#imovel").empty().append(new Option(`${String(registro.imovel).padStart(4, "0")} / ${registro.imovel_nome || `Imóvel ${registro.imovel}`}`, imovel));
    } else {
        await carregarLocacao(imovel);
    }
    return true;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!(inteiro("#locacao") > 0)) pendentes.push({ campo: "#locacao", texto: "Locação" });
    else if (!locacao) pendentes.push({ campo: "#locacao", texto: "Locação não encontrada nas empresas liberadas para você" });
    else if (locacao.situacao !== "A" && !(registro && Number(registro.locacao) === Number(locacao.numero))) {
        pendentes.push({ campo: "#locacao", texto: `A locação está ${SITUACAO_LOCACAO[locacao.situacao] || "inativa"}: não recebe lançamentos novos` });
    }
    if (!$("#imovel").val()) pendentes.push({ campo: "#imovel", texto: "Imóvel da locação" });
    if (!$("#servico").val()) pendentes.push({ campo: "#servico_texto", texto: "Serviço" });
    const valor = lerValor();
    if (!(valor > 0)) pendentes.push({ campo: "#valor", texto: "Valor (maior que zero)" });
    else if (valor > 99999999.99) pendentes.push({ campo: "#valor", texto: "Valor: no máximo 99.999.999,99" });
    if (!$("#vencimento").val()) pendentes.push({ campo: "#vencimento", texto: modo === "create" ? "Vencimento da 1ª parcela" : "Vencimento" });
    if (modo === "create") {
        const qtd = inteiro("#parcelas");
        if (!(qtd >= 1 && qtd <= MAX_PARCELAS)) pendentes.push({ campo: "#parcelas", texto: `Quantidade de parcelas (1 a ${MAX_PARCELAS})` });
        else if (qtd > 1 && !(inteiro("#dia_vencimento") >= 1 && inteiro("#dia_vencimento") <= 31)) pendentes.push({ campo: "#dia_vencimento", texto: "Dia do vencimento das seguintes (1 a 31)" });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

/** Confirmações antes de gravar: quantidade de parcelas (inclusão) ou lançamento já numa ordem de aluguel (alteração). */
async function confirmarAntes() {
    if (modo === "create") {
        const qtd = inteiro("#parcelas");
        const r = await Swal.fire({
            icon: "question",
            title: qtd > 1 ? `Gravar ${qtd} lançamentos?` : "Gravar o lançamento?",
            html: qtd > 1
                ? `Serão gravadas ${qtd} parcelas de ${moeda(lerValor())}, de ${dataBr($("#vencimento").val())} em diante (veja a prévia das parcelas).`
                : `Lançamento de ${moeda(lerValor())} com vencimento em ${dataBr($("#vencimento").val())}.`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
        });
        return r.isConfirmed;
    }
    if (registro && registro.situacao === "A" && Number(registro.ordem) > 0) {
        const r = await Swal.fire({
            icon: "warning",
            title: "Lançamento já numa ordem de aluguel",
            html: `Este lançamento já está na ordem de aluguel nº <b>${escapar(registro.ordem)}</b>. A alteração vale para a ordem (se mudar o vencimento para fora do período dela, confira a ordem no SAX desktop). Deseja continuar?`,
            showCancelButton: true, confirmButtonText: "Alterar assim mesmo", cancelButtonText: "Voltar",
        });
        return r.isConfirmed;
    }
    return true;
}

async function enviar(dados) {
    return modo === "edit"
        ? api_requisicao("PUT", "/locacao_extra/" + encodeURIComponent($("#id").val()), dados)
        : api_requisicao("POST", "/locacao_extra/", dados);
}

async function salvar() {
    if (!validar()) return;
    if (!(await confirmarAntes())) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    const [imovel, tipo] = String($("#imovel").val()).split("|");
    const dados = {
        locacao: inteiro("#locacao"),
        imovel: Number(imovel),
        tipo_imovel: tipo || "B",
        servico: Number($("#servico").val()),
        vencimento: $("#vencimento").val(),
        deb_cre: $("#deb_cre").val(),
        valor: lerValor(),
        repassar: $("#repassar").is(":checked") ? "S" : "N",
        soma_base_ir: $("#soma_base_ir").is(":checked") ? "S" : "N",
        observacao: $("#observacao").val().trim(),
    };
    if (modo === "create") {
        dados.parcelas = inteiro("#parcelas");
        dados.dia_vencimento = inteiro("#dia_vencimento") || Number(dados.vencimento.slice(8, 10));
    }
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 com a duplicidade); os dados ficam na tela
    let resultado = await enviar(dados);
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.duplicidade) {
        const r = await Swal.fire({
            icon: "warning", title: "Possível lançamento repetido", text: resultado.mensagem,
            showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) { restaurarBotao(); return; }
        resultado = await enviar({ ...dados, confirmar_duplicidade: "S" });
    }
    if (!resultado.ok) {
        restaurarBotao();
        avisarErroApi(resultado, "Não foi possível salvar o lançamento");
        return;
    }

    alterado = false;
    const d = resultado.dados || {};
    const avisos = d.avisos || [];
    const qtd = Array.isArray(d.registros) ? d.registros.length : 1;
    const voltar = () => (location.href = `${urlBase()}/realty/lease_extras${modo === "edit" || qtd > 1 ? "" : d.codigo ? `/view/${encodeURIComponent(d.codigo)}` : ""}`);
    const titulo = modo === "edit" ? "Lançamento atualizado" : qtd > 1 ? `${qtd} lançamentos gravados` : `Lançamento ${d.codigo} cadastrado`;
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        if (modo === "create") {
            // Padrões do desktop: 1 parcela vencendo hoje, dia 10 para as seguintes, cobrança
            $("#vencimento").val(hoje());
            $("#deb_cre").val("C");
            atualizarAjudaDebCre();
            desenharPrevia();
        } else {
            iniciarHistorico({ tabela: "locacao_extras", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (leitura()) return;

        $("#btn_buscar_locacao").on("click", escolherLocacao);
        $("#locacao").on("change", () => { marcarAlterado(); carregarLocacao(); });
        $("#locacao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#locacao").trigger("change"); } });
        $("#btn_buscar_servico, #servico_texto").on("click", escolherServico);
        $("#deb_cre").on("change", () => { atualizarAjudaDebCre(); desenharPrevia(); });
        $("#vencimento, #parcelas, #dia_vencimento, #valor").on("change input", desenharPrevia);

        $("#form-extra").on("input change", marcarAlterado);
        $("#form-extra").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#locacao").trigger("focus");
        else $("#valor").trigger("focus");
    });
}
