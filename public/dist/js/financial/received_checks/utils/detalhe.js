import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, registros } from "./listagem.js";

/*
 * Prévia do cheque recebido na listagem (GET /cheque_recebido/:id): valor, dados bancários, cliente, origem (caixa ou
 * conta), destino (depósito, desconto ou pagamento), devolução e títulos substitutos, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const ORIGENS = { R: "Baixa de recebimento", D: "Troca num desconto de cheques", "": "Cadastrado pelo Novo" };

function titulo(t, tipo, rota) {
    if (!t) return "";
    if (t.excluido) return `${tipo} ${escapar(t.codigo)} (excluído)`;
    return `<a href="${base()}/financial/${rota}/view/${escapar(t.codigo)}">${tipo} ${escapar(t.codigo)}</a> · ${moeda(t.valor)}${t.pessoa ? ` · ${escapar(t.pessoa)}` : ""}${t.baixado ? ' <span class="badge badge-success">baixado</span>' : ' <span class="badge badge-light border">em aberto</span>'}`;
}

/** Blocos do cheque (prévia e tela do cheque). */
export function blocosCheque(d) {
    const mv = d.lancamento;
    return [
        bloco("Cheque", [
            linha("Situação", seloSituacao(d)),
            linha("Valor", `<b>${moeda(d.valor)}</b>`),
            d.juros ? linha("Juros", moeda(d.juros)) : "",
            linha("Cadastro", dataBr(d.cadastro)),
            linha("Vencimento", dataBr(d.vencimento)),
            linha("Baixa", dataBr(d.baixa)),
            linha("Banco / agência / conta", escapar([d.banco, d.agencia, d.conta].filter(Boolean).join(" / "))),
            linha("Emitente", escapar(d.emitente)),
            d.empresa ? linha("Empresa", escapar(d.empresa)) : "",
            linha("Histórico", escapar(d.historico) || "—"),
        ].join("")),
        bloco("Cliente", d.cliente
            ? linha("Nome", `<a href="${base()}/general/clients/view/${escapar(d.cliente)}">${escapar(d.cliente)} - ${escapar(d.cliente_nome)}</a>`) + linha("CNPJ/CPF", escapar(d.cliente_documento))
            : linha("Nome", escapar(d.cliente_nome || "—"))),
        bloco("Origem", [
            linha("Origem", ORIGENS[d.origem] || ""),
            linha(d.caixa ? "Caixa" : "Conta de origem", escapar(d.conta_origem_nome)),
            d.caixa ? linha("Operador", `${escapar(d.caixa.operador_nome || d.caixa.operador)}${d.caixa.situacao === "A" ? " · caixa aberto" : " · caixa fechado"}`) : "",
            d.cod_troca ? linha("Troca", `trocado por dinheiro no caixa (lançamento ${escapar(d.cod_troca)})`) : "",
        ].join("")),
        bloco("Destino", [
            d.destino ? linha("Destino", escapar(d.destino)) : "",
            d.deposito ? linha("Depósito", `nº ${escapar(d.deposito.codigo)}${d.deposito.data ? ` de ${dataBr(d.deposito.data)}` : ""}${d.deposito.situacao === "A" ? " · a efetuar" : ""}`) : "",
            d.desconto ? linha("Desconto", `nº ${escapar(d.desconto.codigo)}${d.desconto.data ? ` de ${dataBr(d.desconto.data)}` : ""}${d.desconto.juros ? ` · juros ${moeda(d.desconto.juros)}` : ""}`) : "",
            mv ? linha("Lançamento", `${escapar(mv.id)} · ${mv.tipo === "C" ? "crédito" : "débito"} de ${moeda(mv.valor)} em ${dataBr(mv.data)}${mv.conciliado === "S" ? " · conciliado" : ""}`) : "",
            mv && mv.plano ? linha("Plano financeiro", escapar(`${mv.plano} - ${mv.plano_nome || ""}`)) : "",
        ].join("")),
        d.alinea || d.recebimento_substituto || d.pagamento_substituto ? bloco("Devolução", [
            linha("Última alínea", escapar(d.alinea_texto)),
            linha("Última devolução", dataBr(d.devolucao)),
            linha("Recebimento substituto", titulo(d.recebimento_substituto, "Conta a receber", "receipts")),
            linha("Pagamento substituto", titulo(d.pagamento_substituto, "Conta a pagar", "payments")),
        ].join("")) : "",
    ].join("");
}

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    return {
        titulo: `Cheque nº ${escapar(d.numero)}`,
        subtitulo: `${escapar(d.cliente_nome || d.emitente || "")} · ${moeda(d.valor)}`,
        corpo: blocosCheque(d),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/received_checks/view/${d.codigo}`,
            rotuloAbrir: "Abrir cheque",
            editar: d.acoes.alterar.pode ? linkPermitido(`${base()}/financial/received_checks/edit/${d.codigo}`, "alterar") : null,
            menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cheques_recebidos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/cheque_recebido/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
