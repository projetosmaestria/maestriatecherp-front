import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela, consultar, falhou, tabela, base } from "../../../helpers/acoes_registro.js";
import { escapar, moeda, dataBr, dataHora, seloTitulo, seloForma, seloItem, SITUACOES_REMESSA } from "../../payment_remittance/utils/comum.js";

/*
 * Pagamento pelo banco (Financeiro > Pagamentos por remessa, API /pagamento_remessa) na tela Pagamentos: selo da
 * situação no banco na grid, nos cards e na prévia (GET /pagamento_remessa/situacoes?codigos=, como o selo da alçada)
 * e a janela "Ver envio ao banco" (GET /pagamento_remessa/titulo/:id) do menu Mais ações. Título que nunca foi à
 * remessa não tem situação e fica sem selo.
 */

/** Situações no banco de vários títulos: { [codigo]: { situacao, situacao_nome, forma, motivo, cancelar, data_agendada } }. */
export async function situacoesBanco(codigos) {
    const lista = [...new Set((codigos || []).map(String).filter(Boolean))].slice(0, 500);
    if (!lista.length) return {};
    const r = await api_requisicao("GET", `/pagamento_remessa/situacoes?codigos=${encodeURIComponent(lista.join(","))}`);
    return r.ok && r.dados && typeof r.dados === "object" ? r.dados : {};
}

/**
 * Títulos enviados ao banco e ainda não resolvidos (RE enviado, AG agendado): não são baixados nem excluídos na tela,
 * a baixa vem do retorno do banco. Mostra o aviso e devolve true quando algum dos códigos está nessa situação.
 */
export async function avisarSeNoBanco(codigos, acao = "baixar") {
    const dados = await situacoesBanco(codigos);
    const presos = Object.entries(dados).filter(([, s]) => s && ["RE", "AG"].includes(s.situacao));
    if (!presos.length) return false;
    const um = presos.length === 1;
    const lista = presos.slice(0, 10).map(([c, s]) => `<li>Título ${escapar(c)}: ${escapar(s.situacao_nome || "no banco")}${s.data_agendada ? ` para ${dataBr(s.data_agendada)}` : ""}</li>`).join("");
    await Swal.fire({
        icon: "warning", title: "Pagamento enviado ao banco",
        html: `<p>${um ? "Este título foi enviado" : `${presos.length} títulos foram enviados`} ao banco pela remessa de pagamento e não ${um ? "pode" : "podem"} ser ${acao === "excluir" ? (um ? "excluído" : "excluídos") : (um ? "baixado" : "baixados")} aqui: a baixa é feita quando o banco confirma o pagamento.</p>
            <ul class="text-left small mb-2">${lista}${presos.length > 10 ? "<li>…</li>" : ""}</ul>
            <p class="small text-muted mb-0">Para pagar de outro jeito, cancele antes o envio em Financeiro &gt; Pagamentos &gt; Pagamentos por remessa.</p>`,
        confirmButtonColor: "#1e1d3f",
    });
    return true;
}

/** Selo "no banco" (vazio quando o título nunca foi à remessa). */
export function seloBanco(s) {
    if (!s || !s.situacao || s.situacao === "NE") return "";
    const detalhe = [s.forma_nome, s.data_agendada ? `agendado para ${dataBr(s.data_agendada)}` : "", s.motivo, s.cancelar === "S" ? "cancelamento pedido ao banco" : ""].filter(Boolean).join(" · ");
    return seloTitulo(s.situacao, s.situacao_nome, detalhe ? `No banco: ${detalhe}` : "Situação no banco", s.andamento);
}

/**
 * Preenche os marcadores <span class="selo-banco" data-codigo="..."></span> ainda vazios dentro de `raiz`
 * (grid ou cards) com uma única consulta.
 */
export async function preencherSelosBanco(raiz) {
    const $marcas = $(raiz).find(".selo-banco[data-codigo]").filter((_, el) => !el.dataset.lido);
    if (!$marcas.length) return;
    $marcas.each((_, el) => { el.dataset.lido = "1"; });
    const dados = await situacoesBanco($marcas.map((_, el) => el.dataset.codigo).get());
    $marcas.each((_, el) => { el.innerHTML = seloBanco(dados[el.dataset.codigo]); });
}

