import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, registros } from "./listagem.js";

/*
 * Prévia do depósito de cheques na listagem (GET /deposito_cheque/:id): situação, conta, plano, histórico e os
 * cheques com o lançamento de cada um, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

/** Link do cheque (tela de cheques recebidos), respeitando a permissão 103.01. */
export function linkCheque(c) {
    const aviso = avisoPermissao("cheque");
    const atributos = aviso ? `href="#" data-sem-permissao="${escapar(aviso)}"` : `href="${base()}/financial/received_checks/view/${c.codigo}"`;
    return `<a ${atributos}>nº ${escapar(c.numero)}</a>`;
}

/** Blocos do depósito (prévia e tela do depósito). */
export function blocosDeposito(d, { comCheques = true, resumido = false } = {}) {
    const r = d.resumo || {};
    const lancamentos = bloco("Lançamentos", [
        resumido ? linha("Situação", seloSituacao(d)) : "",
        linha("Cheques", String(r.quantidade ?? d.cheques)),
        d.situacao === "D" ? linha("Créditos na conta", `${r.lancados || 0} de ${r.quantidade || 0}`) : linha("Créditos na conta", "lançados ao efetuar"),
        r.conciliados ? linha("Conciliados", `${r.conciliados} (o estorno exige desfazer a conciliação)`) : "",
        resumido ? linha("Cadastro", dataBr(d.data_cadastro)) : "",
    ].join(""));
    // Na tela do depósito os dados já estão nos campos: só a situação e os lançamentos
    if (resumido) return lancamentos;
    return [
        bloco("Depósito", [
            linha("Situação", seloSituacao(d)),
            linha("Valor", `<b>${moeda(d.valor_total)}</b>`),
            linha("Data do depósito", dataBr(d.data_deposito)),
            linha("Cadastro", dataBr(d.data_cadastro)),
            linha("Empresa", escapar(d.empresa)),
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        bloco("Conta e plano", [
            linha("Conta", escapar(`${d.conta} - ${d.conta_nome}`)),
            linha("Plano financeiro", escapar(d.plano_texto) || "—"),
            linha("Centro de custo", escapar(d.centro_texto)),
        ].join("")),
        lancamentos,
        comCheques && d.cheques_lista && d.cheques_lista.length ? bloco("Cheques", d.cheques_lista.map((c) => linha(
            `${linkCheque(c)} · ${dataBr(c.vencimento)}`,
            `${moeda(c.valor)}<div class="grid-subtitulo">${escapar(c.cliente_nome || c.emitente)}${c.lancamento && c.lancamento.conciliado ? " · conciliado" : ""}</div>`,
        )).join("")) : "",
    ].join("");
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: `Depósito ${escapar(d.codigo)}`,
        subtitulo: `${escapar(d.conta_nome)} · ${moeda(d.valor_total)}`,
        corpo: blocosDeposito(d),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/check_deposits/view/${d.codigo}`,
            rotuloAbrir: "Abrir depósito",
            editar: d.acoes.alterar.pode ? linkPermitido(`${base()}/financial/check_deposits/edit/${d.codigo}`, "alterar") : null,
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "depositos_cheques",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/deposito_cheque/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
