import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, registros } from "./listagem.js";

/*
 * Prévia do desconto de cheques na listagem (GET /desconto_cheque/:id): situação, fornecedor, conta, valores (cheques,
 * juros, IOF, tarifas, entrada, dinheiro, prazo médio e taxa) e os cheques com dias, juros e o lançamento de cada um.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

/** Link do cheque (tela de cheques recebidos), respeitando a permissão 103.01. */
export function linkCheque(c, texto = null) {
    const aviso = avisoPermissao("cheque");
    const atributos = aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/financial/received_checks/view/${c.codigo}"`;
    return `<a ${atributos}>${texto || `nº ${escapar(c.numero)}`}</a>`;
}

/** Valores do desconto (prévia e tela do desconto). */
export function blocoValores(d) {
    const t = d.totais || {};
    return bloco("Valores", [
        linha("Total dos cheques", `<b>${moeda(t.cheques)}</b>`),
        linha("Juros", `${moeda(t.juros)} <span class="grid-subtitulo">(${num(t.percentual_juros, 4)}%)</span>`),
        t.iof ? linha("IOF", moeda(t.iof)) : "",
        t.tarifas ? linha("Outras tarifas", moeda(t.tarifas)) : "",
        linha("Líquido", moeda(t.liquido)),
        t.entrada ? linha("Cheques de entrada", moeda(t.entrada)) : "",
        linha("Valor em dinheiro", `<b>${moeda(t.dinheiro)}</b>`),
        t.prazo_medio ? linha("Prazo médio", `${num(t.prazo_medio)} dias · taxa ${num(t.taxa_mensal, 4)}% ao mês`) : "",
    ].join(""));
}

/** Lançamentos do desconto: créditos, pagamentos dos encargos e conciliação. */
export function blocoLancamentos(d) {
    const r = d.resumo || {};
    if (d.situacao !== "D") return bloco("Lançamentos", linha("Na conta", "lançados ao efetuar"));
    return bloco("Lançamentos", [
        linha("Efetivação", dataBr(d.data_efetivacao)),
        d.movimento ? linha("Crédito único", `nº ${escapar(d.movimento.id)} · ${moeda(d.movimento.valor)}${d.movimento.conciliado ? ' <span class="badge badge-success">conciliado</span>' : ""}`)
            : linha("Créditos por cheque", `${r.lancados || 0} de ${r.quantidade || 0}`),
        ...(d.pagamentos || []).map((p) => linha(`Pagamento ${escapar(p.tipo.toLowerCase())}`, p.existe
            ? `<a href="${base()}/financial/payments/view/${p.codigo}" target="_blank" rel="noopener">nº ${escapar(p.codigo)}</a> · ${moeda(p.valor)}${p.conciliado ? ' <span class="badge badge-success">conciliado</span>' : ""}`
            : `nº ${escapar(p.codigo)} (não existe mais)`)),
        r.conciliados ? linha("Conciliados", `${r.conciliados} (o estorno exige desfazer a conciliação)`) : "",
        r.cancelados ? linha("Cheques devolvidos", `${r.cancelados} com o desconto cancelado`) : "",
    ].join(""));
}

/** Blocos do desconto (prévia e tela do desconto). */
export function blocosDesconto(d, { comCheques = true } = {}) {
    return [
        bloco("Desconto", [
            linha("Situação", seloSituacao({ ...d, cancelados: (d.resumo || {}).cancelados })),
            linha("Data do desconto", dataBr(d.data_desconto)),
            linha("Cadastro", dataBr(d.data_cadastro)),
            linha("Empresa", escapar(d.empresa)),
            linha("Fornecedor", escapar(d.fornecedor_nome) || "—"),
            linha("Conta", escapar(`${d.conta} - ${d.conta_nome}`)),
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        blocoValores(d),
        blocoLancamentos(d),
        comCheques && d.cheques_lista && d.cheques_lista.length ? bloco("Cheques", d.cheques_lista.map((c) => linha(
            `${linkCheque(c)} · ${dataBr(c.vencimento)} · ${c.dias} dia(s)`,
            `${moeda(c.valor)}<div class="grid-subtitulo">juros ${moeda(c.valor_juros)} · ${escapar(c.cliente_nome || c.emitente)}${c.cancelado ? ` · <span class="text-danger">desconto cancelado em ${dataBr(c.data_cancel)}</span>` : ""}${c.lancamento && c.lancamento.conciliado ? " · conciliado" : ""}</div>`,
        )).join("")) : "",
        comCheques && d.entradas && d.entradas.length ? bloco("Cheques de entrada", d.entradas.map((e) => linha(
            `${e.cheque ? linkCheque({ codigo: e.cheque, numero: e.numero }) : `nº ${escapar(e.numero)}`} · ${dataBr(e.vencimento)}`,
            `${moeda(e.valor)}<div class="grid-subtitulo">${escapar(e.emitente)}${e.cheque_situacao_texto ? ` · ${escapar(e.cheque_situacao_texto)}` : ""}</div>`,
        )).join("")) : "",
    ].join("");
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: `Desconto ${escapar(d.codigo)}`,
        subtitulo: `${escapar(d.fornecedor_nome || d.conta_nome)} · ${moeda(d.totais.cheques)}`,
        corpo: blocosDesconto(d),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/check_discounts/view/${d.codigo}`,
            rotuloAbrir: "Abrir desconto",
            editar: d.acoes.alterar.pode ? linkPermitido(`${base()}/financial/check_discounts/edit/${d.codigo}`, "alterar") : null,
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "descontos_cheques",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/desconto_cheque/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
