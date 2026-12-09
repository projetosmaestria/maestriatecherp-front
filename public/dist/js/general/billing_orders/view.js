import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { escapar, base, dataBr } from "../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "./utils/acoes.js";
import { seloSituacao } from "./utils/listagem.js";

/*
 * Tela da ordem de faturamento (Ver): dados do faturamento, resumo, os contratos/pedidos (ou parcelas recebidas), os
 * faturamentos gerados e o Visualizar/imprimir (TRel_OrdemFatur), com as ações que a situação permite.
 */

let ordem = null;
const $tela = () => $(".tela").first();
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const simNao = (v) => (v === "S" ? "Sim" : "Não");
const AJUDA = {
    A: "Ordem em aberto: dá para alterar (tirar itens e mudar o desconto) e excluir. O faturamento da ordem é feito no SAX desktop.",
    F: "Ordem faturada: as notas geradas estão abaixo. O estorno e o cancelamento continuam no SAX desktop.",
    C: "Ordem cancelada: fica só para consulta.",
};

function textoFaturamento(f) {
    return f && f.transacao ? [`${f.transacao} / ${f.transacao_nome}`, f.serie_nome && `série ${f.serie_nome}`, f.plano_nome && `plano ${f.plano_nome}`].filter(Boolean).join(" · ") : "";
}

function desenharDados(o) {
    const item = (rotulo, valor, classe = "col-12 col-md-6") => (valor ? `<dt class="${classe}">${rotulo}</dt><dd class="${classe}">${escapar(valor)}</dd>` : "");
    const tipo = o.recebimentos ? "Ordem de recebimentos" : o.lote ? `Lote de pedidos ${o.lote}${o.lote_descricao ? ` - ${o.lote_descricao}` : ""}` : "Contratos/pedidos";
    $("#dados_ordem").html([
        item("Empresa", o.empresa_nome), item("Cadastro", `${dataBr(o.data_cadastro)} ${String(o.hora_cadastro || "").slice(0, 5)}`),
        item("Transação", o.transacao ? `${o.transacao} / ${o.transacao_nome}` : ""), item("Série", o.serie_nome),
        item("Plano de contas", o.plano_nome), item("Vencimento dos contratos", o.venc_contrato),
        item("Tipo", tipo), item("Agrupar pedidos do mesmo cliente", simNao(o.agrupar)),
        item("Frete", `Não faturar: ${simNao(o.nao_faturar_frete)} · considerar no recebimento: ${simNao(o.considerar_frete_recebimento)}`),
        item("Tipo de utilização", o.tipo_utilizacao_nome),
        item("Item da lista de serviços", o.item_servico ? `${o.item_servico_codigo} - ${o.item_servico_descricao}` : ""),
        item("Item da NBS", o.item_servico_nbs ? `${o.item_servico_nbs_codigo} - ${o.item_servico_nbs_descricao}${o.utilizar_nbs === "S" ? " (usado ao faturar)" : ""}` : ""),
        item("Tributação do município", o.tributacao_municipio ? `${o.tributacao_municipio_codigo} - ${o.tributacao_municipio_descricao}` : ""),
        item("Destinatário da nota", o.recebimentos ? (o.destinatario === "RESPONSAVEL" ? "Responsável financeiro" : "Cliente") : ""),
        item("Garantia", textoFaturamento(o.garantia)), item("Cortesia", textoFaturamento(o.cortesia)), item("Assinatura", textoFaturamento(o.assinatura)),
    ].join(""));
    const clientes = new Set(o.pedidos.map((p) => p.cliente)).size;
    $("#numeros_ordem").html(`
        <div><span class="small text-muted">${o.recebimentos ? "Parcelas" : "Contratos/pedidos"}</span><b>${o.pedidos.length}</b></div>
        <div><span class="small text-muted">Clientes</span><b>${clientes}</b></div>
        <div><span class="small text-muted">Valor total</span><b>R$ ${num(o.total)}</b></div>
        <div><span class="small text-muted">Faturamentos</span><b>${o.faturamentos.length}</b></div>`);
    $("#ajuda_situacao").text(AJUDA[o.situacao] || "");
}

