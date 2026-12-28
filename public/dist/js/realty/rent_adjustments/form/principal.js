import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarLocacao, nomeLocatario } from "../../../helpers/buscas/locacao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { SITUACOES, percentual, periodo } from "../utils/listagem.js";
import { configurarAcoes, ligarAcoesReajuste, itensMenu, lembrar } from "../utils/acoes.js";

/*
 * Cadastro do reajuste anual de aluguel (criar, editar e visualizar), como u_cadastroReajusteAluguel.pas:
 *   - empresa, índice financeiro, mês e ano (padrão: o mês atual), variação do índice (digitada ou somada dos meses do
 *     índice) e observação; os períodos (variação e aplicado) são preenchidos pelo mês/ano e podem ser ajustados;
 *   - locações: todas as que fazem aniversário no mês ou só as escolhidas (filtro);
 *   - "Calcular a lista" (POST /reajuste_aluguel/calcular): os contratos que entram, um item por imóvel, com o valor
 *     atual e o reajustado, e os que ficaram de fora com o motivo; o usuário pode tirar locações da lista antes de
 *     salvar. Mudou empresa, índice, mês/ano, variação ou o filtro: a lista precisa ser calculada de novo (como o
 *     "filtrar novamente" do desktop);
 *   - na visualização: a lista gravada, "Tirar da lista" por locação (454.04, não definitivo), as parcelas da prévia e o
 *     menu "Mais ações" (prévia, definitivo, estorno e relatório);
 *   - definitivo e cancelado não são alterados; ao salvar um reajuste em prévia, a prévia é desfeita.
 * A API refaz a lista e os valores (422 com a lista dos problemas).
 */

let modo = "create";
let alterado = false;
let registro = null;
let lista = [];
let listaAtual = false;
let escolhidas = [];

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const inteiro = (seletor) => Number.parseInt($(seletor).val(), 10) || 0;
const numero = (v) => Number(String(v ?? "").replace(",", "."));
const doisDigitos = (n) => String(n).padStart(2, "0");
const fimDoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Períodos padrão do mês/ano (os mesmos da API e do PreencherPeriodos do desktop). */
function preencherPeriodos() {
    const ano = inteiro("#ano");
    const mes = inteiro("#mes");
    if (ano < 2000 || ano > 2100 || mes < 1 || mes > 12) return;
    const fimMes = mes + 11;
    const anoFim = ano + Math.floor((fimMes - 1) / 12);
    const mesFim = ((fimMes - 1) % 12) + 1;
    $("#data_reajuste_inicial").val(`${ano}-${doisDigitos(mes)}-01`);
    $("#data_reajuste_final").val(fimDoMes(anoFim, mesFim));
    $("#data_variacao_inicial").val(`${ano - 1}-${doisDigitos(mes)}-01`);
    $("#data_variacao_final").val(fimDoMes(anoFim - 1, mesFim));
}

/** Lista desatualizada: os dados que a definem mudaram depois do último cálculo. */
function desatualizar() {
    if (leitura() || !listaAtual) return;
    listaAtual = false;
    $("#aviso_lista").removeClass("d-none").html('<i class="fas fa-exclamation-triangle mr-1"></i> Os dados do reajuste mudaram: clique em <b>Calcular a lista</b> de novo antes de salvar.');
}

// ---------------------------------------------------------------- opções

async function carregarOpcoes() {
    const r = await api_get("/reajuste_aluguel/opcoes").catch(() => null);
    const empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    const indices = r && Array.isArray(r.indices) ? r.indices : [];
    $("#filial").empty().append(new Option(empresas.length ? "Escolha a empresa" : "Nenhuma empresa liberada para você", ""));
    empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    // Uma empresa só, ou a do login com "Exigir a empresa nos cadastros" (Parâmetros do sistema)
    if (r && r.filial_inicial) $("#filial").val(String(r.filial_inicial));
    $("#indice").empty().append(new Option(indices.length ? "Escolha o índice" : "Nenhum índice cadastrado", ""));
    indices.forEach((i) => $("#indice").append(new Option(`${i.nome}${i.ativo === "N" ? " (inativo)" : ""}`, i.codigo)));
}

