import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, tabela, cartao } from "../../helpers/acoes_registro.js";
import { apurar, fechar, reabrir, informarValor, informarGuia, exportarItens, impedeFechar, mesBr } from "./utils/acoes.js";
import { carregarArquivos } from "./utils/arquivo.js";
import { blocosResumo, bloco } from "./utils/detalhe.js";
import { seloSituacao } from "./utils/listagem.js";

/*
 * Uma apuração do ressarcimento de ST: resumo, avisos, compras que faltam informar, itens de saída com as compras usadas
 * e o histórico. Os avisos vêm à parte porque conferem as notas do mês.
 */

const ID = () => encodeURIComponent($("#id").val());
const URL_API = () => `/contabil_ressarcimento_st/${ID()}`;
const LIMITE = 50;
const semPermissao = (el) => el.hasAttribute("data-sem-permissao");
let registro = null;
let pendentes = [];
let totalItens = 0;
let pedidoItens = 0;

const alerta = (cor, icone, html) => `<div class="alert alert-${cor} py-2"><i class="fas ${icone} mr-1"></i>${html}</div>`;
/** Lista em tabela e, no celular, em cartões (sem rolagem lateral). Com offset, acrescenta ao fim. */
function mostrarLista(sel, { cabecalho, linhas, cartoes, vazio = "", offset = 0 }) {
    if (offset) {
        $(sel).find("tbody").append(linhas.join(""));
        $(sel).find(".lista-cartoes").append(cartoes.join(""));
        return;
    }
    $(sel).html(linhas.length ? `<div class="d-none d-md-block">${tabela(cabecalho, linhas, vazio)}</div><div class="lista-cartoes d-md-none">${cartoes.join("")}</div>` : tabela(cabecalho, [], vazio));
}
const consultar = (url, parametros = {}) => api_requisicao("GET", `${URL_API()}${url}?${new URLSearchParams(parametros)}`, null, { silencioso: true });

/* ---------------- resumo e avisos */
function desenharResumo() {
    const r = registro;
    const fechada = r.situacao === "FECHADA";
    $("#titulo_mes").text(mesBr(r.periodo));
    $("#subtitulo_apuracao").text(`${r.empresa} · ${r.uf}`);
    $("#selo_situacao").html(seloSituacao(r));
    $("#resumo_apuracao").html(blocosResumo(r).map(([t, html]) => `<div class="col-12 col-md-6 col-xl-4">${bloco(t, html)}</div>`).join(""));
    $("#btnApurarDeNovo").prop("disabled", fechada).attr("title", fechada ? "O mês está fechado. Reabra para apurar de novo." : "Refaz o cálculo com as notas atuais");
    $("#btnFechar").prop("disabled", false).html(fechada ? '<i class="fas fa-lock-open mr-1"></i> Reabrir o mês' : '<i class="fas fa-lock mr-1"></i> Fechar o mês');
}

async function carregarAvisos() {
    const proprio = registro.situacao === "DESATUALIZADA" ? alerta("info", "fa-sync-alt", "Um mês anterior ou uma compra mudou depois deste cálculo. Use <b>Apurar de novo</b>.") : "";
    $("#avisos_apuracao").html(proprio);
    const r = await consultar("/avisos");
    if (r.ok) $("#avisos_apuracao").html(proprio + r.dados.avisos.map((a) => alerta("warning", "fa-exclamation-triangle", escapar(a))).join(""));
}

/* ---------------- itens de saída */
const filtrosItens = () => Object.fromEntries(Object.entries({ texto: $("#item_texto").val().trim(), situacao: $("#item_situacao").val(), motivo: $("#item_motivo").val() }).filter(([, v]) => v));

