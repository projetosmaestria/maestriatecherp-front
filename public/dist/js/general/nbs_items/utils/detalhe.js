import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloNivel } from "./listagem.js";

/*
 * Prévia do item da NBS na listagem (GET /item_servico_nbs/:id): descrição inteira, os níveis acima do código, quantos
 * códigos estão abaixo e onde o item é usado, sem sair da grid.
 */

const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    if (!registros.has(String(d.id))) registros.set(String(d.id), d);
    const caminho = d.caminho.map((x) => `<div><b>${escapar(x.codigo)}</b> ${escapar(x.descricao)}</div>`).join("");
    return {
        titulo: `${escapar(d.codigo_servico_nbs)} ${seloNivel(d.nivel)}`,
        subtitulo: `Código ${d.id}`,
        corpo: [
            bloco("Descrição", `<p class="small mb-0" style="white-space: pre-line">${escapar(d.descricao)}</p>`),
            bloco("Na tabela da NBS", `${caminho || '<span class="text-muted">Nenhum título acima deste código.</span>'}${d.abaixo ? `<div class="small text-muted mt-1">${d.abaixo.toLocaleString("pt-BR")} código(s) abaixo deste.</div>` : ""}`),
            bloco("Uso", d.usos.length ? escapar(d.usos.join(" · ")) : '<span class="text-muted">Nenhuma nota, orçamento, ordem, contrato ou regra usa este item.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/nbs_items/view/${d.id}`, rotuloAbrir: "Abrir item",
            editar: linkPermitido(`${base()}/general/nbs_items/edit/${d.id}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "itens_servico_nbs",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/item_servico_nbs/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
