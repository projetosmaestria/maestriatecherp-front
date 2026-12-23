import { api_requisicao } from "../../helpers/api/requisicao.js";
import { escapar, qtd, tabela } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { carregarResumo, blocoDatas, blocoOperacoes, blocoApontamentos, blocoConsumo, blocoPedidos, bloqueado, textoRoteiroOrigem } from "./utils/detalhe.js";
import { itensMenu, ligarAcoesOrdem, seloOperacao } from "./utils/acoes.js";
import { selosSituacao } from "./utils/listagem.js";
import { iniciarFotosCadastro } from "../../helpers/fotos_cadastro.js";

/*
 * PPCP > Ordens de produção > visualização da OP: dados, datas e andamento, operações (400.01), componentes e
 * empenho, pedidos de origem, apontamentos, características, imagens, o menu "Mais ações" e o Histórico de alterações (tabela producoes).
 */

const id = $(".tela").data("id");
const texto = (v) => escapar(v || "") || '<span class="text-muted">—</span>';

async function operacoes(op) {
    if (op.operacoes && op.operacoes.bloqueado) {
        $("#op_operacoes").html(bloqueado("Operações: sem permissão", op.operacoes.mensagem));
        return;
    }
    const r = await api_requisicao("GET", `/ordens_producao/${id}/operacoes`);
    if (!r.ok) { $("#op_operacoes").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar as operações.")}</div>`); return; }
    const linhas = r.dados.data.map((o) => `
        <tr><td class="grid-numero">${o.sequencia}</td>
        <td><div class="grid-titulo">${escapar(o.descricao)}</div><div class="grid-subtitulo">${[o.recurso, o.celula ? `Célula ${o.celula}` : ""].filter(Boolean).map(escapar).join(" · ")}</div></td>
        <td>${seloOperacao(o.situacao)}</td>
        <td class="text-right grid-numero">${escapar(o.tempo_previsto || "—")}</td><td class="text-right grid-numero">${escapar(o.tempo_gasto || "—")}</td>
        <td class="text-right grid-numero">${qtd(o.produzido)}</td><td class="text-right grid-numero">${o.perdido ? `<span class="text-danger">${qtd(o.perdido)}</span>` : "0"}</td>
        <td class="text-nowrap small grid-numero">${escapar(o.cod_barras || "")}</td></tr>`);
    $("#op_operacoes").html(tabela([["Seq."], ["Operação"], ["Situação"], ["Previsto", 1], ["Gasto", 1], ["Produzido", 1], ["Perdido", 1], ["Código de barras"]], linhas, "Esta ordem não tem operações."));
}

async function componentes() {
    const r = await api_requisicao("GET", `/ordens_producao/${id}/componentes`);
    if (!r.ok) { $("#op_componentes").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar os componentes.")}</div>`); return; }
    const linhas = r.dados.data.map((c) => `
        <tr><td><div class="grid-titulo">${escapar(c.descricao || `Produto ${c.produto}`)}</div><div class="grid-subtitulo">Cód. ${escapar(c.produto)}${c.referencia ? ` · Ref. ${escapar(c.referencia)}` : ""} · ${escapar(c.setor_nome || (c.setor ? `Setor ${c.setor}` : "sem setor"))}</div></td>
        <td class="text-right grid-numero">${qtd(c.previsto)} ${escapar(c.unidade || "")}</td><td class="text-right grid-numero">${qtd(c.utilizado)}</td>
        <td class="text-right grid-numero">${c.perdido ? `<span class="text-danger">${qtd(c.perdido)}</span>` : "0"}</td></tr>`);
    $("#op_componentes").html(tabela([["Componente"], ["Previsto", 1], ["Utilizado", 1], ["Perdido", 1]], linhas, "Esta ordem não tem componentes."));
}

async function caracteristicas() {
    const r = await api_requisicao("GET", `/ordens_producao/${id}/caracteristicas`);
    if (!r.ok) { $("#op_caracteristicas").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar as características.")}</div>`); return; }
    const lista = r.dados.data;
    $("#resumo_caracteristicas").text(lista.length ? `(${lista.length})` : "");
    const linhas = lista.map((c) => `
        <tr><td class="grid-titulo">${escapar(c.descricao)}</td>
        <td class="text-right">${c.tipo === "TEXTO" ? texto(c.valor) : `<span class="grid-numero">${Number(c.valor).toLocaleString("pt-BR", { maximumFractionDigits: 7 })}</span>`} ${escapar(c.unidade)}</td></tr>`);
    $("#op_caracteristicas").html(tabela([["Característica"], ["Valor", 1]], linhas, "Esta ordem não tem características."));
}

function desenhar(op) {
    document.title = `OP ${op.codigo} · Ordens de produção`;
    $("#subtitulo_op").text(`${op.produto_descricao || ""}`);
    $("#selos_op").html(selosSituacao(op));
    $("#op_produto").text(op.produto_descricao || `Produto ${op.produto}`);
    $("#op_produto_detalhe").html(`Cód. ${escapar(op.produto)}${op.referencia ? ` · Ref. ${escapar(op.referencia)}` : ""}`);
    $("#op_quantidade").html(`${qtd(op.quantidade)} ${escapar(op.unidade || "")}`);
    $("#op_situacao").html(selosSituacao(op));
    $("#op_cod_producao").html(texto(op.cod_producao));
    $("#op_empresa").html(texto(op.empresa));
    $("#op_responsavel").html(texto(op.responsavel_nome));
    $("#op_setor").html(texto(op.setor_acabado_nome));
    $("#op_roteiro").html(textoRoteiroOrigem(op.roteiro));
    $("#op_lote").html(texto(op.lote) + (op.lote_producao ? ` <small class="text-muted">· lote de produção ${escapar(op.lote_producao)}</small>` : ""));
    $("#op_observacoes").html(texto(op.observacoes));
    $("#op_andamento").html(`${blocoDatas(op)}<hr class="my-2">${blocoOperacoes(op)}<hr class="my-2"><div class="small text-muted mb-1">Consumo dos componentes</div>${blocoConsumo(op)}`);
    $("#op_apontamentos").html(blocoApontamentos(op) + (op.etiquetas_impressas ? `<div class="pd-linha mt-1"><span>Etiquetas impressas</span><span class="grid-numero">${op.etiquetas_impressas}</span></div>` : ""));
    $("#op_pedidos").html(blocoPedidos(op));
    // Ordem encerrada não se altera (estorne antes): o Editar fica desabilitado
    if (op.situacao === "E") $("#btn_editar_op").addClass("disabled").attr({ "aria-disabled": "true", tabindex: "-1", title: "Ordem encerrada: estorne o encerramento para alterar" });
    $("#menu_mais_acoes").html(itensMenu(op));
    $("#btn_mais_acoes").prop("disabled", false);
}

async function carregar() {
    try {
        const op = await carregarResumo(id);
        desenhar(op);
        $("#carregando_op").addClass("d-none");
        $("#conteudo_op").removeClass("d-none");
        await Promise.all([operacoes(op), componentes(), caracteristicas()]);
    } catch (e) {
        $("#carregando_op").addClass("d-none");
        $("#erro_op").removeClass("d-none").text(e && e.mensagem ? e.mensagem.replace(/<[^>]+>/g, " ") : "Não foi possível carregar a ordem de produção.");
    }
}

$(function () {
    ligarAcoesOrdem({
        depoisDeAlterar: () => carregar(),
        depoisDeExcluir: () => { location.href = `${window.base_url || ""}/ppcp/production_orders`; },
    });
    carregar();
    iniciarFotosCadastro({
        caminho: `/ordens_producao/${id}/imagens`, ids: { lista: "#lista_imagens" }, texto: "Imagem da ordem de produção", nome: "imagem", leitura: true, aceitaPdf: true,
        aoMudar: (itens) => $("#resumo_imagens").text(itens.length ? `(${itens.length})` : ""),
    });
    iniciarHistorico({ tabela: "producoes", registroId: id });
});
