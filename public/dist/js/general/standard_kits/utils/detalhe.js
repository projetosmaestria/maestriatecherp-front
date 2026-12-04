import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base, qtd } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloAtivo, registros } from "./listagem.js";
import { rota } from "./tipo.js";

/*
 * Prévia do padronizado na listagem (GET /padronizado_cadastro/:id): itens com quantidade e valor, total, integrações
 * e uso em vendas, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const urlFoto = (f, largura = 0) => `${window.api_url}/padronizado_cadastro/foto/${f.codigo}?v=${f.seq}${largura ? `&largura=${largura}` : ""}`;

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const itens = d.itens.map((i) => linha(`${escapar(i.produto_nome)}`, `${qtd(i.quantidade)} ${escapar(i.unidade_sigla)} × ${moeda(i.valor_unitario)}${i.valor_desconto ? ` − ${moeda(i.valor_desconto)}` : ""} = <b>${moeda(i.valor_total)}</b>`)).join("");
    const usos = [d.uso.orcamentos && `${d.uso.orcamentos} orçamento(s)/pedido(s)`, d.uso.notas && `${d.uso.notas} nota(s)`].filter(Boolean).join(" e ");
    return {
        titulo: escapar(d.descricao),
        subtitulo: `${escapar(d.identificacao)} · ${moeda(d.valor_total)}`,
        corpo: [
            bloco("Padronizado", [
                linha("Situação", seloAtivo(d.ativo)), linha("Cadastro", dataBr(d.cadastro)), linha("Venda no Maestria ERP", d.permitir_venda_sax === "S" ? "Permitida" : "Não permitida"),
                linha("Marca", escapar(d.marca_nome || "")), linha("Grupo", escapar([d.grupo_nome, d.subgrupo_nome].filter(Boolean).join(" › "))),
                linha("Fotos", d.qtd_fotos ? String(d.qtd_fotos) : "Nenhuma"),
            ].join("")),
            bloco(`Itens (${d.itens.length})`, itens + linha("<b>Total</b>", `<b>${moeda(d.valor_total)}</b>`)),
            d.integracoes.length ? bloco("Integrações", d.integracoes.map((x) => linha(escapar(x.integracao), escapar(x.empresas.map((e) => e.nome).join(", ")))).join("")) : "",
            bloco("Uso em vendas", `<p class="mb-0 small">${usos ? `Lançado em ${usos}: não pode ser excluído (inative para tirar das vendas).` : "Ainda não foi usado em vendas."}</p>`),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/${rota()}/view/${d.codigo}`, rotuloAbrir: "Abrir padronizado",
            editar: linkPermitido(`${base()}/${rota()}/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "padronizados",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/padronizado_cadastro/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
