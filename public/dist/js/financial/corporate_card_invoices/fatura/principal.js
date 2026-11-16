import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { moeda, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, competenciaBr, dataBr, seloSituacao } from "../utils/listagem.js";
import { avisarErro } from "./comum.js";
import { lancarAvulso, pagar } from "./modais.js";
import { criarConferencia } from "./conferencia.js";

/*
 * Tela da fatura do cartão corporativo (GET /cartao_corporativo/faturas/:id): cabeçalho com o cartão, a competência, o
 * período e a situação, navegação para a anterior/seguinte, totais por tipo, lançamentos e as ações conforme a situação:
 * fechar (gera o título único no contas a pagar), reabrir (sem pagamento), lançar encargo/tarifa/estorno, pagar (total
 * ou parcial), estornar o pagamento, conferir com o arquivo do banco e o PDF. `?acao=fechar|reabrir|pagar|conferir`
 * (vindo do "Mais ações" da listagem) já abre a ação.
 */

let fatura = null;
const id = () => Number($(".tela").data("fatura"));
const AVULSOS = new Set(["encargo", "tarifa", "estorno"]);

function caixa(rotulo, valorHtml, ajuda = "", classes = "col-6 col-md-4 col-xl-3") {
    return `<div class="${classes}"><div class="border rounded p-2 mb-2 h-100"><div class="grid-subtitulo">${rotulo}</div><div class="grid-titulo">${valorHtml}</div>${ajuda ? `<div class="grid-subtitulo">${ajuda}</div>` : ""}</div></div>`;
}

function desenharCabecalho(f) {
    const c = f.cartao_dados || {};
    const nome = `${c.descricao || "Cartão"}${c.final ? ` • ${c.final}` : ""}`;
    document.title = `Fatura ${competenciaBr(f.competencia)} - ${nome}`;
    $("#titulo_fatura").html(`Fatura ${escapar(competenciaBr(f.competencia))} <small class="text-muted">${escapar(nome)}</small>`);
    $("#subtitulo_fatura").html(`Compras de ${dataBr(f.inicio)} a ${dataBr(f.fechamento)} · fecha em ${dataBr(f.fechamento)} · vence em <b>${dataBr(f.vencimento)}</b>`
        + ` · <a href="${base()}/financial/corporate_cards/view/${escapar(f.cartao)}">abrir o cartão</a>`);
    $("#selo_situacao").html(seloSituacao(f.situacao));
    const nav = (sel, alvo) => {
        const $a = $(sel);
        if (alvo) $a.removeClass("disabled").attr("href", `${base()}/financial/corporate_card_invoices/view/${alvo.id}`).attr("title", `Fatura ${competenciaBr(alvo.competencia)}`);
        else $a.addClass("disabled").attr("href", "#");
    };
    nav("#btnAnterior", f.anterior);
    nav("#btnSeguinte", f.seguinte);
}

