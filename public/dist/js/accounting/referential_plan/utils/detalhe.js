import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, abrirNoFinanceiro } from "./acoes.js";
import { registros, seloTipo, seloNatureza } from "./listagem.js";

/*
 * Prévia da conta na listagem (GET /plano_contabil_receita/:id/resumo): onde fica no plano, classificação, as
 * orientações da Receita e as contas do plano financeiro ligadas. A tela é só de consulta: a prévia é o "abrir" da conta.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const conta = (c) => `<span class="grid-numero">${escapar(c.codigo)}</span> ${escapar(c.descricao)}`;

/** Caminho da conta no plano: as contas superiores, do grupo até a conta. */
function caminho(d) {
    const superiores = Array.isArray(d.caminho) ? d.caminho : [];
    if (!superiores.length) return "";
    return `<ol class="pc-caminho">${superiores.map((c) => `<li>${conta(c)}</li>`).join("")}<li class="font-weight-bold">${conta(d)}</li></ol>`;
}

function financeiro(d) {
    const lista = Array.isArray(d.plano_financeiro) ? d.plano_financeiro : [];
    if (!lista.length) {
        return d.tipo === "S"
            ? '<p class="small text-muted mb-0">Conta sintética (grupo): não pode ser ligada ao plano financeiro; use uma das contas analíticas abaixo dela.</p>'
            : '<p class="small text-muted mb-0">Nenhuma conta do plano financeiro ligada a esta. A ligação é feita no cadastro do plano financeiro, em Dados contábeis.</p>';
    }
    const mais = d.qtd_financeiro > lista.length ? `<p class="small text-muted mb-0 mt-1">E mais ${d.qtd_financeiro - lista.length} conta(s).</p>` : "";
    return lista.map((f) => `<div class="small"><i class="fas fa-link mr-1 text-muted"></i><a href="${base()}/financial/financial_plan/view/${encodeURIComponent(f.codigo)}">${escapar(f.cod_contabil)} ${escapar(f.nome)}</a>${f.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div>`).join("")
        + mais
        + `<button type="button" class="btn btn-link btn-sm px-0 mt-1 btn-financeiro-filtrado"><i class="fas fa-filter mr-1"></i>Ver estas contas no plano financeiro</button>`;
}

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    return {
        titulo: escapar(d.descricao),
        subtitulo: `<span class="grid-numero">${escapar(d.codigo)}</span> · ${seloTipo(d)}`,
        corpo: [
            bloco("Conta", [
                linha("Natureza", seloNatureza(d)),
                linha("Nível", escapar(d.nivel)),
                linha("Subcontas", Number(d.subcontas) ? Number(d.subcontas).toLocaleString("pt-BR") : ""),
                linha("Válida desde", dataBr(d.dt_ini)),
                linha("Válida até", dataBr(d.dt_fim)),
            ].join("")),
            bloco("Onde fica no plano", caminho(d)),
            bloco("Orientações da Receita", d.orientacoes ? `<p class="pc-orientacoes mb-0">${escapar(d.orientacoes)}</p>` : ""),
            bloco(`Plano financeiro ligado${d.qtd_financeiro ? ` (${d.qtd_financeiro})` : ""}`, financeiro(d)),
        ].join(""),
        rodape: `
            <a href="${base()}/financial/financial_plan" class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>Abrir o plano financeiro</a>
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(d)}</div>
            </div>`,
    };
}

export function criarPrevia() {
    const painel = criarPainelDetalhe({
        chave: "plano_contabil_receita",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/plano_contabil_receita/${encodeURIComponent(id)}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
    $(document).on("click", ".btn-financeiro-filtrado", () => {
        const r = registros.get(String(painel.atual()));
        if (r) abrirNoFinanceiro(r);
    });
    return painel;
}
