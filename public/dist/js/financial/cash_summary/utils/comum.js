import { escapar, moeda, dataBr, base, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns do caixa/balcão, usadas pelo Resumo de caixa (listagem, prévia e visualização) e pelo Movimento de
 * caixa: espécies dos saldos, selo da situação, quadro de saldos (com cadeado quando a API devolve `bloqueado`) e as
 * seções recolhíveis do caixa (recebimentos, pagamentos, lançamentos, cheques, cartões e faturamentos).
 */

export const ESPECIES = [
    ["dinheiro", "Dinheiro", "fa-money-bill-wave", "#157f3d"],
    ["pix", "Pix", "fa-qrcode", "#0f766e"],
    ["cartao", "Cartão", "fa-credit-card", "#3d5170"],
    ["cheque_recebido", "Cheques recebidos", "fa-money-check", "#6b4e16"],
    ["cheque_emitido", "Cheques emitidos", "fa-money-check-alt", "#9a3412"],
    ["credito_cliente", "Crédito de clientes", "fa-user-tag", "#5b21b6"],
    ["credito_fornecedor", "Crédito com fornecedores", "fa-truck", "#475569"],
];

export const SITUACOES = { A: ["Aberto", "success"], F: ["Fechado", "warning"], E: ["Encerrado", "secondary"] };

export function seloSituacao(situacao) {
    const [texto, cor] = SITUACOES[situacao] || [situacao || "—", "light border"];
    return `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
}

/** "02/11/2026 10:53" a partir de data (AAAA-MM-DD) e hora (HH:MM[:SS]). */
export function dataHora(data, hora) {
    const d = dataBr(data);
    return d ? `${d}${hora ? " " + String(hora).slice(0, 5) : ""}` : "";
}

/** Linha "transferido no encerramento" (caixa encerrado: o dinheiro dos saldos já vem descontado pela API). */
function htmlTransferidoEncerramento(transferido, antes) {
    if (!Number(transferido)) return "";
    return `<p class="ajuda mb-0 mt-2"><i class="fas fa-exchange-alt mr-1"></i>Transferido no encerramento: <b>${moeda(transferido)}</b> · dinheiro antes do encerramento ${moeda(antes)}</p>`;
}

/**
 * Quadro de saldos por espécie (indicadores da prévia/visualização). Sem permissão, um cadeado: o clique mostra o caminho.
 * `transferido`/`antes`: transferido_encerramento e dinheiro_antes_encerramento da API (caixa encerrado).
 */
export function htmlSaldos(saldos, total, { todos = false, kpis = false, transferido = 0, antes = 0 } = {}) {
    if (!saldos || saldos.bloqueado) {
        const msg = (saldos && saldos.mensagem) || "Os saldos do caixa exigem a permissão Visualizar Saldos (156.03).";
        const aviso = `${escapar(msg)}<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Financeiro &gt; Movimentação &gt; 156 - Movimento de caixa &gt; Marcar Visualizar Saldos (156.03)</small>`;
        return `<a href="#" class="pd-bloqueado d-block border rounded p-2" data-sem-permissao="${escapar(aviso)}"><i class="fas fa-lock mr-1"></i>Saldos: sem permissão</a>`;
    }
    const itens = ESPECIES.filter(([k]) => todos || Number(saldos[k]) !== 0 || ["dinheiro", "pix", "cartao"].includes(k));
    if (kpis) {
        // Página inteira (visualização e Movimento): cartões de indicadores, como no CRM
        const kpi = (icone, cor, rotulo, valor, destaque = false) => `<div class="kpi"><div class="kpi-topo"><span class="kpi-icone" aria-hidden="true" style="background:${cor}"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${rotulo}</span></div>
            <div class="kpi-valor${Number(valor) < 0 ? " text-danger" : ""}">${destaque ? `<b>${moeda(valor)}</b>` : moeda(valor)}</div></div>`;
        return `<div class="kpis">${kpi("fa-cash-register", "#3d5170", "Total do caixa", total, true)}${itens.map(([k, rotulo, icone, cor]) => kpi(icone, cor, rotulo, saldos[k])).join("")}</div>${htmlTransferidoEncerramento(transferido, antes)}`;
    }
    return `<div class="pd-indicadores">
        ${itens.map(([k, rotulo]) => `<div class="pd-indicador${Number(saldos[k]) < 0 ? " alerta" : ""}"><small>${rotulo}</small><strong>${moeda(saldos[k])}</strong></div>`).join("")}
        <div class="pd-indicador"><small>Total do caixa</small><strong>${moeda(total)}</strong></div>
    </div>${htmlTransferidoEncerramento(transferido, antes)}`;
}

const nomeValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function linhaTitulo(t, lado) {
    const ajuste = Number(t.juros) + Number(t.multa) - Number(t.desconto);
    const baixa = (t.detalhes || []).map((x) => `${escapar(x.tipo_nome)} ${moeda(x.valor)}${x.cod_baixa ? ` <span class="text-muted">· baixa ${escapar(x.cod_baixa)}</span>` : ""}`).join("<br>");
    const titulo = lado === "P"
        ? `<a href="${base()}/financial/payments/view/${encodeURIComponent(t.codigo)}" target="_blank" rel="noopener">Título ${escapar(t.codigo)}</a>`
        : `Título ${escapar(t.codigo)}`;
    return `<tr>
        <td><div class="grid-titulo">${escapar(nomeValido(t.pessoa_nome) || `${lado === "P" ? "Fornecedor" : "Cliente"} ${t.pessoa}`)}</div>
            <div class="grid-subtitulo">${titulo}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}${t.parcial === "S" ? ' · <span class="badge badge-light border">parcial</span>' : ""}</div></td>
        <td class="text-nowrap">${dataBr(t.vencimento)}</td>
        <td class="text-right grid-numero">${moeda(t.valor)}</td>
        <td class="text-right grid-numero">${ajuste ? moeda(ajuste) : "—"}</td>
        <td class="text-right grid-numero font-weight-bold">${moeda(t.valor_pago)}</td>
        <td class="small">${baixa || '<span class="text-muted">—</span>'}${t.plano_nome ? `<div class="text-muted">${escapar(t.plano_nome)}</div>` : ""}</td>
    </tr>`;
}

function secao(id, titulo, resumo, corpo, aberta = false) {
    return `<div class="card">
        <div class="card-header">
            <a data-toggle="collapse" href="#${id}" role="button" aria-expanded="${aberta}" aria-controls="${id}">
                <span>${titulo} <small class="d-none d-md-inline">· ${resumo}</small></span>
                <i class="fas fa-angle-down"></i>
            </a>
        </div>
        <div id="${id}" class="collapse${aberta ? " show" : ""}"><div class="card-body">${corpo}</div></div>
    </div>`;
}

const soma = (lista, campo) => lista.reduce((t, x) => t + (Number(x[campo]) || 0), 0);
const qtd = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** Seções recolhíveis do caixa a partir de GET /caixa_balcao/:id (ou /meu). `prefixo` evita ids repetidos. */
export function htmlSecoes(d, { prefixo = "secao", abrirRecebimentos = false } = {}) {
    const cabTitulos = (pessoa) => [[pessoa], ["Vencimento"], ["Valor", 1], ["Juros/desc.", 1], ["Pago", 1], ["Baixa"]];
    const rec = d.recebimentos || [];
    const pag = d.pagamentos || [];
    const lanc = d.lancamentos || [];
    const chr = d.cheques_recebidos || [];
    const che = d.cheques_emitidos || [];
    const fat = d.faturamentos || [];
    const cartoes = d.cartoes || { por_cartao: [], debito: 0, credito_loja: 0, credito_adm: 0 };

    const lancamentos = tabela([["Código"], ["Espécie"], ["Histórico"], ["Entrada", 1], ["Saída", 1]], lanc.map((l) => `<tr>
        <td class="grid-numero">${escapar(l.codigo)}</td>
        <td>${escapar(l.tipo_nome)}${l.transferencia ? ' <span class="badge badge-light border">transferência</span>' : ""}${(l.titulos || []).length ? `<div class="grid-subtitulo">${l.titulos.map((t) => `${t.tipo === "R" ? "receber" : "pagar"} ${escapar(t.codigo)}`).join(", ")}</div>` : ""}</td>
        <td class="small" style="white-space:pre-line">${escapar(nomeValido(l.historico))}</td>
        <td class="text-right grid-numero">${l.credito_debito === "C" ? moeda(l.valor) : ""}</td>
        <td class="text-right grid-numero">${l.credito_debito === "D" ? moeda(l.valor) : ""}</td></tr>`), "Nenhum lançamento neste caixa.");

    const cheques = [
        chr.length ? `<h6 class="font-weight-bold">Recebidos</h6>${tabela([["Número"], ["Emitente"], ["Banco / agência"], ["Vencimento"], ["Origem"], ["Valor", 1]], chr.map((c) => `<tr>
            <td class="grid-numero">${escapar(c.numero)}</td><td>${escapar(c.emitente)}</td><td>${escapar([c.banco, c.agencia].filter(Boolean).join(" / "))}</td>
            <td>${dataBr(c.vencimento)}</td><td>${escapar(c.origem === "manual" ? c.utilizado : c.utilizado)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`), "")}` : "",
        che.length ? `<h6 class="font-weight-bold mt-3">Emitidos</h6>${tabela([["Número"], ["Conta"], ["Banco / agência"], ["Vencimento"], ["Valor", 1]], che.map((c) => `<tr>
            <td class="grid-numero">${escapar(c.numero)}</td><td>${escapar(c.conta_nome)}</td><td>${escapar([c.banco, c.agencia].filter(Boolean).join(" / "))}</td>
            <td>${dataBr(c.vencimento)}</td><td class="text-right grid-numero">${moeda(c.valor)}</td></tr>`), "")}` : "",
    ].join("") || '<p class="text-muted mb-0">Nenhum cheque neste caixa.</p>';

    const cartao = (cartoes.por_cartao || []).length
        ? `<div class="pd-indicadores mb-3">
                <div class="pd-indicador"><small>Débito</small><strong>${moeda(cartoes.debito)}</strong></div>
                <div class="pd-indicador"><small>Crédito (loja)</small><strong>${moeda(cartoes.credito_loja)}</strong></div>
                <div class="pd-indicador"><small>Crédito (administradora)</small><strong>${moeda(cartoes.credito_adm)}</strong></div>
            </div>${tabela([["Conta"], ["Cartão"], ["Parcelas", 1], ["Total", 1]], cartoes.por_cartao.map((c) => `<tr><td>${escapar(c.conta)}</td><td>${escapar(c.cartao)}</td><td class="text-right grid-numero">${c.parcelas}</td><td class="text-right grid-numero">${moeda(c.total)}</td></tr>`), "")}`
        : '<p class="text-muted mb-0">Nenhuma venda no cartão neste caixa.</p>';

    const faturamentos = tabela([["Nota"], ["Emissão"], ["Cliente / fornecedor"], ["Forma de pagamento"], ["Vendedor"], ["Total", 1]], fat.map((f) => `<tr>
        <td><a href="${base()}/financial/billings/view/${encodeURIComponent(f.codigo)}" target="_blank" rel="noopener">NF ${escapar(f.numero)}</a><div class="grid-subtitulo">${f.entrada_saida === "E" ? "entrada" : "saída"}${f.serie ? ` · série ${escapar(f.serie)}` : ""}</div></td>
        <td class="text-nowrap">${dataBr(f.data_emissao)}</td><td>${escapar(nomeValido(f.pessoa_nome) || f.pessoa)}</td><td>${escapar(f.forma_pagamento)}</td>
        <td>${escapar(f.vendedor_nome)}</td><td class="text-right grid-numero">${moeda(f.total)}</td></tr>`), "Nenhuma nota fiscal ligada a este caixa.");

    return [
        secao(`${prefixo}_recebimentos`, "Recebimentos", `${qtd(rec.length, "título", "títulos")} · ${moeda(soma(rec, "valor_pago"))}`,
            tabela(cabTitulos("Cliente"), rec.map((t) => linhaTitulo(t, "R")), "Nenhum título recebido neste caixa."), abrirRecebimentos),
        secao(`${prefixo}_pagamentos`, "Pagamentos", `${qtd(pag.length, "título", "títulos")} · ${moeda(soma(pag, "valor_pago"))}`,
            tabela(cabTitulos("Fornecedor"), pag.map((t) => linhaTitulo(t, "P")), "Nenhum título pago neste caixa.")),
        secao(`${prefixo}_lancamentos`, "Lançamentos", `${qtd(lanc.length, "lançamento", "lançamentos")} · entradas, saídas, transferências e trocos`, lancamentos),
        secao(`${prefixo}_cheques`, "Cheques recebidos e emitidos", `${qtd(chr.length, "recebido", "recebidos")} · ${qtd(che.length, "emitido", "emitidos")}`, cheques),
        secao(`${prefixo}_cartoes`, "Cartões", `${moeda(soma(cartoes.por_cartao || [], "total"))} em vendas no cartão`, cartao),
        secao(`${prefixo}_faturamentos`, "Faturamentos", `${qtd(fat.length, "nota", "notas")} · ${moeda(soma(fat, "total"))}`, faturamentos),
    ].join("");
}