/** Garante a opção do registro (empresa ou índice que não aparece mais na lista). */
function garantirOpcao(seletor, valor, texto) {
    if (valor && !$(seletor).find("option").filter((_, o) => o.value === String(valor)).length) $(seletor).append(new Option(texto, valor));
    $(seletor).val(String(valor || ""));
}

// ---------------------------------------------------------------- locações escolhidas (filtro)

function desenharEscolhidas() {
    const todas = $("input[name=abrangencia]:checked").val() !== "escolhidas";
    $("#bloco_escolhidas").toggleClass("d-none", todas);
    if (todas) return;
    if (!escolhidas.length) { $("#lista_escolhidas").html('<span class="text-muted">Nenhuma locação escolhida: adicione as locações que entram no reajuste.</span>'); return; }
    $("#lista_escolhidas").html(escolhidas.map((l) => `
        <span class="badge badge-light border p-2 mr-1 mb-1 d-inline-flex align-items-center" style="gap:.4rem">
            <span><span class="grid-numero">${escapar(l.locacao)}</span> ${escapar(l.locatario_nome || "")}</span>
            ${leitura() ? "" : `<button type="button" class="close ml-1 btn-tirar-escolhida" data-locacao="${escapar(l.locacao)}" aria-label="Tirar a locação ${escapar(l.locacao)}" style="font-size:1rem">&times;</button>`}
        </span>`).join(""));
}

function adicionarEscolhida() {
    const filial = inteiro("#filial");
    if (!filial) { Swal.fire({ icon: "info", title: "Escolha antes a empresa", text: "A busca mostra só as locações ativas da empresa do reajuste." }); return; }
    buscarLocacao({
        titulo: "Locação para o reajuste",
        params: { situacao: "A", filial },
        aoSelecionar: (r) => {
            if (escolhidas.some((l) => l.locacao === Number(r.numero))) {
                Swal.fire({ icon: "info", title: "Locação já escolhida", text: `A locação ${r.numero} já está na lista de locações escolhidas.` });
                return;
            }
            escolhidas.push({ locacao: Number(r.numero), locatario_nome: nomeLocatario(r) });
            marcarAlterado();
            desatualizar();
            desenharEscolhidas();
        },
    });
}

// ---------------------------------------------------------------- lista do reajuste