const compraUsada = (c) => `<div class="text-nowrap">NF ${escapar(c.numero_nf)}<div class="grid-subtitulo">${dataBr(c.data)} · ${c.quantidade > 0 ? `${qtd(c.quantidade, 4)} un.` : '<span class="text-danger">sem o valor</span>'}</div></div>`;
const linhaItem = (i) => `
    <tr><td><div class="grid-numero text-nowrap">NF ${escapar(i.numero_nf)}</div><div class="grid-subtitulo">${dataBr(i.data)}</div></td>
    <td><div class="grid-titulo">${escapar(i.produto_nome)}</div><div class="grid-subtitulo">${i.produto} · CFOP ${escapar(i.cfop)}</div></td>
    <td><div>${escapar(i.motivo_nome)}${i.uf_destino ? ` (${escapar(i.uf_destino)})` : ""}</div>${i.situacao === "CALCULADO" ? "" : `<span class="badge badge-warning">${escapar(i.situacao_nome)}</span>`}</td>
    <td class="text-right text-nowrap grid-numero">${qtd(i.quantidade, 4)}${i.quantidade_devolvida ? `<div class="grid-subtitulo">${qtd(i.quantidade_devolvida, 4)} devolvida</div>` : ""}</td>
    <td>${i.compras.map(compraUsada).join("") || '<span class="text-muted">Nenhuma</span>'}</td>
    <td class="text-right text-nowrap grid-numero">${moeda(i.valor_icms)}</td><td class="text-right text-nowrap grid-numero">${moeda(i.valor_st)}</td>
    <td class="text-right text-nowrap grid-numero"><b>${moeda(i.valor_total)}</b></td></tr>`;

const cartaoItem = (i) => cartao(
    `<div><div class="grid-titulo">${escapar(i.produto_nome)}</div><div class="grid-subtitulo">NF ${escapar(i.numero_nf)} de ${dataBr(i.data)} · ${qtd(i.quantidade, 4)} un.${i.quantidade_devolvida ? ` (${qtd(i.quantidade_devolvida, 4)} devolvida)` : ""}</div></div><div class="grid-numero"><b>${moeda(i.valor_total)}</b></div>`,
    `<div class="small">${escapar(i.motivo_nome)}${i.uf_destino ? ` (${escapar(i.uf_destino)})` : ""}${i.situacao === "CALCULADO" ? ` · ICMS próprio ${moeda(i.valor_icms)}, ST ${moeda(i.valor_st)}` : ""}</div>
    ${i.situacao === "CALCULADO" ? "" : `<span class="badge badge-warning">${escapar(i.situacao_nome)}</span>`}<div class="small">${i.compras.map(compraUsada).join("")}</div>`);

async function carregarItens(offset = 0) {
    const pedido = ++pedidoItens; // só a resposta do último filtro vale
    const r = await consultar("/itens", { ...filtrosItens(), offset, limit: LIMITE });
    if (pedido !== pedidoItens) return;
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os itens"); return; }
    const { total, totais, data } = r.dados;
    totalItens = total;
    mostrarLista("#lista_itens", {
        cabecalho: [["Nota de saída"], ["Produto"], ["Motivo"], ["Quantidade", true], ["Compras usadas"], ["ICMS próprio", true], ["ICMS ST", true], ["Total", true]],
        linhas: data.map(linhaItem), cartoes: data.map(cartaoItem), offset,
        vazio: Object.keys(filtrosItens()).length ? "Nenhum item com estes filtros." : "Nenhuma saída do mês dá direito a ressarcimento.",
    });
    $("#resumo_itens").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}, ${moeda(totais.valor_total)} a recuperar`);
    $("#btnMaisItens").toggleClass("d-none", offset + data.length >= total).data("offset", offset + data.length);
}

/* ---------------- compras */
function botaoInformar(c, texto, classe, acao = "informar") {
    const aviso = avisoPermissao("apurar");
    return `<button type="button" class="btn btn-sm ${classe} text-nowrap" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-${acao}="${c.codigo}"`}>${texto}</button>`;
}
const compras = new Map();
const compraNota = (c) => `<td><div class="grid-numero text-nowrap">NF ${escapar(c.numero_nf)}</div><div class="grid-subtitulo">${dataBr(c.data)}</div></td>
    <td><div class="grid-titulo">${escapar(c.produto_nome)}</div><div class="grid-subtitulo">${escapar(c.fornecedor)}</div></td>`;

