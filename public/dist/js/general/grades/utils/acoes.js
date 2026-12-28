import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, base, itensMenu as montarItens, janela, consultar, falhou, tabela, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { abrirVinculoLojaIntegrada, marcarItemMenu } from "../../../helpers/lojaintegrada_vinculo.js";
import { abrirVinculoCommerceplus, marcarItemMenuCommerceplus } from "../../../helpers/commerceplus_vinculo.js";
import { abrirVinculoMagento2, marcarItemMenuMagento2 } from "../../../helpers/magento2_vinculo.js";
import { abrirVinculoSisEcommerce, marcarItemMenuSis } from "../../../helpers/sisecommerce_vinculo.js";
import { abrirVinculoTray, marcarItemMenuTray } from "../../../helpers/tray_vinculo.js";
import { abrirVinculoWapstore, marcarItemMenuWapstore } from "../../../helpers/wapstore_vinculo.js";
import { abrirAnunciosXkey, marcarItemMenu as marcarXkey } from "../../../helpers/xkeymarketplace_catalogo.js";
import { abrirVinculoAnyMarket, marcarItemMenuAnyMarket } from "../../../helpers/anymarket_vinculo.js";
import { abrirVinculoPrecode, marcarItemMenuPrecode } from "../../../helpers/precode_vinculo.js";

/*
 * Menu "Mais ações" da grade (linha da listagem e prévia), com as ações do menu de contexto da consulta de grades do
 * SAX desktop (Grades.pas; as "Integrações" não entram). Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-<ação> da .tela):
 *   Produtos da grade            009.01  abre Cadastros > Produtos filtrada pela grade (filtro avançado "Grade")
 *   Subprodutos que compõem      009.08  janela com a composição e os serviços (API /grade/:id/subprodutos)
 *   Processos que compõem        009.08  janela com os processos de produção (API /grade/:id/processos)
 *   Relatório da estrutura       300.05 + 009.08  PDF (general/grades/estrutura/:id)
 *   Duplicar grade               300.02  abre o cadastro de grade nova preenchido com os dados desta (grava só ao salvar)
 *   Loja Integrada               1014/315  vínculo da grade com a loja por empresa e "Enviar agora" (433.65); só aparece com a
 *                                         integração ligada em alguma empresa liberada (helpers/lojaintegrada_vinculo.js)
 *   Magento 2                    1014/315  marcação da grade para a loja por empresa (enviar, ativo, visibilidade, SKU e
 *                                         lojas) e "Enviar agora" (433.68) (helpers/magento2_vinculo.js)
 *   Commerceplus                 1014/315  o mesmo para a Commerceplus (433.53): integrar, ativo na loja e SKU, com a opção de
 *                                         aplicar aos produtos da grade (helpers/commerceplus_vinculo.js)
 *   SIS eCommerce                1014/315  o mesmo para a SIS eCommerce (433.71), com a opção de aplicar aos produtos da
 *                                         grade (helpers/sisecommerce_vinculo.js)
 *   Tray                         1014/315  o mesmo para a Tray (433.77), com o tipo do código, o saldo fixo e a margem de
 *                                         segurança (helpers/tray_vinculo.js)
 *   Wapstore                     1014/315  envio, código e fotos da grade na Wapstore (433.35), com a opção de aplicar aos
 *                                         produtos (helpers/wapstore_vinculo.js)
 *   MaestriaTech Marketplace             1014/315  anúncios da grade por empresa e "Enviar agora" (433.74); só com a integração ligada
 *                                         em alguma empresa liberada (helpers/xkeymarketplace_catalogo.js)
 *   AnyMarket                    1014/315  vínculo da grade com a AnyMarket por empresa e "Enviar agora" (433.50); só aparece
 *                                         com a integração ligada em alguma empresa liberada (helpers/anymarket_vinculo.js)
 */

const grades = new Map();
export function lembrar(g) {
    if (!g || g.codigo === undefined) return;
    grades.set(String(g.codigo), { ...(grades.get(String(g.codigo)) || {}), ...g });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos da grade"],
        ["subprodutos", "fa-sitemap", "Subprodutos que compõem a grade"],
        ["processos", "fa-cogs", "Processos que compõem a grade"],
    ]],
    ["Relatórios", [
        ["estrutura", "fa-file-pdf", "Relatório da estrutura da grade (PDF)"],
    ]],
    ["Ações", [
        ["duplicar", "fa-clone", "Duplicar grade"],
        ["magento2", "fa-store", "Magento 2"],
        ["lojaintegrada", "fa-shopping-bag", "Loja Integrada"],
        ["commerceplus", "fa-shopping-bag", "Commerceplus"],
        ["sisecommerce", "fa-shopping-basket", "SIS eCommerce"],
        ["tray", "fa-shopping-cart", "Tray"],
        ["wapstore", "fa-cash-register", "Wapstore"],
        ["xkeymarketplace", "fa-store", "MaestriaTech Marketplace"],
        ["anymarket", "fa-store-alt", "AnyMarket"],
        ["precode", "fa-store", "Precode"],
    ]],
];

export function itensMenu(g) {
    lembrar(g);
    return marcarItemMenuPrecode(marcarItemMenuMagento2(marcarItemMenuAnyMarket(marcarXkey(marcarItemMenuWapstore(marcarItemMenuTray(marcarItemMenuSis(marcarItemMenuCommerceplus(marcarItemMenu(montarItens(GRUPOS, { atributo: "acao-grade", codigo: g.codigo }))))))))));
}