function desenharTotais(f) {
    const t = f.totais || {};
    const tit = f.titulo_dados;
    const sinal = (v, cls = "") => `<span class="${Number(v) < 0 ? "text-success" : cls}">${moeda(v)}</span>`;
    const pagoAjuda = tit && tit.valor_pago ? `em ${dataBr(tit.data_pagamento)}` : tit ? "título " + escapar(tit.codigo) : "";
    const saldoAjuda = Number(f.saldo_levado) > 0 && f.seguinte
        ? `para a fatura <a href="${base()}/financial/corporate_card_invoices/view/${f.seguinte.id}">${escapar(competenciaBr(f.seguinte.competencia))}</a>`
        : Number(f.saldo_levado) < 0 ? "crédito levado para a seguinte" : "";
    $("#cards_totais").html([
        caixa("Compras e parcelas", moeda(t.compras)),
        caixa("Saldo anterior", moeda(t.saldo_anterior)),
        caixa("Encargos (juros, IOF, multa)", moeda(t.encargos)),
        caixa("Tarifas e anuidade", moeda(t.tarifas)),
        caixa("Estornos e créditos", sinal(t.creditos)),
        caixa("Total da fatura", `<b>${moeda(f.total)}</b>`, f.situacao === "aberta" ? "parcial até o fechamento" : ""),
        caixa("Pago", f.pago ? `<span class="text-success">${moeda(f.pago)}</span>` : "—", pagoAjuda),
        caixa("Saldo levado", Number(f.saldo_levado) ? `<span class="text-danger">${moeda(f.saldo_levado)}</span>` : "—", saldoAjuda),
    ].join(""));
    if (tit) {
        const ap = { A: "aguardando aprovação por alçada", P: "pendente na aprovação por alçada", R: "reprovado na aprovação por alçada" }[tit.aprovacao];
        const aviso = avisoPermissao("titulo");
        $("#cards_totais").append(`<div class="col-12"><p class="ajuda mb-2">Título único no contas a pagar:
            <a ${aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/financial/payments/view/${escapar(tit.codigo)}"`}>${escapar(tit.codigo)}${tit.documento ? ` · ${escapar(tit.documento)}` : ""}</a>
            ${ap ? ` · <b class="text-warning">${ap}</b> (o pagamento só depois de autorizado)` : ""}</p></div>`);
    }
}

function desenharItens(f) {
    const aberta = f.situacao === "aberta";
    const avisoCompra = avisoPermissao("compra");
    const avisoExcluir = avisoPermissao("fechar");
    const linhas = f.itens.map((i) => {
        const titulo = i.compra
            ? `<a ${avisoCompra ? `href="#" data-sem-permissao="${escapar(avisoCompra)}"` : `href="${base()}/financial/corporate_card_purchases/view/${i.compra}"`} class="grid-titulo">${escapar(i.descricao)}</a>`
            : `<span class="grid-titulo">${escapar(i.descricao)}</span>`;
        const sub = [i.tipo_nome + (i.encargo_nome ? ` (${i.encargo_nome})` : ""), i.loja, i.plano_nome].filter(Boolean).map(escapar).join(" · ");
        const parcela = Number(i.parcelas) > 1 ? `${i.parcela}/${i.parcelas}` : "";
        const comprovante = i.compra && (i.tipo === "compra" || i.tipo === "parcela")
            ? (i.comprovantes ? '<i class="fas fa-paperclip text-success" title="Com comprovante"></i>' : '<i class="fas fa-paperclip text-muted" style="opacity:.35" title="Sem comprovante"></i>')
            : "";
        const excluir = aberta && AVULSOS.has(i.tipo) && i.origem !== "S"
            ? `<button type="button" class="btn btn-sm btn-light border btn-excluir-item" data-item="${i.id}" ${avisoExcluir ? `data-sem-permissao="${escapar(avisoExcluir)}"` : ""} title="Excluir este lançamento"><i class="fas fa-trash-alt text-danger"></i></button>`
            : "";
        return `<tr>
            <td class="text-nowrap">${dataBr(i.data)}</td>
            <td>${titulo}<div class="grid-subtitulo">${sub}${parcela ? ` · parcela ${parcela}` : ""}</div></td>
            <td class="d-none d-md-table-cell">${escapar(i.portador_nome || "")}</td>
            <td class="text-center d-none d-sm-table-cell">${comprovante}</td>
            <td class="text-right text-nowrap"><span class="grid-numero${i.valor < 0 ? " text-success font-weight-bold" : ""}">${moeda(i.valor)}</span></td>
            <td class="text-right">${excluir}</td>
        </tr>`;
    });
    $("#itens_fatura").html(linhas.length
        ? `<table class="table grid-padrao mb-0 tabela-itens-fatura">
            <thead><tr><th>Data</th><th>Lançamento</th><th class="d-none d-md-table-cell">Portador</th><th class="text-center d-none d-sm-table-cell" title="Comprovante"><i class="fas fa-paperclip"></i></th><th class="text-right">Valor</th><th></th></tr></thead>
            <tbody>${linhas.join("")}</tbody>
            <tfoot><tr><th colspan="2">Total${f.itens_ocultos ? " da fatura (com os lançamentos de outros portadores)" : ""}</th><th class="d-none d-md-table-cell"></th><th class="d-none d-sm-table-cell"></th><th class="text-right text-nowrap">${moeda(f.total)}</th><th></th></tr></tfoot>
          </table>`
        : `<p class="text-muted mb-0">${f.itens_ocultos ? "Nenhum lançamento seu nesta fatura." : "Nenhum lançamento nesta fatura."}</p>`);
}

function desenharAcoes(f) {
    $("#btnFechar").toggleClass("d-none", !f.pode_fechar);
    $("#btnReabrir").toggleClass("d-none", !f.pode_reabrir);
    $("#btnPagar").toggleClass("d-none", !f.pode_pagar);
    $("#btnEstornar").toggleClass("d-none", !f.pode_estornar);
    $("#btnLancarAvulso").toggleClass("d-none", f.situacao !== "aberta");
    $("#aviso_restrito").toggleClass("d-none", !f.itens_restritos);
}

async function carregar() {
    const r = await api_requisicao("GET", `/cartao_corporativo/faturas/${id()}`);
    if (!r.ok) {
        $("#cards_totais").html(`<div class="col-12"><div class="alert alert-warning">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a fatura.")}</div></div>`);
        $("#subtitulo_fatura").text("");
        return false;
    }
    fatura = r.dados;
    desenharCabecalho(fatura);
    desenharTotais(fatura);
    desenharItens(fatura);
    desenharAcoes(fatura);
    return true;
}

async function confirmar(titulo, html, rotulo) {
    const r = await Swal.fire({ icon: "question", title: titulo, html, showCancelButton: true, confirmButtonText: rotulo, cancelButtonText: "Cancelar", confirmButtonColor: "#375265" });
    return r.isConfirmed;
}

