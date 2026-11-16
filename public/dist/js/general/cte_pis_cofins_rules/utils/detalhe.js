import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros } from "./listagem.js";

/*
 * Prévia da regra de PIS/COFINS do CT-e na listagem (GET /regra_pis_cofins_cte/:id): alíquotas, condições do emitente e
 * do destinatário, UFs de fim, empresa e o uso nos conhecimentos, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function desenhar(d) {
    if (!registros.has(String(d.codigo))) registros.set(String(d.codigo), d);
    const tx = d.textos;
    return {
        titulo: escapar(d.descricao || "(sem descrição)"),
        subtitulo: `Regra ${d.codigo} · ${escapar(tx.aliquotas.texto)}`,
        corpo: [
            tx.semUf ? '<p class="small text-warning mb-2"><b>Sem UF de fim:</b> esta regra nunca é escolhida no conhecimento.</p>' : "",
            bloco("Alíquotas", [linha("PIS", `${num(d.aliquota_pis)}%`), linha("COFINS", `${num(d.aliquota_cofins)}%`)].join("")),
            bloco("Aplicação", [
                linha("Empresa", escapar(tx.empresa)), linha("Emitente", escapar(tx.emitente)), linha("Destinatário", escapar(tx.destinatario)),
                linha("UFs de fim", d.ufs_destino.length === 28 ? "Todas" : escapar(d.ufs_destino.join(", ") || "Nenhuma")),
            ].join("")),
            bloco("Uso", d.usos.length ? escapar(d.usos.join(" · ")) : '<span class="text-muted">Nenhum conhecimento usa esta regra.</span>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/cte_pis_cofins_rules/view/${d.codigo}`, rotuloAbrir: "Abrir regra",
            editar: linkPermitido(`${base()}/general/cte_pis_cofins_rules/edit/${d.codigo}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "regras_pis_cofins_cte",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/regra_pis_cofins_cte/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