const titulo = (g) => `Cód. ${escapar(g.codigo)}${g.descricao ? ` · ${escapar(g.descricao)}` : ""}`;

function produtos(g) {
    // Todas as variações (ativas e inativas) da grade, pelo campo "Grade" do filtro avançado de Produtos
    abrirTelaFiltrada({
        chave: "produtos",
        rota: "general/products",
        condicao: condicaoEm("grade_codigo", g.codigo, `${g.codigo} - ${g.descricao || ""}`),
        filtros: { texto: "", grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "" },
    });
}

const linhaComposicao = (i) => `
    <tr><td class="grid-numero">${escapar(i.seq)}</td>
    <td><div class="grid-titulo">${escapar(i.descricao || `Produto ${i.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(i.produto)}${i.ativo === "N" ? " · inativo" : ""}</div></td>
    <td class="text-right grid-numero">${qtd(i.quantidade, 4)} ${escapar(i.unidade || "")}</td>
    <td class="text-right grid-numero">${i.perda ? qtd(i.perda, 4) : "—"}</td>
    <td class="text-right grid-numero">${qtd(i.quantidade + i.perda, 4)}</td></tr>`;

async function subprodutos(g) {
    const $m = janela("Subprodutos que compõem a grade", `${titulo(g)} · composição e serviços`);
    let d;
    try { d = await consultar(`/grade/${encodeURIComponent(g.codigo)}/subprodutos`); } catch (r) { return falhou($m, r); }
    const composicao = tabela([["Item"], ["Subproduto"], ["Quantidade", 1], ["Perda", 1], ["Com perda", 1]], d.data.map(linhaComposicao), "A grade não tem subprodutos na composição.");
    const servicos = tabela([["Item"], ["Serviço"], ["Quantidade", 1]], d.servicos.map((s) => `
        <tr><td class="grid-numero">${escapar(s.seq)}</td><td><div class="grid-titulo">${escapar(s.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(s.servico)}</div></td>
        <td class="text-right grid-numero">${qtd(s.quantidade, 2)}</td></tr>`), "A grade não tem serviços na composição.");
    $m.find(".modal-body").html(`
        <div class="tela-resumo mb-2">${d.total.toLocaleString("pt-BR")} subproduto${d.total === 1 ? "" : "s"} · ${d.servicos.length} serviço${d.servicos.length === 1 ? "" : "s"}</div>
        ${composicao}
        <h6 class="font-weight-bold mt-4">Serviços</h6>${servicos}
        <p class="ajuda mt-2 mb-0">A composição vale para todas as variações da grade. A quantidade com perda é a quantidade mais a perda informada.</p>`);
}

async function processos(g) {
    const $m = janela("Processos que compõem a grade", `${titulo(g)} · processos de produção`, "modal-lg");
    let d;
    try { d = await consultar(`/grade/${encodeURIComponent(g.codigo)}/processos`); } catch (r) { return falhou($m, r); }
    const linhas = d.data.map((p) => `<tr><td class="grid-numero">${escapar(p.item)}</td><td><div class="grid-titulo">${escapar(p.descricao)}</div><div class="grid-subtitulo">Cód. ${escapar(p.processo)}</div></td></tr>`);
    $m.find(".modal-body").html(d.aviso
        ? `<div class="alert alert-info mb-0">${escapar(d.aviso)}</div>`
        : tabela([["Item"], ["Processo"]], linhas, "A grade não tem processos cadastrados."));
}

function estrutura(g) {
    window.open(`${base()}/general/grades/estrutura/${encodeURIComponent(g.codigo)}`, "_blank", "noopener");
}

/** Duplicar: abre o cadastro de grade nova já preenchido com os dados desta grade; nada é gravado até o usuário salvar. */
function duplicar(g) {
    location.href = `${base()}/general/grades/create?copiar=${encodeURIComponent(g.codigo)}`;
}

export function ligarAcoesGrade() {
    $(document).on("click", "[data-acao-grade]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-grade");
        const g = grades.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "produtos": produtos(g); break;
            case "subprodutos": subprodutos(g); break;
            case "processos": processos(g); break;
            case "estrutura": estrutura(g); break;
            case "duplicar": duplicar(g); break;
            case "magento2": abrirVinculoMagento2("grade", g.codigo, g.descricao); break;
            case "lojaintegrada": abrirVinculoLojaIntegrada("grade", g.codigo, g.descricao); break;
            case "commerceplus": abrirVinculoCommerceplus("grade", g.codigo, g.descricao); break;
            case "sisecommerce": abrirVinculoSisEcommerce("grade", g.codigo, g.descricao); break;
            case "tray": abrirVinculoTray("grade", g.codigo, g.descricao); break;
            case "wapstore": abrirVinculoWapstore("grade", g.codigo, g.descricao); break;
            case "xkeymarketplace": abrirAnunciosXkey("grade", g.codigo, g.descricao); break;
            case "anymarket": abrirVinculoAnyMarket("grade", g.codigo, g.descricao); break;
            case "precode": abrirVinculoPrecode("grade", g.codigo, g.descricao); break;
            default: break;
        }
    });
}