const compraCartao = (c, direita, corpo) => cartao(`<div><div class="grid-titulo">${escapar(c.produto_nome)}</div><div class="grid-subtitulo">NF ${escapar(c.numero_nf)} de ${dataBr(c.data)} · ${escapar(c.fornecedor)}</div></div>${direita}`, corpo);

async function carregarPendentes() {
    pendentes = [];
    if (registro.compras_pendentes && registro.situacao !== "FECHADA") {
        const r = await consultar("/compras", { situacao: "PENDENTE", limit: 200 });
        if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as compras"); return; }
        pendentes = r.dados.data;
        $("#resumo_compras").text(`${r.dados.total}${r.dados.total > pendentes.length ? `, mostrando ${pendentes.length}` : ""}`);
    }
    pendentes.forEach((c) => compras.set(String(c.codigo), c));
    $("#card_compras").toggleClass("d-none", !pendentes.length);
    mostrarLista("#lista_compras", {
        cabecalho: [["Nota de compra"], ["Produto e fornecedor"], ["Quantidade", true], ["Valor do item", true], ["Itens que dependem dela", true], [""]],
        cartoes: pendentes.map((c) => compraCartao(c, "", `<div class="small mb-2">${qtd(c.quantidade, 4)} un. · ${moeda(c.total)}</div>${botaoInformar(c, "Informar valor", "btn-primary btn-block")}`)),
        linhas: pendentes.map((c) => `
        <tr>${compraNota(c)}<td class="text-right grid-numero">${qtd(c.quantidade, 4)}</td><td class="text-right text-nowrap grid-numero">${moeda(c.total)}</td>
        <td class="text-right grid-numero">${c.itens}</td><td class="text-right">${botaoInformar(c, "Informar valor", "btn-primary")}</td></tr>`),
    });
}

async function carregarCompras(offset = 0) {
    const r = await consultar("/compras", { offset, limit: LIMITE });
    if (!r.ok) { $("#lista_compras_usadas").text("Não foi possível carregar as compras."); return; }
    r.dados.data.forEach((c) => compras.set(String(c.codigo), c));
    const aberta = registro.situacao !== "FECHADA";
    const guia = (c) => (c.pede_guia ? `<div class="small mt-1">${c.guia ? `Guia ${escapar(c.guia.numero)}` : '<span class="text-danger">Falta a guia de recolhimento</span>'}</div>${aberta ? botaoInformar(c, c.guia ? "Alterar guia" : "Informar guia", "btn-light border", "guia") : ""}` : "");
    const alterar = (c) => (["INFORMADA", "VALOR_COMPRA"].includes(c.origem) && aberta ? `<div>${botaoInformar(c, "Alterar", "btn-light border")}</div>` : "") + guia(c);
    const linhas = r.dados.data.map((c) => `<tr>${compraNota(c)}<td class="text-right text-nowrap grid-numero">${qtd(c.usada, 4)} de ${qtd(c.quantidade, 4)}</td>
            <td>${escapar(c.origem_nome)}${alterar(c)}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(c.base_st)}</td><td class="text-right text-nowrap grid-numero">${c.aliquota_st ? `${qtd(c.aliquota_st, 2)}%` : ""}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(c.valor_icms)}</td><td class="text-right text-nowrap grid-numero">${moeda(c.valor_st)}</td></tr>`);
    $("#lista_compras_usadas").removeClass("text-muted");
    mostrarLista("#lista_compras_usadas", {
        cabecalho: [["Nota de compra"], ["Produto e fornecedor"], ["Usada", true], ["Origem do valor"], ["Base do ST", true], ["Alíquota", true], ["ICMS próprio", true], ["ICMS ST", true]],
        linhas, offset, vazio: "Nenhuma compra usada.",
        cartoes: r.dados.data.map((c) => compraCartao(c, "", `<div class="small">Usada ${qtd(c.usada, 4)} de ${qtd(c.quantidade, 4)} · ${escapar(c.origem_nome)}</div>
            <div class="small">Base ${moeda(c.base_st)}${c.aliquota_st ? ` a ${qtd(c.aliquota_st, 2)}%` : ""} · ICMS próprio ${moeda(c.valor_icms)}, ST ${moeda(c.valor_st)}</div>${alterar(c)}`)),
    });
    $("#btnMaisCompras").toggleClass("d-none", offset + r.dados.data.length >= r.dados.total).data("offset", offset + r.dados.data.length);
}

