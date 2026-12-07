import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { registros, seloTipo, seloSituacao, seloAnaSin, avisosEstrutura, linkEditar } from "./listagem.js";

/*
 * Prévia da conta na listagem (GET /plano_contabil/:id/resumo): onde fica no plano, classificação, ligação com o plano
 * financeiro e o movimento dos lotes contábeis (só das empresas liberadas ao usuário).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const conta = (c) => `${escapar(c.cod_contabil)} ${escapar(c.nome)}`;

/** Caminho da conta no plano: as contas superiores, do grupo até a conta. */
function caminho(d) {
    const superiores = Array.isArray(d.caminho) ? d.caminho : [];
    if (!superiores.length) return "";
    return `<ol class="pc-caminho">${superiores.map((c) => `<li>${conta(c)}</li>`).join("")}<li class="font-weight-bold">${conta(d)}</li></ol>`;
}

function movimento(m) {
    if (!m || !m.lancamentos) return '<p class="small text-muted mb-0">Nenhum lançamento contábil nas empresas liberadas para você.</p>';
    const ultimos = (m.ultimos || []).map((u) => `
        <div class="pc-previa-mvto d-flex justify-content-between" style="gap:.5rem">
            <div class="text-truncate"><span class="pc-dc">${u.lado}</span>${escapar(u.historico || "Sem histórico")}<div class="grid-subtitulo">Lote ${escapar(u.lote)} · ${dataBr(u.data)}</div></div>
            <div class="text-nowrap">${moeda(u.valor)}</div>
        </div>`).join("");
    return [
        linha("Lançamentos", `${Number(m.lancamentos).toLocaleString("pt-BR")} (${m.debitos} a débito, ${m.creditos} a crédito)`),
        linha("Total a débito", moeda(m.total_debito)),
        linha("Total a crédito", moeda(m.total_credito)),
        linha("Último lançamento", dataBr(m.ultimo)),
        ultimos ? `<div class="mt-2">${ultimos}</div>` : "",
    ].join("");
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const avisos = avisosEstrutura(d);
    const financeiro = Array.isArray(d.plano_financeiro) ? d.plano_financeiro : [];
    return {
        titulo: escapar(d.nome),
        subtitulo: `<span class="grid-numero">${escapar(d.cod_contabil)}</span> · ${seloAnaSin(d)} ${d.ativa === "N" ? seloSituacao(d) : ""}`,
        corpo: [
            avisos.length ? `<div class="alert alert-warning py-2 small mb-2"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(avisos.join(" "))}</div>` : "",
            bloco("Conta", [
                linha("Tipo de conta", seloTipo(d)),
                linha("Código reduzido", `<span class="grid-numero">${escapar(d.reduzido)}</span>`),
                linha("Nível", escapar(d.nivel)),
                linha("Natureza", d.deb_cre ? escapar(d.deb_cre_nome) : "Não informada"),
                linha("Código relacional", d.cod_relacional ? escapar(d.cod_relacional) : ""),
                linha("Subcontas", Number(d.subcontas) ? Number(d.subcontas).toLocaleString("pt-BR") : ""),
                linha("Sai nos relatórios", escapar(d.relatorios_texto || "Nenhum")),
            ].join("")),
            bloco("Onde fica no plano", caminho(d)),
            bloco("Plano financeiro", financeiro.length
                ? financeiro.map((f) => `<div class="small"><i class="fas fa-link mr-1 text-muted"></i>${conta(f)}</div>`).join("")
                : '<p class="small text-muted mb-0">Nenhuma conta do plano financeiro ligada a esta.</p>'),
            bloco("Movimento contábil", movimento(d.movimento)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/accounting/accounting_plan/view/${d.codigo}`, rotuloAbrir: "Abrir conta",
            editar: linkEditar(d), menu: itensMenu(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "plano_contabil",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/plano_contabil/${encodeURIComponent(id)}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