/** Uma linha por locação (com os imóveis dela), em grade: no celular cada locação vira um bloco. */
function desenharLista() {
    const $lista = $("#lista_reajuste");
    if (!lista.length) {
        $lista.addClass("text-muted small").text(leitura() || listaAtual ? "Nenhuma locação na lista." : 'Preencha os dados acima e clique em "Calcular a lista" para ver os contratos e os valores novos.');
        return;
    }
    const grupos = new Map();
    lista.forEach((i) => { if (!grupos.has(i.locacao)) grupos.set(i.locacao, []); grupos.get(i.locacao).push(i); });
    const podeTirar = leitura() ? registro && registro.situacao !== "F" && registro.situacao !== "C" : true;
    const avisoTirar = leitura() ? avisoPermissao("remover") : "";
    const minimos = new Map(((registro && leitura() && registro.faturamento_minimo) || []).map((f) => [f.locacao, f]));
    const linhas = [...grupos.entries()].map(([locacao, imoveis]) => {
        const p = imoveis[0];
        const minimo = minimos.get(locacao);
        const botaoTirar = podeTirar && !imoveis.some((i) => i.definitivo === "S")
            ? `<button type="button" class="btn btn-sm btn-light border btn-tirar-locacao" ${avisoTirar ? `data-sem-permissao="${escapar(avisoTirar)}"` : `data-locacao="${escapar(locacao)}"`} title="Tirar a locação da lista do reajuste"><i class="fas fa-times"></i></button>`
            : "";
        const imoveisHtml = imoveis.map((i) => `
            <div class="d-flex justify-content-between flex-wrap" style="gap:.5rem">
                <span>${escapar(i.imovel_nome || `Imóvel ${i.imovel}`)}${i.tipo_imovel === "S" ? " <small class=\"text-muted\">(sub-box)</small>" : ""}</span>
                <span class="grid-numero text-nowrap">${moeda(i.valor_anterior)} → <b>${moeda(i.valor_reajustado)}</b>${i.definitivo === "S" ? ' <i class="fas fa-check text-success" title="Aplicado"></i>' : ""}</span>
            </div>`).join("");
        return `
            <div class="row border-bottom py-2 mx-0 linha-locacao">
                <div class="col-12 col-md-5 px-1">
                    <div class="grid-titulo"><a href="${urlBase()}/realty/leases/view/${encodeURIComponent(locacao)}" target="_blank" class="grid-numero">${escapar(locacao)}</a> ${escapar(nomeLocatario(p))}</div>
                    <div class="grid-subtitulo">Vigência ${escapar(periodo(p.vigencia_inicial, p.vigencia_final) || "—")}${minimo && minimo.valor_anterior > 0 ? ` · faturamento mínimo ${moeda(minimo.valor_anterior)} → ${moeda(minimo.valor_reajustado)}` : (p.valor_minimo > 0 ? ` · faturamento mínimo ${moeda(p.valor_minimo)}` : "")}</div>
                </div>
                <div class="col-10 col-md-6 px-1 mt-1 mt-md-0">${imoveisHtml}</div>
                <div class="col-2 col-md-1 px-1 text-right">${botaoTirar}</div>
            </div>`;
    }).join("");
    const anterior = lista.reduce((s, i) => s + Number(i.valor_anterior || 0), 0);
    const reajustado = lista.reduce((s, i) => s + Number(i.valor_reajustado || 0), 0);
    $lista.removeClass("text-muted small").html(`
        <div class="row d-none d-md-flex border-bottom py-2 mx-0 small text-muted font-weight-bold">
            <div class="col-md-5 px-1">Locação e locatário</div><div class="col-md-6 px-1">Imóveis: valor atual → reajustado</div><div class="col-md-1 px-1"></div>
        </div>
        ${linhas}
        <div class="d-flex flex-wrap justify-content-between justify-content-md-end py-2 px-1" style="gap:1rem">
            <span>${plural(grupos.size, "locação", "locações")}, ${plural(lista.length, "imóvel", "imóveis")}</span>
            <span>Total por mês: <b class="grid-numero">${moeda(anterior)} → ${moeda(reajustado)}</b></span>
        </div>`);
}

function desenharIgnoradas(ignoradas) {
    if (!ignoradas || !ignoradas.length) { $("#ignoradas").addClass("d-none").html(""); return; }
    $("#ignoradas").removeClass("d-none").html(`<b>${plural(ignoradas.length, "locação ficou", "locações ficaram")} de fora:</b>
        <ul class="mb-0 pl-3" style="max-height:180px;overflow:auto">${ignoradas.map((i) => `<li>Locação ${escapar(i.locacao)}${i.locatario_nome ? ` (${escapar(i.locatario_nome)})` : ""}: ${escapar(i.motivo)}</li>`).join("")}</ul>`);
}

function dadosDoCabecalho() {
    return {
        filial: inteiro("#filial"),
        indice: inteiro("#indice"),
        mes: inteiro("#mes"),
        ano: inteiro("#ano"),
        valor_indice: numero($("#valor_indice").val()),
        observacao: $("#observacao").val().trim(),
        data_variacao_inicial: $("#data_variacao_inicial").val(),
        data_variacao_final: $("#data_variacao_final").val(),
        data_reajuste_inicial: $("#data_reajuste_inicial").val(),
        data_reajuste_final: $("#data_reajuste_final").val(),
        locacoes: $("input[name=abrangencia]:checked").val() === "escolhidas" ? escolhidas.map((l) => l.locacao) : [],
    };
}

async function calcularLista() {
    if (!validar({ lista: false })) return;
    const $botao = $("#btn_calcular").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Calculando...');
    const resultado = await api_requisicao("POST", "/reajuste_aluguel/calcular", { ...dadosDoCabecalho(), reajuste: registro ? registro.codigo : "" });
    $botao.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Calcular a lista');
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível calcular a lista");
    lista = resultado.dados.itens || [];
    listaAtual = true;
    marcarAlterado();
    $("#aviso_lista").addClass("d-none");
    desenharIgnoradas(resultado.dados.ignoradas);
    desenharLista();
    if (!lista.length) toastr["info"]("Nenhuma locação entra neste reajuste com os dados informados.");
}