/* ---------------- página */
/** A página recarrega os dados depois de cada ação: o histórico volta ao início, para trazer o registro novo. */
function prepararHistorico() {
    const $secao = $("#secao_historico");
    $secao.off("show.bs.collapse").collapse("hide").find(".historico-lista").empty();
    $secao.find(".historico-mais").off("click").addClass("d-none");
    $secao.find(".historico-status").text("Carregando...").removeClass("d-none");
    iniciarHistorico({ tabela: "ressarcimento_st_apuracao", registroId: $("#id").val() });
}

async function carregar() {
    const r = await api_requisicao("GET", URL_API());
    if (!r.ok) {
        await avisarErroApi(r, "Apuração não encontrada");
        location.href = `${window.base_url || ""}/accounting/ressarcimento_st`;
        return;
    }
    registro = r.dados;
    desenharResumo();
    carregarAvisos();
    prepararHistorico();
    $("#ajuda_compras").text(`A nota de compra não traz o ST destacado e o XML não foi encontrado. Informe a base e a alíquota que estão na nota do fornecedor e apure de novo.${registro.uf === "PR" ? " Se a nota não informa a base, dá para usar o valor da compra." : ""}`);
    await Promise.all([carregarPendentes(), carregarItens(), carregarArquivos(registro, { aoMudar: carregar })]);
    if ($("#secao_compras_usadas").hasClass("show")) carregarCompras();
    else $("#secao_compras_usadas").off("show.bs.collapse").one("show.bs.collapse", () => carregarCompras());
}

/** Depois de informar os valores, oferece refazer o cálculo na hora. */
async function aposInformar() {
    await carregar();
    const r = await Swal.fire({
        icon: "question", title: "Apurar de novo agora?", text: pendentes.length ? `Ainda há ${pendentes.length} compra(s) sem valor: os itens delas continuam pendentes.` : "O cálculo passa a usar os valores informados.",
        showCancelButton: true, confirmButtonText: "Apurar de novo", cancelButtonText: "Depois", confirmButtonColor: "#1e1d3f",
    });
    if (r.isConfirmed && await apurar(registro)) carregar();
}

$(async function () {
    await carregar();
    if (location.hash === "#card_arquivo") document.getElementById("card_arquivo").scrollIntoView({ block: "center" });
    let temporizador = null;
    $("#item_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregarItens(), 350); });
    $("#item_situacao, #item_motivo").on("change", () => carregarItens());
    $("#btnMaisItens").on("click", function () { carregarItens($(this).data("offset")); });
    $("#btnMaisCompras").on("click", function () { carregarCompras($(this).data("offset")); });
    $(document).on("click", "[data-informar]", function () {
        informarValor({ compra: compras.get($(this).attr("data-informar")), fila: pendentes, aoConcluir: aposInformar });
    });
    $(document).on("click", "[data-guia]", function () {
        informarGuia({ compra: compras.get($(this).attr("data-guia")), aoConcluir: carregar });
    });
    $("#btnApurarDeNovo").on("click", async function () {
        if (!semPermissao(this) && await apurar(registro)) carregar();
    });
    $("#btnFechar").on("click", async function () {
        if (semPermissao(this)) return;
        const motivo = impedeFechar(registro);
        if (motivo) { Swal.fire({ icon: "info", title: "Ainda não dá para fechar", text: motivo, confirmButtonText: "Entendi" }); return; }
        if (await (registro.situacao === "FECHADA" ? reabrir : fechar)(registro)) carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!semPermissao(this)) exportarItens(registro, $(this).data("formato"), { filtros: filtrosItens(), total: totalItens });
    });
});