async function fechar() {
    const antes = fatura.fechamento > new Date().toLocaleDateString("sv-SE")
        ? `<p class="text-left text-warning small">O dia de fechamento é ${dataBr(fatura.fechamento)}: fechando antes, compras com data até lá entram na fatura seguinte.</p>` : "";
    const ok = await confirmar(`Fechar a fatura ${competenciaBr(fatura.competencia)}?`,
        `<p class="text-left">Os títulos das compras, parcelas, encargos e do saldo anterior (total de <b>${moeda(fatura.total)}</b>) são agrupados num <b>título único</b> no
            contas a pagar, do emissor do cartão, com vencimento em ${dataBr(fatura.vencimento)} e rateado pelos planos das compras. Antes, os títulos novos com o tipo de pagamento
            do cartão (notas de entrada) entram na fatura.</p>${antes}<p class="text-left small mb-0">Enquanto não houver pagamento, dá para reabrir.</p>`, "Fechar fatura");
    if (!ok) return;
    const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${fatura.id}/fechar`, {});
    if (!r.ok) return avisarErro(r, "A fatura não foi fechada");
    await recarregarTudo();
    const avisos = r.dados.avisos || [];
    if (avisos.length) Swal.fire({ icon: "info", title: "Fatura fechada", html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
    else toastr["success"](`Fatura fechada. Título ${escapar(r.dados.titulo || "")} gerado no contas a pagar.`, "Sucesso");
}

async function reabrir() {
    const ok = await confirmar(`Reabrir a fatura ${competenciaBr(fatura.competencia)}?`,
        '<p class="text-left mb-0">O título único da fatura sai do contas a pagar e os títulos das compras voltam a ficar em aberto (com aprovação por alçada, eles voltam para a aprovação). Depois é só fechar de novo.</p>', "Reabrir");
    if (!ok) return;
    const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${fatura.id}/reabrir`, {});
    if (!r.ok) return avisarErro(r, "A fatura não foi reaberta");
    toastr["success"]("Fatura reaberta.", "Sucesso");
    await recarregarTudo();
}

async function estornar() {
    const tit = fatura.titulo_dados || {};
    const ok = await confirmar("Estornar o pagamento?",
        `<p class="text-left">O pagamento de <b>${moeda(tit.valor_pago)}</b> em ${dataBr(tit.data_pagamento)} sai da conta e o título da fatura volta a ficar em aberto.</p>
        ${Number(fatura.saldo_levado) > 0 ? `<p class="text-left small mb-0">O saldo de ${moeda(fatura.saldo_levado)} levado para a fatura seguinte volta para este título (a fatura seguinte precisa estar aberta).</p>` : ""}`, "Estornar");
    if (!ok) return;
    const r = await api_requisicao("POST", `/cartao_corporativo/faturas/${fatura.id}/estornar`, {});
    if (!r.ok) return avisarErro(r, "O pagamento não foi estornado");
    toastr["success"]("Pagamento estornado.", "Sucesso");
    await recarregarTudo();
}

async function excluirItem(item) {
    const i = fatura.itens.find((x) => String(x.id) === String(item));
    if (!i) return;
    const ok = await confirmar("Excluir o lançamento?", `<p class="text-left mb-0">${escapar(i.tipo_nome)}: ${escapar(i.descricao)} (${moeda(i.valor)})${i.titulo ? ". O título dele sai do contas a pagar." : "."}</p>`, "Excluir");
    if (!ok) return;
    const r = await api_requisicao("DELETE", `/cartao_corporativo/faturas/${fatura.id}/itens/${item}`);
    if (!r.ok) return avisarErro(r, "O lançamento não foi excluído");
    toastr["success"]("Lançamento excluído da fatura.", "Sucesso");
    await recarregarTudo();
}

let conferencia = null;
let historico = null;
async function recarregarTudo() {
    await carregar();
    if (conferencia) await conferencia.carregar();
    if (historico && historico.recarregar) historico.recarregar();
}

export async function iniciarFatura() {
    const ok = await carregar();
    conferencia = criarConferencia({ getFatura: () => fatura, aoLancar: carregar });
    if (ok) await conferencia.carregar();
    else $("#conferencia").html("");
    historico = iniciarHistorico({ tabela: "cartao_fatura", registroId: id() });

    $("#btnFechar").on("click", fechar);
    $("#btnReabrir").on("click", reabrir);
    $("#btnEstornar").on("click", estornar);
    $("#btnPagar").on("click", () => pagar(fatura, recarregarTudo));
    $("#btnLancarAvulso").on("click", () => lancarAvulso(fatura, recarregarTudo));
    $("#itens_fatura").on("click", ".btn-excluir-item", function () { excluirItem($(this).data("item")); });

    // Ação pedida pelo "Mais ações" da listagem
    const acao = new URLSearchParams(location.search).get("acao");
    if (ok && acao) {
        history.replaceState(null, "", location.pathname);
        const botao = { fechar: "#btnFechar", reabrir: "#btnReabrir", pagar: "#btnPagar" }[acao];
        if (botao && !$(botao).hasClass("d-none")) $(botao).trigger("click");
        else if (acao === "conferir") document.getElementById("secao_conferencia").scrollIntoView({ behavior: "smooth", block: "start" });
    }
}
