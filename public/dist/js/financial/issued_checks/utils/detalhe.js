import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, registros } from "./listagem.js";

/*
 * Prévia do cheque na listagem (GET /cheque_emitido/:id): valor, conta, favorecido, datas, lançamento de conta e o
 * que a situação permite, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const ORIGENS = { P: "Baixa de contas a pagar", R: "Troco na baixa de recebimento", "": "Cadastrado pelo Novo" };

/** Blocos do cheque (prévia e tela do cheque). */
export function blocosCheque(d) {
    const mv = d.lancamento;
    return [
        bloco("Cheque", [
            linha("Situação", seloSituacao(d)),
            linha("Valor", d.valor ? `<b>${moeda(d.valor)}</b>` : "—"),
            linha("Emissão", dataBr(d.emissao)),
            linha("Vencimento", dataBr(d.vencimento)),
            linha("Baixa", dataBr(d.baixa)),
            linha("Talão", dataBr(d.data_talao)),
            d.em_branco ? "" : linha("Origem", ORIGENS[d.origem] || ""),
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        bloco("Conta", [
            linha("Conta", escapar(`${d.conta} - ${d.conta_nome || ""}`)),
            linha("Banco / agência / conta", escapar([d.banco, d.agencia, d.conta_corrente].filter(Boolean).join(" / "))),
            mv ? linha("Lançamento", `${escapar(mv.id)} · ${mv.tipo === "C" ? "crédito" : "débito"} de ${moeda(mv.valor)} em ${dataBr(mv.data)}${mv.conciliado === "S" ? " · conciliado" : ""}`) : "",
            mv && mv.plano ? linha("Plano financeiro", escapar(`${mv.plano} - ${mv.plano_nome || ""}`)) : "",
            mv && mv.centro ? linha("Centro de custo", escapar(`${mv.centro} - ${mv.centro_nome || ""}`)) : "",
        ].join("")),
        d.favorecido ? bloco(d.tipo_favorecido === "C" ? "Cliente" : "Fornecedor", linha("Nome", d.tipo_favorecido === "C"
            ? escapar(`${d.cliente} - ${d.favorecido}`)
            : `<a href="${base()}/general/providers/view/${escapar(d.fornecedor)}">${escapar(d.fornecedor)} - ${escapar(d.favorecido)}</a>`)) : "",
        d.situacao === "D" ? bloco("Desconto", linha("Conta de destino", escapar(`${d.conta_desconto} - ${d.conta_desconto_nome || ""}`)) + linha("Data", dataBr(d.desconto))) : "",
        d.alinea ? bloco("Devolução", linha("Última alínea", escapar(d.alinea_texto)) + linha("Última devolução", dataBr(d.devolucao))
            + (d.mvto_pagar ? linha("Pagamento substituto", `<a href="${base()}/financial/payments/view/${escapar(d.mvto_pagar)}">Conta a pagar ${escapar(d.mvto_pagar)}</a>`) : "")) : "",
        d.mvto_compartilhado ? `<div class="alert alert-warning py-1 px-2 small">O lançamento de conta deste cheque é o mesmo de outro(s) ${d.mvto_compartilhado} cheque(s) (cadastro antigo com número repetido).</div>` : "",
    ].join("");
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: `Cheque nº ${escapar(d.numero)}`,
        subtitulo: `${escapar(d.conta_nome || "")}${d.valor ? ` · ${moeda(d.valor)}` : ""}`,
        corpo: blocosCheque(d),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/issued_checks/view/${d.codigo}`,
            rotuloAbrir: "Abrir cheque",
            editar: d.acoes.alterar.pode ? linkPermitido(`${base()}/financial/issued_checks/edit/${d.codigo}`, "alterar") : null,
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cheques_emitidos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/cheque_emitido/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
