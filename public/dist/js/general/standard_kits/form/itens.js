import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { escapar, moeda, qtd } from "../../../helpers/acoes_registro.js";
import { comTipo, ehServico, nomeItem } from "../utils/tipo.js";

/*
 * Produtos do padronizado (grid de itens do CadPadronizado do desktop): produto, unidade de saída, tabela de preço,
 * quantidade, valor unitário (vem da tabela), desconto em % ou R$ e total. A regra do preço mínimo e a da tabela
 * aparecem na linha para os itens novos ou alterados (a API confere de novo ao salvar). Nos padronizados de serviços o
 * item é um serviço: sem unidade e sem tabela, e o valor unitário vem do preço de venda do serviço.
 */

let itens = [];
let tabelas = [];
let permissoes = { pode_trocar_tabela: true, pode_abaixo_minimo: true, padrao: 0 };
let leitura = false;
let aoMudar = () => {};

const numero = (t) => {
    const s = String(t ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!s) return 0;
    const n = parseFloat(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) ? n : 0;
};
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const valor2 = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const chaveOriginal = (i) => [i.unidade, i.tabela, i.quantidade, i.valor_unitario, i.valor_desconto].join("|");

/** Totais da linha como a API (regras.totaisItem): desconto em valor ou percentual, total = subtotal − desconto. */
function recalcular(i, origem = "valor") {
    i.valor_subtotal = r2(i.valor_unitario * i.quantidade);
    if (origem === "percentual") i.valor_desconto = r2(i.valor_subtotal * (i.percentual_desconto || 0) / 100);
    if (i.valor_desconto > i.valor_subtotal) i.valor_desconto = i.valor_subtotal;
    i.percentual_desconto = i.valor_subtotal > 0 && i.valor_desconto > 0 ? r2(i.valor_desconto * 100 / i.valor_subtotal) : 0;
    i.valor_total = r2(i.valor_subtotal - i.valor_desconto);
}

const alterado = (i) => !i.original || i.original !== chaveOriginal(i);

/** Avisos da linha (só itens novos ou alterados, como a API). */
function avisos(i) {
    if (!alterado(i) || ehServico()) return [];
    const lista = [];
    const liquido = i.quantidade > 0 ? i.valor_total / i.quantidade : 0;
    if (!permissoes.pode_abaixo_minimo && i.preco_minimo !== null && i.preco_minimo !== undefined && liquido < i.preco_minimo - 0.005) {
        lista.push(`Abaixo do mínimo de ${moeda(i.preco_minimo)} (exige a permissão 017.14).`);
    }
    if (!permissoes.pode_trocar_tabela && i.tabela && permissoes.padrao && i.tabela !== permissoes.padrao) lista.push("Outra tabela que não a sua padrão exige a permissão 017.36.");
    if (i.fracionavel === "N" && Math.abs(i.quantidade - Math.round(i.quantidade)) > 1e-7) lista.push(`A unidade ${i.unidade_sigla} não aceita quantidade fracionada.`);
    return lista;
}

const opcoesTabela = (sel, nome = "") => tabelas.map((t) => `<option value="${t.codigo}"${Number(sel) === t.codigo ? " selected" : ""}>${escapar(t.descricao)}</option>`).join("")
    + (sel && !tabelas.some((t) => t.codigo === Number(sel)) ? `<option value="${sel}" selected>${escapar(nome || `Tabela ${sel}`)}</option>` : "");
const opcoesUnidade = (i) => (i.unidades && i.unidades.length ? i.unidades : [{ codigo: i.unidade, sigla: i.unidade_sigla || "?" }])
    .map((u) => `<option value="${u.codigo}"${Number(u.codigo) === Number(i.unidade) ? " selected" : ""}>${escapar(u.sigla)}${u.fator_qtde && u.fator_qtde !== 1 ? ` (${qtd(u.fator_qtde)})` : ""}</option>`).join("");