async function somarVariacao() {
    const indice = inteiro("#indice");
    const inicio = $("#data_variacao_inicial").val();
    const fim = $("#data_variacao_final").val();
    if (!indice || !inicio || !fim) { Swal.fire({ icon: "info", title: "Faltam dados", text: "Escolha o índice e o período da variação antes de somar os meses." }); return; }
    const resultado = await api_requisicao("GET", `/reajuste_aluguel/variacao?indice=${indice}&inicio=${inicio}&fim=${fim}`);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível somar a variação do índice");
    const v = resultado.dados;
    if (!v.meses.length) {
        Swal.fire({ icon: "warning", title: "Índice sem os meses", text: `O índice não tem percentuais cadastrados de ${dataBr(inicio)} a ${dataBr(fim)}. Cadastre os meses em Financeiro > Índice financeiro ou digite a variação.` });
        return;
    }
    $("#valor_indice").val(v.valor_indice.toFixed(3)).removeClass("is-invalid");
    marcarAlterado();
    desatualizar();
    $("#ajuda_variacao").html(`Variação acumulada de ${plural(v.meses.length, "mês", "meses")} do índice: <b>${percentual(v.valor_indice)}</b>.${v.faltando.length ? ` <span class="text-warning">Sem percentual no índice: ${escapar(v.faltando.join(", "))}.</span>` : ""}`);
}

// ---------------------------------------------------------------- registro

function preencher(r) {
    registro = r;
    lembrar(r);
    garantirOpcao("#filial", r.filial, `${r.filial} - ${r.empresa_nome || "Empresa"}`);
    garantirOpcao("#indice", r.indice, r.indice_nome || `Índice ${r.indice}`);
    $("#mes").val(String(r.mes));
    $("#ano").val(r.ano);
    $("#valor_indice").val(Number(r.valor_indice || 0).toFixed(3));
    $("#observacao").val(r.observacao || "");
    $("#data_variacao_inicial").val(r.data_variacao_inicial || "");
    $("#data_variacao_final").val(r.data_variacao_final || "");
    $("#data_reajuste_inicial").val(r.data_reajuste_inicial || "");
    $("#data_reajuste_final").val(r.data_reajuste_final || "");
    if (!r.data_reajuste_inicial && !leitura()) preencherPeriodos();
    escolhidas = (r.filtro_locacoes || []).map((f) => ({ locacao: f.locacao, locatario_nome: f.locatario_nome || f.locatario_fantasia || "" }));
    $(`#abrangencia_${escolhidas.length ? "escolhidas" : "todas"}`).prop("checked", true);
    desenharEscolhidas();
    lista = r.itens || [];
    listaAtual = true;
    desenharLista();
    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao));
    $("#faturamento_texto").text(dataBr(r.data_faturamento) || "—");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");

    const avisos = {
        F: `Reajuste aplicado definitivamente em ${dataBr(r.data_faturamento)}: não pode ser alterado nem excluído. Para desfazer, use Mais ações &gt; Estornar.`,
        P: `Prévia gerada em ${dataBr(r.data_faturamento)}: os contratos ainda não mudaram.${modo === "edit" ? " Ao salvar, a prévia é desfeita e precisa ser gerada de novo." : ""}`,
        C: "Reajuste cancelado: não pode ser alterado.",
    };
    if (avisos[r.situacao]) $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-${r.situacao === "P" ? "info-circle" : "lock"} mr-1"></i> ${avisos[r.situacao]}`);
    if (r.situacao === "F" || r.situacao === "C") {
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").on("click", (e) => e.preventDefault());
    }
    if (leitura()) $("#menu_acoes_form").html(itensMenu(r));
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/reajuste_aluguel/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar o reajuste");
        location.href = `${urlBase()}/realty/rent_adjustments`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && (registro.situacao === "F" || registro.situacao === "C")) {
        await Swal.fire({ icon: "info", title: "Reajuste não pode ser alterado", html: $("#aviso_situacao").html() });
        location.href = `${urlBase()}/realty/rent_adjustments/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    return true;
}

/** Parcelas da prévia (GET /reajuste_aluguel/:id/parcelas), carregadas ao abrir a seção. */
async function carregarParcelas() {
    const resultado = await api_requisicao("GET", `/reajuste_aluguel/${encodeURIComponent($("#id").val())}/parcelas`);
    if (!resultado.ok) { $("#lista_parcelas").text("Não foi possível carregar as parcelas da prévia agora."); return; }
    const parcelas = resultado.dados || [];
    $("#parcelas_total").text(parcelas.length ? `(${parcelas.length})` : "");
    if (!parcelas.length) {
        $("#lista_parcelas").text(registro && registro.situacao === "P" ? "A prévia não encontrou parcelas em aberto no período." : "Nenhuma prévia gerada (ou o reajuste já foi aplicado: a prévia é apagada no definitivo).");
        return;
    }
    const linhas = parcelas.map((p) => `
        <tr>
            <td><span class="grid-numero">${escapar(p.locacao)}</span> ${escapar(p.locatario_nome)}</td>
            <td>${escapar(p.imovel_nome || p.imovel)}</td>
            <td class="text-nowrap">${p.decimo === "S" ? "13º " : ""}${escapar(p.parcela)}</td>
            <td class="text-right grid-numero">${moeda(p.valor_anterior)}</td>
            <td class="text-right grid-numero">${moeda(p.valor_reajustado)}</td>
            <td class="text-right grid-numero">${p.valor_desconto ? moeda(p.valor_desconto) : "—"}${p.perc_desconto ? ` <small class="text-muted">(${percentual(p.perc_desconto)})</small>` : ""}</td>
            <td class="text-right grid-numero"><b>${moeda(p.valor_liquido)}</b></td>
        </tr>`).join("");
    $("#lista_parcelas").removeClass("text-muted").html(`
        <div class="table-responsive" style="max-height:420px;overflow:auto">
            <table class="table table-sm grid-padrao mb-0">
                <thead><tr><th>Locação</th><th>Imóvel</th><th>Parcela</th><th class="text-right">Valor hoje</th><th class="text-right">Bruto reajustado</th><th class="text-right">Desconto</th><th class="text-right">Líquido</th></tr></thead>
                <tbody>${linhas}</tbody>
            </table>
        </div>`);
}

async function tirarLocacao(locacao) {
    const r = await Swal.fire({
        icon: "question",
        title: `Tirar a locação ${escapar(locacao)} da lista?`,
        text: "Todos os imóveis da locação saem do reajuste (e da prévia). A remoção fica no histórico de observações do contrato.",
        showCancelButton: true, confirmButtonText: "Tirar da lista", cancelButtonText: "Cancelar",
    });
    if (!r.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/reajuste_aluguel/${encodeURIComponent($("#id").val())}/locacao/${encodeURIComponent(locacao)}`);
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível tirar a locação da lista");
    toastr["success"](resultado.dados.message, "Sucesso");
    await carregar();
    if ($("#secao_parcelas").hasClass("show")) carregarParcelas();
}