function desenharItens(o) {
    const receb = o.recebimentos;
    $("#titulo_itens").text(receb ? "Parcelas recebidas" : "Contratos / pedidos");
    $("#cabecalho_itens").html(receb
        ? '<tr><th>Pedido</th><th>Documento</th><th>Pagamento</th><th>Cliente</th><th class="text-right">Valor</th><th class="text-right">Acréscimo</th><th class="text-right">Desconto</th><th class="text-right">Pago</th></tr>'
        : '<tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Situação</th><th>Nota</th><th class="text-right">Total s/ desc.</th><th class="text-right">Desconto</th><th class="text-right">A faturar</th></tr>');
    if (!o.pedidos.length) { $("#lista_itens").html('<tr><td colspan="8" class="text-muted small">A ordem não tem itens.</td></tr>'); return; }
    $("#lista_itens").html(o.pedidos.map((p) => (receb
        ? `<tr><td class="grid-numero">${escapar(p.codigo)}</td><td>${escapar(p.documento)}</td><td>${dataBr(p.data)}</td><td>${escapar(p.cliente)} - ${escapar(p.cliente_nome)}</td>
            <td class="text-right grid-numero">${num(p.valor_titulo)}</td><td class="text-right grid-numero">${num(p.acrescimo_titulo)}</td><td class="text-right grid-numero">${num(p.desconto_titulo)}</td><td class="text-right grid-numero">${num(p.valor_pago)}</td></tr>`
        : `<tr class="ped-${escapar(p.situacao)}${p.garantia === "S" ? " ped-garantia" : ""}"><td class="grid-numero">${escapar(p.codigo)}${p.devolucao ? ' <span class="badge badge-danger">Devolução</span>' : ""}</td>
            <td>${dataBr(p.data)}</td><td>${escapar(p.cliente)} - ${escapar(p.cliente_nome)}</td><td class="small">${escapar(p.situacao_nome)}</td><td class="small">${escapar(p.faturamento)}</td>
            <td class="text-right grid-numero">${num(p.total_sem_desconto)}</td><td class="text-right grid-numero">${num(p.desconto)}</td><td class="text-right grid-numero">${num(p.valor * (p.devolucao ? -1 : 1))}</td></tr>`)).join(""));
}

function desenharFaturamentos(o) {
    $("#lista_faturamentos").html(o.faturamentos.length ? o.faturamentos.map((f) => `<tr><td class="text-nowrap">${escapar(f.nota)}</td><td>${dataBr(f.emissao)}</td>
        <td>${f.cliente ? `${escapar(f.cliente)} - ${escapar(f.cliente_nome)}` : ""}</td><td class="grid-numero">${f.pedido || ""}</td><td class="text-right grid-numero">${num(f.total)}</td></tr>`).join("")
        : '<tr><td colspan="5" class="text-muted small">A ordem ainda não gerou faturamentos (o faturamento é feito no SAX desktop).</td></tr>');
}

/* ---------- impressão ---------- */

function ajustarImpressao() {
    const porPedido = $("#imp_por").val() === "pedido";
    const valores = $("#imp_valores").is(":checked");
    $("#grupo_imp_pedido").toggle(porPedido);
    $("#imp_rentabilidade").prop("disabled", !valores);
    if (!valores) $("#imp_rentabilidade").prop("checked", false);
    $("#grupo_imp_custo").toggle(valores && $("#imp_rentabilidade").is(":checked"));
}

function abrirImpressao() {
    if (ordem.recebimentos) { toastr["info"]("A ordem de recebimentos não tem produtos para imprimir: confira as parcelas na tela."); return; }
    ajustarImpressao();
    $("#modal_imprimir").modal("show");
}

function gerarImpressao() {
    const marcado = (id) => ($(id).is(":checked") ? "S" : "N");
    const porPedido = $("#imp_por").val() === "pedido";
    const params = new URLSearchParams({
        por: $("#imp_por").val(), quantidade: $("#imp_quantidade").val(), valores: marcado("#imp_valores"), custo: $("#imp_custo").val(), rentabilidade: marcado("#imp_rentabilidade"),
        produtos: porPedido ? marcado("#imp_produtos") : "N", parcelas: porPedido ? marcado("#imp_parcelas") : "N", vendedores: porPedido ? marcado("#imp_vendedores") : "N",
    });
    window.open(`${base()}/general/billing_orders/imprimir/${encodeURIComponent(ordem.codigo)}?${params}`, "_blank");
    $("#modal_imprimir").modal("hide");
}

/* ---------- tela ---------- */

async function carregar() {
    const r = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent($tela().data("id"))}`);
    if (!r.ok || !r.dados) {
        await avisarErroApi(r.status && r.status !== 200 ? r : { status: 404, mensagem: "Ordem não encontrada." }, "Ordem não disponível");
        location.href = `${base()}/general/billing_orders`;
        return false;
    }
    ordem = r.dados;
    $("#titulo_codigo").text(`nº ${ordem.codigo_real}`);
    $("#selo_ordem").html(seloSituacao(ordem));
    desenharDados(ordem);
    desenharItens(ordem);
    desenharFaturamentos(ordem);
    $("#menu_ordem").html(menuAcoes(ordem));
    $("#btn_alterar").toggleClass("d-none", !ordem.permite.alterar);
    return true;
}

$(async function () {
    if (!await carregar()) return;
    iniciarHistorico({ tabela: "ordens_fatur", registroId: ordem.codigo });
    ligarAcoes({ registro: () => ordem, imprimir: abrirImpressao, aoExcluir: () => { location.href = `${base()}/general/billing_orders`; } });
    $("#btn_imprimir").on("click", (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]")) abrirImpressao(); });
    $("#imp_por, #imp_valores, #imp_rentabilidade").on("change", ajustarImpressao);
    $("#btn_gerar_impressao").on("click", gerarImpressao);
    if (new URLSearchParams(location.search).get("acao") === "imprimir") abrirImpressao();
});