function desenhar() {
    const total = r2(itens.reduce((s, i) => s + i.valor_total, 0));
    $("#total_itens").text(valor2(total));
    $("#valor_total").val(moeda(total));
    const nome = nomeItem();
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${nome}(s)` : "");
    if (!itens.length) {
        $("#lista_itens").html(`<tr><td colspan="10" class="text-muted">${leitura ? `Nenhum ${nome}.` : `Nenhum ${nome} ainda. Use "Adicionar ${nome}".`}</td></tr>`);
        return;
    }
    const servico = ehServico();
    $("#lista_itens").html(itens.map((i, n) => {
        const av = avisos(i);
        const d = leitura ? "disabled" : "";
        return `
        <tr data-indice="${n}">
            <td class="text-nowrap" data-rotulo="Item">${String(n + 1).padStart(3, "0")}</td>
            <td class="item-produto"><div class="grid-titulo">${escapar(i.produto_nome)}</div><div class="grid-subtitulo">Cód. ${escapar(i.produto)}${i.preco_tabela !== null && i.preco_tabela !== undefined ? ` · ${servico ? "preço" : "tabela"} hoje ${moeda(i.preco_tabela)}` : ""}</div>
                ${av.length ? `<div class="item-aviso text-danger">${av.map(escapar).join("<br>")}</div>` : ""}</td>
            ${servico ? "" : `<td data-rotulo="Unidade"><select class="form-control form-control-sm it-unidade" ${d}>${opcoesUnidade(i)}</select></td>
            <td data-rotulo="Tabela"><select class="form-control form-control-sm it-tabela" ${d}>${opcoesTabela(i.tabela, i.tabela_nome)}</select></td>`}
            <td data-rotulo="Quantidade"><input class="form-control form-control-sm text-right it-quantidade" inputmode="decimal" value="${escapar(qtd(i.quantidade, 7))}" ${d}></td>
            <td data-rotulo="Unitário"><input class="form-control form-control-sm text-right it-unitario" inputmode="decimal" value="${valor2(i.valor_unitario)}" ${d}></td>
            <td data-rotulo="Desc. %"><input class="form-control form-control-sm text-right it-percentual" inputmode="decimal" value="${valor2(i.percentual_desconto)}" ${d}></td>
            <td data-rotulo="Desc. R$"><input class="form-control form-control-sm text-right it-desconto" inputmode="decimal" value="${valor2(i.valor_desconto)}" ${d}></td>
            <td class="text-right text-nowrap font-weight-bold" data-rotulo="Total">${valor2(i.valor_total)}</td>
            <td class="text-nowrap">${leitura ? "" : `
                <button type="button" class="btn btn-link btn-sm p-0 it-subir" title="Subir" ${n === 0 ? "disabled" : ""}><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-link btn-sm p-0 ml-1 it-descer" title="Descer" ${n === itens.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-link btn-sm text-danger p-0 ml-2 it-remover" title="Tirar do padronizado"><i class="fas fa-trash-alt"></i></button>`}</td>
        </tr>`;
    }).join(""));
}

/** Serviço: o preço de venda atual (cad_serv.VALOR); com `aplicarPreco`, vira o unitário. */
async function atualizarPrecoServico(i, aplicarPreco) {
    const r = await api_requisicao("GET", `/padronizado_cadastro/servico_item?servico=${i.produto}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o serviço");
    Object.assign(i, { unidade: 0, tabela: 0, preco_minimo: null, preco_tabela: r.dados.preco });
    if (aplicarPreco) { i.valor_unitario = r.dados.preco; recalcular(i, "percentual"); }
}

