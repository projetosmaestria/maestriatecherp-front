import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { base, dataBr, escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { motivoFechado, seloSituacao } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia lateral da ordem de chamada de capital do Shopping, com GET /shp_chamada_capital/:id/resumo: cobrança, números da
 * prévia, pendências e títulos (cadeado sem a 102.01).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/shp_chamada_capital/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const bloqueado = (texto, aviso) => `<div class="pd-bloqueado text-muted" role="button" data-sem-permissao="${escapar(aviso)}"><i class="fas fa-lock mr-1"></i>${texto}: sem permissão</div>`;
const avisos = (lista, cor) => lista.slice(0, 5).map((t) => `<div class="small text-${cor} mb-1"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(t)}</div>`).join("")
    + (lista.length > 5 ? `<div class="small text-muted">E mais ${lista.length - 5}. Abra a ordem para ver tudo.</div>` : "");

function blocoPrevia(r) {
    if (r.gerada !== "S") return '<p class="text-muted mb-0">A prévia ainda não foi gerada. Use Mais ações &gt; Gerar prévia.</p>';
    return `${r.desatualizada === "S" ? '<div class="alert alert-warning py-2 mb-2">Desatualizada: boxes, proprietários ou clientes mudaram. Gere de novo.</div>' : ""}
        ${linha("Proprietários", String(r.totais.proprietarios))}${linha("Boxes", String(r.totais.boxes))}
        ${linha("Total calculado", `<b>${moeda(r.totais.calculado)}</b>`)}${r.situacao === "F" ? "" : linha("Títulos a gerar", String(r.totais.titulos))}
        ${avisos(r.pendencias, "danger")}${avisos(r.avisos, "muted")}`;
}

function blocoTitulos(r) {
    if (r.situacao !== "F") return "";
    const t = r.titulos;
    return `<section class="pd-secao"><h3>Títulos</h3>${t ? `${linha("Gerados", `${t.quantidade} · ${moeda(t.valor)}`)}${linha("Em aberto", String(t.em_aberto))}${linha("Recebido", moeda(t.recebido))}` : bloqueado("Títulos", avisoPermissao("titulos"))}</section>`;
}

export function desenharResumo(r) {
    lembrar(r);
    return {
        titulo: escapar(r.descricao || `Ordem ${r.numero}`),
        subtitulo: `${seloSituacao(r)} <span class="badge badge-light border">Ordem ${escapar(r.numero)}</span>`,
        corpo: `
            <section class="pd-secao">
                <h3>Cobrança</h3>
                ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
                ${linha("Valor da ordem", moeda(r.valor))}
                ${linha("Faturamento", dataBr(r.data_fatur))}
                ${linha("Vencimento", dataBr(r.vencimento))}
                ${linha("Tipo de recebimento", escapar(r.tipo_recebimento_nome))}
                ${linha("Plano financeiro", escapar(r.plano_nome))}
                ${linha("Centro de custo", escapar(r.centro_custo_nome))}
                ${linha("Observação", escapar(r.observacao))}
            </section>
            <section class="pd-secao"><h3>${r.situacao === "F" ? "Cobrança por proprietário" : "Prévia"}</h3>${blocoPrevia(r)}</section>
            ${blocoTitulos(r)}`,
        rodape: rodapePrevia({
            abrir: `${base()}/realty/shopping_capital_calls/view/${encodeURIComponent(r.codigo)}`,
            rotuloAbrir: "Abrir ordem",
            editar: motivoFechado(r) ? "" : linkPermitido(`${base()}/realty/shopping_capital_calls/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
            menu: itensMenu(r),
        }),
    };
}