/** Linhas "No banco" da prévia e do formulário. */
export function linhasBanco(t) {
    const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
    if (!t || !t.situacao) return "";
    return linha("No banco", `${seloTitulo(t.situacao, t.situacao_nome, "", t.andamento)}${t.forma ? ` ${seloForma(t.forma, t.forma_nome)}` : ""}`)
        + linha("Agendado para", t.data_agendada ? dataBr(t.data_agendada) : "")
        + linha("Motivo", t.motivo ? escapar(t.motivo) : "")
        + (t.cancelar === "S" ? linha("Cancelamento", "pedido ao banco") : "");
}

/** Tabela "Envios ao banco" do título (remessa, data, valor, situação, mensagem e autenticação). */
export function tabelaEnvios(envios) {
    return tabela([["Remessa"], ["Pagamento"], ["Valor", 1], ["Situação"], ["Mensagem do banco"]], (envios || []).map((e) => {
        const [remessaTexto] = SITUACOES_REMESSA[e.remessa_situacao] || [e.remessa_situacao_nome || ""];
        return `<tr>
            <td><a href="${base()}/financial/payment_remittance?abrir=${encodeURIComponent(e.remessa_id)}">${escapar(e.nome_arquivo || `Remessa ${e.remessa_id}`)}</a>
                <div class="grid-subtitulo">${dataHora(e.gerada_em)} · ${escapar(remessaTexto)}${e.movimento === "C" ? " · cancelamento" : ""}</div></td>
            <td class="text-nowrap">${dataBr(e.data_pagamento)}${e.data_real ? `<div class="grid-subtitulo">pago ${dataBr(e.data_real)}</div>` : ""}<div>${seloForma(e.forma, e.forma_nome)}</div></td>
            <td class="text-right grid-numero text-nowrap">${moeda(e.valor)}${e.valor_real && e.valor_real !== e.valor ? `<div class="grid-subtitulo">pago ${moeda(e.valor_real)}</div>` : ""}</td>
            <td>${seloItem(e.situacao, e.situacao_nome)}</td>
            <td class="small">${escapar(e.mensagem || "")}${e.autenticacao ? `<div class="grid-subtitulo text-break">Autenticação: ${escapar(e.autenticacao)}</div>` : ""}</td>
        </tr>`;
    }), "Este título ainda não foi enviado ao banco.");
}

/** Janela "Ver envio ao banco" (Mais ações da linha e da prévia). */
export async function abrirEnviosBanco(codigo, subtitulo = "") {
    const $m = janela("Envio ao banco", subtitulo || `Título ${escapar(codigo)}`, "modal-xl");
    let d;
    try { d = await consultar(`/pagamento_remessa/titulo/${encodeURIComponent(codigo)}`); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Situação no banco</small><strong>${seloTitulo(d.situacao, d.situacao_nome, "", d.andamento) || "—"}</strong></div>
            <div class="pd-indicador"><small>Forma</small><strong>${d.forma ? seloForma(d.forma, d.forma_nome) : "—"}</strong></div>
            <div class="pd-indicador"><small>Agendado para</small><strong>${dataBr(d.data_agendada) || "—"}</strong></div>
        </div>
        ${d.motivo ? `<div class="alert alert-light border small">${escapar(d.motivo)}</div>` : ""}
        ${d.linha_digitavel ? `<p class="small mb-3"><i class="fas fa-barcode mr-1"></i>Boleto: <span class="grid-numero text-break">${escapar(d.linha_digitavel)}</span>${d.boleto_valor ? ` · ${moeda(d.boleto_valor)}` : ""}${d.boleto_vencimento ? ` · vence ${dataBr(d.boleto_vencimento)}` : ""}</p>` : ""}
        <h6 class="font-weight-bold">Envios ao banco</h6>
        ${tabelaEnvios(d.envios)}`);
}
