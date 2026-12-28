import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { linhaItensOcultos } from "../../../helpers/itens_ocultos.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloPrioridade, seloSituacao, textoComissao, validade } from "./listagem.js";

/*
 * Prévia da regra de comissão marketplace (GET /regra_comissao_marketplace/:id): comissão, validade, frete, cada
 * lista de aplicação com os itens e quantos pedidos já tiveram a comissão calculada com ela.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_ITENS = 8;

/** Texto de uma lista de aplicação: "Geral", "Condicional (...)" ou o nome da lista com os primeiros itens. */
export function textoAplicacao(dim, a, opcoes) {
    if (dim.chave === "produtos" && a.tipo === "C") {
        const c = a.condicional || {};
        const n = c.nomes || {};
        const rot = { grupo: "Grupo", subgrupo: "Subgrupo", marca: "Marca", classificacao_fiscal: "Class. fiscal", fornecedor: "Fornecedor" };
        const partes = Object.keys(rot).filter((k) => c[k]).map((k) => `${rot[k]}: ${c[k]} - ${n[k] || ""}`);
        return `<b>Condicional</b><br><span class="pd-itens">${partes.length ? partes.map(escapar).join("<br>") : "Todos os produtos"}</span>`;
    }
    if (a.tipo !== "E") return escapar(opcoes.aplicacoes[a.tipo] || a.tipo);
    const def = dim.listas[a.lista] || Object.values(dim.listas)[0];
    const item = (x) => `${def.grupo ? `${x.grupo}/` : ""}${x.codigo} - ${x.nome}${def.valor && x.valor ? ` (${def.valor.rotulo.toLowerCase()} ${num(x.valor)})` : ""}`;
    const nomes = a.itens.slice(0, MAX_ITENS).map((x) => escapar(item(x))).join("<br>");
    const resto = a.itens.length > MAX_ITENS ? `<br><small class="text-muted">e mais ${a.itens.length - MAX_ITENS}</small>` : "";
    return `<b>${escapar(def.rotulo)}</b><br><span class="pd-itens">${nomes}</span>${resto}${linhaItensOcultos(Number(a.ocultas) || 0, dim.chave)}`;
}

export function textoUso(r) {
    if (!r.uso || !r.uso.itens) return '<span class="text-muted">Nenhuma comissão de pedido foi calculada com esta regra.</span>';
    return `Calculou a comissão de <b>${r.uso.pedidos.toLocaleString("pt-BR")}</b> pedido(s). Não pode ser excluída: para deixar de valer, desmarque "Ativa" ou encerre a validade.`;
}

function desenhar(r, opcoes) {
    registros.set(String(r.id), { ...(registros.get(String(r.id)) || {}), ...r });
    const sn = (v) => (v ? "Sim" : "Não");
    return {
        titulo: `${seloPrioridade(r.prioridade)} ${escapar(r.descricao)}`,
        subtitulo: `Regra ${r.id} · ${escapar(r.tipo_regra_nome)} · ${seloSituacao(r)}`,
        corpo: [
            bloco("Regra", [
                linha("Comissão", escapar(textoComissao(r))), linha("Validade", escapar(validade(r))),
                linha("Prioridade no cálculo", `${escapar(r.prioridade)} - ${escapar(r.prioridade_nome)}`),
                r.tipo_regra === "FRETE" ? linha("Frete por conta", escapar(r.frete_por_conta_nome)) : linha("Coparticipação no desconto", `${num(r.coparticipacao_desconto)}%`),
                linha("Aplicação conjunta", sn(r.permitir_aplicacao_conjunta)), linha("Considera cancelamento", sn(r.considerar_cancelamento)),
                linha("Com base no frete", sn(r.considerar_base_frete)), linha("Cadastro", r.data_cadastro ? dataBr(r.data_cadastro) : ""),
            ].join("")),
            bloco("Aplicação", opcoes.dimensoes.map((dim) => linha(escapar(dim.rotulo), textoAplicacao(dim, r.aplicacao[dim.chave], opcoes))).join("")),
            bloco("Uso", `<div class="small">${textoUso(r)}</div>`),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/marketplace_commission_rules/view/${r.id}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/marketplace_commission_rules/edit/${r.id}`, "alterar"), menu: menuAcoes(r),
        }),
    };
}

/** opcoes() devolve o GET /regra_comissao_marketplace/opcoes. */
export function criarPrevia(opcoes) {
    return criarPainelDetalhe({
        chave: "regra_comissao_marketplace",
        carregar: async (id) => {
            const r = await consultarApi(`/regra_comissao_marketplace/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (r) => desenhar(r, opcoes()),
    });
}