/** Busca na API o preço da tabela para a unidade e o preço mínimo; com `aplicarPreco`, troca o unitário. */
async function atualizarPreco(i, aplicarPreco) {
    if (ehServico()) return atualizarPrecoServico(i, aplicarPreco);
    const r = await api_requisicao("GET", `/padronizado_cadastro/produto_item?produto=${i.produto}&unidade=${i.unidade}&tabela=${i.tabela}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o produto");
    const p = r.dados;
    Object.assign(i, { unidades: p.unidades, unidade: p.unidade, unidade_sigla: p.unidade_sigla, fracionavel: p.fracionavel, preco_minimo: p.preco_minimo, preco_tabela: p.preco });
    if (aplicarPreco && p.preco !== null) { i.valor_unitario = p.preco; recalcular(i, "percentual"); }
}

async function adicionar(produto) {
    if (itens.some((i) => Number(i.produto) === Number(produto.codigo))) {
        toastr["warning"](`O ${nomeItem()} ${produto.codigo} já está no item ${String(itens.findIndex((i) => Number(i.produto) === Number(produto.codigo)) + 1).padStart(3, "0")}.`);
        return;
    }
    const tabela = ehServico() ? 0 : Number($("#tabela_padrao").val()) || permissoes.padrao || 0;
    const item = { produto: Number(produto.codigo), produto_nome: produto.descricao || produto.nome || `${ehServico() ? "Serviço" : "Produto"} ${produto.codigo}`, unidade: 0, tabela, quantidade: 1, valor_unitario: 0, percentual_desconto: 0, valor_desconto: 0, original: null };
    await atualizarPreco(item, true);
    if (!ehServico() && item.valor_unitario === 0 && item.preco_tabela === null) toastr["info"]("O produto não tem preço nesta tabela: informe o valor unitário.");
    if (ehServico() && item.valor_unitario === 0) toastr["info"]("O serviço está sem preço de venda: informe o valor unitário.");
    recalcular(item);
    itens.push(item);
    desenhar();
    aoMudar();
    $(`#lista_itens tr[data-indice=${itens.length - 1}] .it-quantidade`).trigger("focus").trigger("select");
}

/** Substitui os itens pelos de outro padronizado (o "Copiar" do desktop). */
async function copiarDe(codigo) {
    const r = await api_requisicao("GET", `/padronizado_cadastro/${codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível ler o padronizado");
    itens = r.dados.itens.map((i) => ({ ...i, original: null }));
    for (const i of itens) await atualizarPreco(i, false);
    desenhar();
    aoMudar();
    toastr["success"](`Itens copiados do padronizado ${r.dados.codigo} - ${r.dados.descricao}.`);
}

export async function iniciarItens({ lista = [], modo, aoAlterar = () => {} }) {
    leitura = modo === "view";
    aoMudar = aoAlterar;
    itens = lista.map((i) => ({ ...i }));
    itens.forEach((i) => { i.original = chaveOriginal(i); });
    if (!leitura && !ehServico()) {
        const r = await api_get("/padronizado_cadastro/tabelas").catch(() => null);
        if (r && Array.isArray(r.data)) {
            tabelas = r.data;
            permissoes = { padrao: Number(r.padrao) || 0, pode_trocar_tabela: !!r.pode_trocar_tabela, pode_abaixo_minimo: !!r.pode_abaixo_minimo };
            $("#tabela_padrao").html(opcoesTabela(permissoes.padrao)).prop("disabled", !permissoes.pode_trocar_tabela)
                .attr("title", permissoes.pode_trocar_tabela ? "" : "Trocar a tabela exige a permissão 017.36");
        }
    }
    desenhar();
    if (leitura) return;

    const $l = $("#lista_itens");
    const linhaDe = (el) => itens[Number($(el).closest("tr").data("indice"))];
    $l.on("change", ".it-quantidade, .it-unitario, .it-percentual, .it-desconto", function () {
        const i = linhaDe(this);
        if ($(this).hasClass("it-quantidade")) i.quantidade = Math.round(numero($(this).val()) * 1e7) / 1e7;
        if ($(this).hasClass("it-unitario")) i.valor_unitario = r2(numero($(this).val()));
        if ($(this).hasClass("it-desconto")) i.valor_desconto = r2(numero($(this).val()));
        if ($(this).hasClass("it-percentual")) i.percentual_desconto = r2(numero($(this).val()));
        recalcular(i, $(this).hasClass("it-desconto") ? "valor" : "percentual");
        if (alterado(i) && i.preco_minimo === undefined) return atualizarPreco(i, false).then(() => { desenhar(); aoMudar(); });
        desenhar();
        aoMudar();
    });
    $l.on("change", ".it-unidade, .it-tabela", async function () {
        const i = linhaDe(this);
        if ($(this).hasClass("it-unidade")) i.unidade = Number($(this).val());
        else i.tabela = Number($(this).val());
        await atualizarPreco(i, true);
        desenhar();
        aoMudar();
    });
    $l.on("click", ".it-remover", function () { itens.splice(Number($(this).closest("tr").data("indice")), 1); desenhar(); aoMudar(); });
    $l.on("click", ".it-subir, .it-descer", function () {
        const n = Number($(this).closest("tr").data("indice"));
        const m = $(this).hasClass("it-subir") ? n - 1 : n + 1;
        [itens[n], itens[m]] = [itens[m], itens[n]];
        desenhar();
        aoMudar();
    });
    $("#btn_adicionar_item").on("click", () => (ehServico()
        ? buscarServico({ titulo: "Serviço do padronizado", aoSelecionar: adicionar })
        : buscarProduto({ titulo: "Produto do padronizado", aoSelecionar: adicionar })));
    $("#btn_copiar_itens").on("click", () => abrirBusca({
        titulo: `Copiar os ${nomeItem()}s de outro padronizado`, endpoint: "/padronizado_cadastro/", params: comTipo({ mostrar_inativos: "1" }), placeholder: "Descrição, identificação ou código",
        item: (p) => ({ codigo: p.codigo, titulo: p.descricao, subtitulo: `${p.identificacao || ""} · ${p.qtd_itens} item(ns) · ${moeda(p.valor_total)}`, selo: p.ativo === "N" ? { texto: "Inativo", cor: "warning" } : null }),
        aoSelecionar: async (p) => {
            if (itens.length) {
                const ok = await Swal.fire({ icon: "question", title: `Substituir os ${nomeItem()}s?`, text: `Os ${nomeItem()}s deste padronizado serão trocados pelos do padronizado ${p.codigo} - ${p.descricao}.`, showCancelButton: true, confirmButtonText: "Substituir", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            await copiarDe(p.codigo);
        },
    }));
}

export async function copiarItensDe(codigo) { await copiarDe(codigo); }

/** Itens para a API. */
export function coletarItens() {
    return itens.map((i) => ({ produto: i.produto, unidade: i.unidade, tabela: i.tabela, quantidade: i.quantidade, valor_unitario: i.valor_unitario, valor_desconto: i.valor_desconto }));
}

export const quantidadeItens = () => itens.length;
