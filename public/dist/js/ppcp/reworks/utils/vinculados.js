import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, base, dataBr, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Seção "Compras e pagamentos vinculados" do retrabalho (GET /retrabalho/:id/vinculados): solicitações, orçamentos e
 * pedidos de compra e contas a pagar que apontam para ele, com o link de cada um. O vínculo é feito nas próprias telas
 * (campo Retrabalho). Só os títulos entram no custo; os gerados pelas despesas já são contados na seção Despesas.
 */

const ROTA_SOLICITACAO = { P: "", S: "servico/", N: "sem_cadastro/" };
const TIPO_SOLICITACAO = { S: "Serviço", N: "Sem cadastro" };

const cartao = ({ href, titulo, selo = "", detalhe, valor = "" }) => `
    <div class="d-flex align-items-start justify-content-between border-bottom py-2" style="gap:.75rem">
        <div style="min-width:0">
            <a class="grid-titulo" href="${href}">${titulo}</a>${selo ? ` <span class="badge badge-light border">${escapar(selo)}</span>` : ""}
            <div class="grid-subtitulo" style="overflow-wrap:anywhere">${detalhe}</div>
        </div>
        ${valor ? `<div class="grid-numero text-right text-nowrap">${valor}</div>` : ""}
    </div>`;

const bloco = (titulo, itens, vazio) => `<h6 class="mt-3 mb-1">${titulo}${itens.length ? ` <small class="text-muted">(${itens.length})</small>` : ""}</h6>
    ${itens.length ? itens.join("") : `<p class="text-muted small mb-2">${vazio}</p>`}`;

const juntar = (partes) => partes.filter(Boolean).map((p) => escapar(p)).join(" · ");
const quantidade = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export async function carregarVinculados(codigo) {
    const r = await api_requisicao("GET", `/retrabalho/${codigo}/vinculados`);
    const $corpo = $("#vinculados_corpo");
    if (!r.ok) { $corpo.html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível carregar os vínculos agora.")}</div>`); return; }
    const { solicitacoes, orcamentos, titulos, gastos_vinculados: gastos } = r.dados;
    const total = solicitacoes.length + orcamentos.length + titulos.length;
    $("#resumo_vinculados").text(total ? `· ${total} ${total === 1 ? "registro" : "registros"}` : "· nenhum");

    const htmlSolicitacoes = solicitacoes.map((s) => cartao({
        href: `${base()}/purchase/purchase_requests/${ROTA_SOLICITACAO[s.tipo] || ""}view/${s.codigo}`,
        titulo: `Solicitação ${escapar(s.numero)}`, selo: TIPO_SOLICITACAO[s.tipo] || "",
        detalhe: juntar([s.descricao, `quantidade ${quantidade(s.quantidade)}`, dataBr(s.data), s.situacao_nome]),
    }));
    const htmlOrcamentos = orcamentos.map((o) => cartao({
        href: `${base()}/purchase/${o.tipo === "pedido" ? "purchase_orders" : "purchase_quotes"}/view/${o.codigo}`,
        titulo: `${o.tipo === "pedido" ? "Pedido" : "Orçamento"} ${escapar(o.codigo)}`,
        detalhe: juntar([o.fornecedor, dataBr(o.data), o.situacao_nome]), valor: moeda(o.total),
    }));
    const htmlTitulos = titulos.map((t) => cartao({
        href: `${base()}/financial/payments/view/${t.codigo}`,
        titulo: `Título ${escapar(t.documento || t.codigo)}`, selo: t.de_despesa ? "Gerado pelas despesas" : "",
        detalhe: juntar([t.fornecedor, t.parcela ? `parcela ${t.parcela}` : "", `vence ${dataBr(t.vencimento)}`, t.data_pagamento ? `pago em ${dataBr(t.data_pagamento)}` : "em aberto"]), valor: moeda(t.valor),
    }));
    $corpo.html(`<p class="ajuda">Para vincular, escolha este retrabalho no campo "Retrabalho" da solicitação de compra, do orçamento de compra ou do pagamento.
            Só as contas a pagar entram no custo (${moeda(gastos)} em outros gastos vinculados); as geradas pelas despesas já são contadas em Despesas.</p>
        ${bloco("Solicitações de compra", htmlSolicitacoes, "Nenhuma solicitação vinculada.")}
        ${bloco("Orçamentos e pedidos de compra", htmlOrcamentos, "Nenhum orçamento ou pedido vinculado.")}
        ${bloco("Contas a pagar", htmlTitulos, "Nenhum título vinculado.")}`);
}
