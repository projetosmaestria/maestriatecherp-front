import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { corParaHex } from "../status/utils/cores.js";

/*
 * Parametrização de status da ordem de serviço (SAX desktop: _Shared/uFrmParametroStatusOrdemServico.pas).
 * Para cada status atual, os próximos status liberados. Duas visões do mesmo estado: lista (um bloco por status,
 * boa no celular) e matriz (grade como a do desktop). A gravação manda a matriz inteira com a assinatura lida:
 * a API grava numa transação e recusa (409) se outra pessoa gravou no meio.
 */

let status = [];
let original = {}; // código -> Set dos próximos, como veio da API
let atual = {}; // código -> Set dos próximos, com as alterações da tela
let assinatura = "";
let visao = "lista";

const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ponto = (s) => `<span class="status-ponto mr-1" style="background:${corParaHex(s.cor)}" aria-hidden="true"></span>`;
const copiar = (mapa) => Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, new Set(v)]));

function visiveis() {
    const termo = $("#filtro_texto").val().trim().toLowerCase();
    const inativos = $("#mostrar_inativos").is(":checked");
    return status.filter((s) => (inativos || s.ativo === "S") && (!termo || s.descricao.toLowerCase().includes(termo)));
}

/** Quantas transições foram incluídas e retiradas em relação ao que veio da API. */
function diferencas() {
    let incluidas = 0;
    let retiradas = 0;
    for (const s of status) {
        const antes = original[s.codigo];
        const depois = atual[s.codigo];
        depois.forEach((p) => { if (!antes.has(p)) incluidas++; });
        antes.forEach((p) => { if (!depois.has(p)) retiradas++; });
    }
    return { incluidas, retiradas };
}

function atualizarRodape() {
    const { incluidas, retiradas } = diferencas();
    const alterado = incluidas + retiradas > 0;
    $("#btn_salvar, #btn_desfazer").prop("disabled", !alterado);
    $("#pendentes").text(alterado ? `Alterações não salvas: ${incluidas} incluída(s), ${retiradas} retirada(s).` : "");
    const total = Object.values(atual).reduce((soma, conjunto) => soma + conjunto.size, 0);
    $("#resumo").text(`${status.length} status · ${total} transição(ões) liberada(s)`);
}

/* ---------- Visão em lista ---------- */

function htmlLinha(s, destinos) {
    const marcados = atual[s.codigo];
    const chips = destinos.map((d) => `
        <label class="proximo ${marcados.has(d.codigo) ? "marcado" : ""} ${d.codigo === s.codigo ? "mesmo" : ""}" title="${d.codigo === s.codigo ? "Permanecer no mesmo status" : ""}">
            <input type="checkbox" data-de="${s.codigo}" data-para="${d.codigo}" ${marcados.has(d.codigo) ? "checked" : ""}>${ponto(d)}${escapar(d.descricao)}${d.ativo === "S" ? "" : " <small>(inativo)</small>"}
        </label>`).join("");
    return `
        <div class="status-linha ${s.ativo === "S" ? "" : "inativo"}" data-codigo="${s.codigo}">
            <div class="d-flex flex-wrap align-items-center justify-content-between">
                <div class="status-nome"><strong>${ponto(s)}${escapar(s.descricao)}</strong>
                    ${s.ativo === "S" ? "" : '<span class="badge badge-light border ml-1">Inativo</span>'}
                    <span class="text-muted small ml-2">pode ir para <span class="qtd">${marcados.size}</span> status</span></div>
                <div class="acoes-linha btn-group btn-group-sm">
                    <button type="button" class="btn btn-light border btn-todos" data-de="${s.codigo}">Todos</button>
                    <button type="button" class="btn btn-light border btn-nenhum" data-de="${s.codigo}">Nenhum</button>
                    <button type="button" class="btn btn-light border btn-copiar" data-de="${s.codigo}" title="Copiar os próximos status de outro status">Copiar de...</button>
                </div>
            </div>
            <div class="proximos">${chips}</div>
        </div>`;
}

function desenharLista() {
    const linhas = visiveis();
    // Os destinos seguem o filtro de inativos, mas não o de busca (a busca é para achar o status atual)
    const destinos = status.filter((s) => $("#mostrar_inativos").is(":checked") || s.ativo === "S" || [...Object.values(atual)].some((c) => c.has(s.codigo)));
    $("#visao_lista").html(linhas.length ? linhas.map((s) => htmlLinha(s, destinos)).join("") : '<p class="text-muted mb-0">Nenhum status encontrado.</p>');
}

/* ---------- Visão em matriz ---------- */

