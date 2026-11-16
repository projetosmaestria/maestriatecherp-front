import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, percentual, referencia, periodo, podeAlterar } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do reajuste na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /reajuste_aluguel/:id/resumo: índice e variação, períodos, totais da lista (atual e reajustado), parcelas da
 * prévia, faturamento mínimo e as locações de maior valor.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/reajuste_aluguel/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const aumento = (de, para) => (Number(de) > 0 ? ` (+${percentual(((Number(para) - Number(de)) / Number(de)) * 100)})` : "");

function aviso(r) {
    if (r.situacao === "F") return `<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Aplicado em ${dataBr(r.data_faturamento)}: para alterar ou excluir, estorne antes.</div>`;
    if (r.situacao === "P") return `<div class="small text-info mt-2"><i class="fas fa-info-circle mr-1"></i>Prévia de ${dataBr(r.data_faturamento)}: os contratos ainda não mudaram.</div>`;
    if (!r.imoveis) return '<div class="small text-warning mt-2"><i class="fas fa-exclamation-triangle mr-1"></i>A lista está vazia: edite o reajuste e calcule a lista.</div>';
    return '<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Em aberto: gere a prévia para conferir as parcelas antes de aplicar.</div>';
}

function maiores(r) {
    if (!r.maiores || !r.maiores.length) return '<p class="text-muted mb-0">Nenhuma locação na lista.</p>';
    return r.maiores.map((m) => `
        <div class="pd-linha">
            <span><a href="${base()}/realty/leases/view/${encodeURIComponent(m.locacao)}" class="grid-numero">${escapar(m.locacao)}</a> ${escapar(m.locatario_nome || "")}${m.imoveis > 1 ? ` <small class="text-muted">(${m.imoveis} imóveis)</small>` : ""}</span>
            <span class="text-right grid-numero">${moeda(m.total_reajustado)}</span>
        </div>`).join("");
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `${escapar(referencia(r))} · ${escapar(r.indice_nome || `Índice ${r.indice}`)}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""} <span class="badge badge-light border">Nº ${escapar(r.numero || r.codigo)}</span>`;
    const p = r.parcelas_previa || {};
    const f = r.faturamento_minimo || {};
    const corpo = `
        <section class="pd-secao">
            <h3>Valores por mês</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Total atual</small><strong>${moeda(r.total_anterior)}</strong><small>${escapar(r.locacoes)} ${r.locacoes === 1 ? "locação" : "locações"}, ${escapar(r.imoveis)} ${r.imoveis === 1 ? "imóvel" : "imóveis"}</small></div>
                <div class="pd-indicador"><small>Total reajustado</small><strong>${moeda(r.total_reajustado)}</strong><small>variação de ${percentual(r.valor_indice)}</small></div>
            </div>
            ${aviso(r)}
        </section>
        <section class="pd-secao">
            <h3>Reajuste</h3>
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Índice", `${escapar(r.indice_nome || r.indice)} · <span class="grid-numero">${percentual(r.valor_indice)}</span>`)}
            ${linha("Variação de", periodo(r.data_variacao_inicial, r.data_variacao_final))}
            ${linha("Aplicado nas parcelas de", periodo(r.data_reajuste_inicial, r.data_reajuste_final))}
            ${linha("Só locações escolhidas", r.com_filtro === "S" ? "Sim" : "")}
            ${linha("Observação", escapar(r.observacao))}
        </section>
        ${p.quantidade ? `<section class="pd-secao">
            <h3>Prévia das parcelas</h3>
            ${linha("Parcelas calculadas", escapar(p.quantidade))}
            ${linha("Total das parcelas", `${moeda(p.total_anterior)} → <b>${moeda(p.total_reajustado)}</b>`)}
        </section>` : ""}
        ${f.quantidade ? `<section class="pd-secao">
            <h3>Faturamento mínimo</h3>
            ${linha("Locações com mínimo", escapar(f.quantidade))}
            ${linha("Soma dos mínimos", `${moeda(f.total_anterior)} → <b>${moeda(f.total_reajustado)}</b>${aumento(f.total_anterior, f.total_reajustado)}`)}
        </section>` : ""}
        <section class="pd-secao"><h3>Maiores valores da lista</h3>${maiores(r)}</section>
        <section class="pd-secao">
            <h3>Datas</h3>
            ${linha("Prévia / definitivo em", dataBr(r.data_faturamento) || "—")}
            ${linha("Cadastro", dataBr(r.data_cadastro) || "—")}
            ${linha("Última alteração", dataBr(r.data_alteracao) || "—")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/rent_adjustments/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir reajuste",
        editar: podeAlterar(r) ? linkPermitido(`${base()}/realty/rent_adjustments/edit/${encodeURIComponent(r.codigo)}`, "alterar") : null,
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
