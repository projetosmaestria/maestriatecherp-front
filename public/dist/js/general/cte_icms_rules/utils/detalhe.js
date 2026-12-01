import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros } from "./listagem.js";

/*
 * Prévia da regra de ICMS do CT-e na listagem (GET /regra_icms_cte/:id): ICMS, UFs de início e de fim, destinatário,
 * empresa e o uso nos conhecimentos, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ufs = (lista) => (lista.length ? escapar(lista.join(", ")) : '<span class="text-warning">Nenhuma</span>');

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    return {
        titulo: escapar(d.descricao || "(sem descrição)"),
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.icms.rotulo)} · ${escapar(tx.icms.texto)}`,
        corpo: [
            tx.prestacao.semUf ? '<p class="small text-warning mb-2"><b>Sem UF de início ou de fim:</b> esta regra nunca é escolhida no conhecimento.</p>' : "",
            bloco("ICMS", [
                linha("CST", escapar(tx.icms.rotulo)), linha("Alíquota", `${num(d.aliquota)}%`), linha("Incidência (base)", `${num(d.incidencia)}%`),
                d.codigo_beneficio_fiscal ? linha("Benefício fiscal", escapar(d.codigo_beneficio_fiscal)) : "",
            ].join("")),
            bloco("Aplicação", [
                linha("Empresa", escapar(tx.empresa)), linha("UFs de início", ufs(d.ufs_origem)), linha("UFs de fim", ufs(d.ufs_destino)),
                linha("Destinatário contribuinte", escapar(tx.contribuinte)),
            ].join("")),
            bloco("Uso", d.usos.length ? escapar(d.usos.join(" · ")) : '<span class="text-muted">Nenhum conhecimento usa esta regra.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/cte_icms_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/cte_icms_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "regras_icms_cte",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_icms_cte/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