function desenharMatriz() {
    const linhas = visiveis();
    const colunas = status.filter((s) => $("#mostrar_inativos").is(":checked") || s.ativo === "S");
    const cabecalho = colunas.map((c) => `<th title="${escapar(c.descricao)}">${ponto(c)}${escapar(c.descricao)}</th>`).join("");
    const corpo = linhas.map((s) => `<tr><td class="fixo">${ponto(s)}${escapar(s.descricao)}</td>${colunas.map((c) => `
        <td><input type="checkbox" data-de="${s.codigo}" data-para="${c.codigo}" aria-label="${escapar(s.descricao)} para ${escapar(c.descricao)}" ${atual[s.codigo].has(c.codigo) ? "checked" : ""}></td>`).join("")}</tr>`).join("");
    $("#visao_matriz").html(`<table><thead><tr><th class="fixo">Status atual \\ pode ir para</th>${cabecalho}</tr></thead><tbody>${corpo}</tbody></table>`);
}

function desenhar() {
    if (visao === "lista") desenharLista();
    else desenharMatriz();
    $("#visao_lista").toggleClass("d-none", visao !== "lista");
    $("#visao_matriz").toggleClass("d-none", visao !== "matriz");
    atualizarRodape();
}

/* ---------- Edição ---------- */

function marcar(de, para, ligado) {
    if (ligado) atual[de].add(para);
    else atual[de].delete(para);
}

function aplicar(dados) {
    status = dados.status || [];
    original = Object.fromEntries(status.map((s) => [s.codigo, new Set((dados.transicoes && dados.transicoes[s.codigo]) || [])]));
    atual = copiar(original);
    assinatura = dados.assinatura || "";
    desenhar();
}

async function carregar() {
    const dados = await api_get("/status_ordem_servico/", {});
    if (!dados || typeof dados !== "object" || !Array.isArray(dados.status)) {
        const semTabela = dados === "HTTP error: 409";
        $("#visao_lista").html(`<p class="text-danger mb-0">${semTabela
            ? "O banco desta empresa não tem a parametrização de status da ordem de serviço. Atualize o banco pelo SAX desktop e tente de novo."
            : "Não foi possível carregar a parametrização. Recarregue a página."}</p>`);
        return null;
    }
    aplicar(dados);
    return dados;
}

async function escolherOrigem(de) {
    const opcoes = Object.fromEntries(status.filter((s) => s.codigo !== Number(de)).map((s) => [s.codigo, `${s.descricao} (${atual[s.codigo].size})`]));
    const { value } = await Swal.fire({ title: "Copiar os próximos status de", input: "select", inputOptions: opcoes, inputPlaceholder: "Escolha o status", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Cancelar" });
    if (!value) return;
    atual[de] = new Set(atual[value]);
    desenhar();
}

async function salvar() {
    const { incluidas, retiradas } = diferencas();
    const { isConfirmed } = await Swal.fire({
        icon: "question", title: "Gravar a parametrização?", text: `${incluidas} transição(ões) incluída(s) e ${retiradas} retirada(s). Vale para todas as ordens de serviço a partir de agora.`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
    });
    if (!isConfirmed) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const transicoes = Object.fromEntries(Object.entries(atual).map(([k, v]) => [k, [...v]]));
    // A API devolve o motivo (403 com a permissão, 409 se outra pessoa gravou no meio, 422 com os problemas)
    const resultado = await api_requisicao("PUT", "/status_ordem_servico/", { assinatura, transicoes });
    $botao.html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!resultado.ok) {
        atualizarRodape();
        avisarErroApi(resultado, "Não foi possível gravar a parametrização");
        return;
    }
    aplicar(resultado.dados);
    toastr["success"](resultado.dados.message, "Sucesso");
}

$(async function () {
    const dados = await carregar();
    if (!dados) return;
    iniciarHistorico({ tabela: "movimento_status_ordem_servico", registroId: dados.historico_id });

    $(document).on("change", ".fluxo-status input[data-de]", function () {
        marcar(Number(this.dataset.de), Number(this.dataset.para), this.checked);
        if (visao === "lista") {
            $(this).closest(".proximo").toggleClass("marcado", this.checked);
            $(this).closest(".status-linha").find(".qtd").text(atual[this.dataset.de].size);
        }
        atualizarRodape();
    });
    $("#visao_lista").on("click", ".btn-todos", function () {
        $(this).closest(".status-linha").find("input[data-para]").each((_, el) => marcar(Number(el.dataset.de), Number(el.dataset.para), true));
        desenhar();
    });
    $("#visao_lista").on("click", ".btn-nenhum", function () {
        atual[this.dataset.de] = new Set();
        desenhar();
    });
    $("#visao_lista").on("click", ".btn-copiar", function () { escolherOrigem(this.dataset.de); });
    $("[data-visao]").on("click", function () {
        visao = this.dataset.visao;
        $("[data-visao]").removeClass("active");
        $(this).addClass("active");
        desenhar();
    });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(desenhar, 250); });
    $("#mostrar_inativos").on("change", desenhar);
    $("#btn_desfazer").on("click", () => { atual = copiar(original); desenhar(); });
    $("#btn_salvar").on("click", salvar);
    $(window).on("beforeunload", (e) => {
        const { incluidas, retiradas } = diferencas();
        if (!incluidas && !retiradas) return undefined;
        e.preventDefault();
        return "";
    });
});