// ---------------------------------------------------------------- validação e gravação

function validar({ lista: conferirLista = true } = {}) {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = dadosDoCabecalho();
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.indice) pendentes.push({ campo: "#indice", texto: "Índice financeiro" });
    if (d.ano < 2000 || d.ano > 2100) pendentes.push({ campo: "#ano", texto: "Ano (entre 2000 e 2100)" });
    if ($("#valor_indice").val() === "" || Number.isNaN(d.valor_indice)) pendentes.push({ campo: "#valor_indice", texto: "Variação do índice (%)" });
    else if (Math.abs(d.valor_indice) > 99.999) pendentes.push({ campo: "#valor_indice", texto: "Variação do índice: entre -99,999% e 99,999%" });
    for (const [campo, rotulo] of [["#data_variacao_inicial", "Início do período da variação"], ["#data_variacao_final", "Fim do período da variação"],
        ["#data_reajuste_inicial", "Início do período aplicado"], ["#data_reajuste_final", "Fim do período aplicado"]]) {
        if (!$(campo).val()) pendentes.push({ campo, texto: rotulo });
    }
    if (d.data_variacao_inicial && d.data_variacao_final && d.data_variacao_inicial > d.data_variacao_final) pendentes.push({ campo: "#data_variacao_final", texto: "O período da variação termina antes de começar" });
    if (d.data_reajuste_inicial && d.data_reajuste_final && d.data_reajuste_inicial > d.data_reajuste_final) pendentes.push({ campo: "#data_reajuste_final", texto: "O período aplicado termina antes de começar" });
    if ($("input[name=abrangencia]:checked").val() === "escolhidas" && !escolhidas.length) pendentes.push({ campo: "#btn_adicionar_locacao", texto: "Escolha pelo menos uma locação (ou marque todas as que fazem aniversário no mês)" });
    if (conferirLista && !listaAtual) pendentes.push({ campo: "#btn_calcular", texto: 'Lista do reajuste: clique em "Calcular a lista" (os dados mudaram depois do último cálculo)' });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

