import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros } from "./listagem.js";

/*
 * Prévia do item da lista de serviços na listagem (GET /item_lista_servico/:id): descrição inteira, código no
 * município, códigos de tributação do município e onde o item é usado, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tributacoes = d.tributacoes.map((x) => `<div><b>${escapar(x.codigo)}</b>${x.descricao ? ` - ${escapar(x.descricao)}` : ""}${x.usos.length ? `<br><small class="text-muted">${escapar(x.usos.join(", "))}</small>` : ""}</div>`).join("");
    return {
        titulo: `Item ${escapar(d.codigo_servico)}`,
        subtitulo: `Código ${d.codigo}${d.codigo_servico_municipio ? ` · no município: ${escapar(d.codigo_servico_municipio)}` : ""}`,
        corpo: [
            bloco("Descrição", `<p class="small mb-0" style="white-space: pre-line">${escapar(d.descricao)}</p>`),
            d.indisponiveis.includes("tributacoes") ? "" : bloco("Tributação do município", tributacoes || '<span class="text-muted">Nenhum código de tributação.</span>'),
            bloco("Uso", d.usos.length ? escapar(d.usos.join(" · ")) : '<span class="text-muted">Nenhum documento, regra ou cadastro usa este item.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/service_list_items/view/${d.codigo}`, rotuloAbrir: "Abrir item",
            editar: linkPermitido(`${base()}/general/service_list_items/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "itens_lista_servico",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/item_lista_servico/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