async function confirmarAntes() {
    const d = dadosDoCabecalho();
    const avisos = [];
    if (!d.valor_indice) avisos.push("A variação do índice está zerada: os valores não mudam.");
    if (!lista.length) avisos.push("A lista está vazia: nenhuma locação será reajustada.");
    if (modo === "edit" && registro && registro.situacao === "P") avisos.push("O reajuste está em prévia: ao salvar, a prévia é desfeita e precisa ser gerada de novo.");
    if (!avisos.length) return true;
    const r = await Swal.fire({
        icon: "question", title: "Salvar assim mesmo?",
        html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`,
        showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar",
    });
    return r.isConfirmed;
}

async function salvar() {
    if (!validar()) return;
    if (!(await confirmarAntes())) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { ...dadosDoCabecalho(), itens: lista.map((i) => ({ locacao: i.locacao, imovel: i.imovel, tipo_imovel: i.tipo_imovel })) };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/reajuste_aluguel/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/reajuste_aluguel/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o reajuste");
        return;
    }
    alterado = false;
    const r = resultado.dados || {};
    const voltar = () => (location.href = `${urlBase()}/realty/rent_adjustments/view/${encodeURIComponent(r.codigo)}`);
    const titulo = modo === "edit" ? `Reajuste ${r.codigo} atualizado` : `Reajuste ${r.codigo} gravado`;
    const avisos = r.avisos || [];
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](`${titulo}. Gere a prévia para conferir as parcelas antes de aplicar.`, "Sucesso");
    setTimeout(voltar, 900);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            // Padrão do desktop: o mês e o ano de hoje
            const hoje = new Date();
            $("#mes").val(String(hoje.getMonth() + 1));
            $("#ano").val(hoje.getFullYear());
            preencherPeriodos();
            desenharEscolhidas();
        } else {
            iniciarHistorico({ tabela: "reajuste_aluguel", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }

        if (leitura()) {
            configurarAcoes({ depoisDeMudar: () => location.reload() });
            ligarAcoesReajuste();
            $("#lista_reajuste").on("click", ".btn-tirar-locacao[data-locacao]", function () { tirarLocacao($(this).data("locacao")); });
            $("#secao_parcelas").one("show.bs.collapse", carregarParcelas);
            if (registro && registro.situacao === "P") $("#secao_parcelas").collapse("show");
            return;
        }

        $("#mes, #ano").on("change", () => { preencherPeriodos(); desatualizar(); });
        $("#filial, #indice, #valor_indice, #data_reajuste_inicial, #data_reajuste_final").on("change", desatualizar);
        $("#filial").on("change", () => {
            // Locações escolhidas de outra empresa não entram: o filtro recomeça
            if (escolhidas.length) { escolhidas = []; desenharEscolhidas(); }
        });
        $("input[name=abrangencia]").on("change", () => { desatualizar(); desenharEscolhidas(); });
        $("#btn_adicionar_locacao").on("click", adicionarEscolhida);
        $("#lista_escolhidas").on("click", ".btn-tirar-escolhida", function () {
            escolhidas = escolhidas.filter((l) => l.locacao !== Number($(this).data("locacao")));
            marcarAlterado();
            desatualizar();
            desenharEscolhidas();
        });
        $("#btn_variacao").on("click", somarVariacao);
        $("#btn_calcular").on("click", calcularLista);
        $("#lista_reajuste").on("click", ".btn-tirar-locacao[data-locacao]", function () {
            const locacao = Number($(this).data("locacao"));
            lista = lista.filter((i) => i.locacao !== locacao);
            marcarAlterado();
            desenharLista();
        });

        $("#form-reajuste").on("input change", marcarAlterado);
        $("#form-reajuste").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" ? "#filial" : "#valor_indice").trigger("focus");
    });
}
