import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao, linkPermitido } from "../../../helpers/permissao.js";
import { base, dataBr, escapar, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { motivoFechado, seloSituacao, TIPOS } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia lateral da ordem de faturamento do Shopping, com GET /shp_ordem_fatur/:id/resumo: cobrança, números da prévia,
 * pendências, notas (cadeado sem a 033.01) e títulos (cadeado sem a 102.01).
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/shp_ordem_fatur/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const bloqueado = (texto, aviso) => `<div class="pd-bloqueado text-muted" role="button" data-sem-permissao="${escapar(aviso)}"><i class="fas fa-lock mr-1"></i>${texto}: sem permissão</div>`;
const avisos = (lista, cor) => lista.slice(0, 5).map((t) => `<div class="small text-${cor} mb-1"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(t)}</div>`).join("")
    + (lista.length > 5 ? `<div class="small text-muted">E mais ${lista.length - 5}. Abra a ordem para ver tudo.</div>` : "");

function blocoPrevia(r) {
    if (r.gerada !== "S") return '<p class="text-muted mb-0">A prévia ainda não foi gerada. Use Mais ações &gt; Gerar prévia.</p>';
    const parte = (rotulo, b) => (b.boxes ? linha(rotulo, `${b.boxes} ${b.boxes === 1 ? "cobrança" : "cobranças"} · ${moeda(b.total)}`) : "");
    return `${r.desatualizada === "S" ? '<div class="alert alert-warning py-2 mb-2">Desatualizada: locações, extras ou boxes mudaram. Gere de novo.</div>' : ""}
        ${parte("Locatários", r.locatarios)}${parte("Proprietários", r.proprietarios)}
        ${linha("Calculado", moeda(r.totais.calculado))}${linha("Extras", `${moeda(r.totais.extra)}${r.extras.quantidade ? ` (${r.extras.quantidade})` : ""}`)}
        ${linha("Total", `<b>${moeda(r.totais.total)}</b>`)}${linha("Notas", String(r.totais.notas))}
        ${avisos(r.pendencias, "danger")}${avisos(r.avisos, "muted")}`;
}

function blocoFaturado(r) {
    if (r.situacao !== "F") return "";
    const n = r.notas;
    const t = r.titulos;
    const notas = n ? linha("Notas", `${n.quantidade}${n.quantidade ? ` (${n.primeira === n.ultima ? n.primeira : `${n.primeira} a ${n.ultima}`}) · ${moeda(n.valor)}` : ""}`) : bloqueado("Notas", avisoPermissao("notas"));
    const titulos = t ? `${linha("Títulos", `${t.quantidade} · ${moeda(t.valor)}`)}${linha("Em aberto", String(t.em_aberto))}${linha("Recebido", moeda(t.recebido))}` : bloqueado("Títulos", avisoPermissao("titulos"));
    return `<section class="pd-secao"><h3>Notas e títulos</h3>${notas}${titulos}</section>`;
}

export function desenharResumo(r) {
    lembrar(r);
    return {
        titulo: escapar(r.descricao || `Ordem ${r.numero}`),
        subtitulo: `${seloSituacao(r)} <span class="badge badge-light border">Ordem ${escapar(r.numero)}</span>`,
        corpo: `
            <section class="pd-secao">
                <h3>Cobrança</h3>
                ${linha("Tipo", escapar(TIPOS[r.servico] || r.servico))}
                ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
                ${linha("Valor da ordem", moeda(r.valor))}
                ${linha("Faturamento", dataBr(r.data_fatur))}
                ${linha("Vencimento", dataBr(r.vencimento))}
                ${linha("Transação", escapar(r.transacao_nome))}
                ${linha("Série", escapar(r.serie_nome))}
                ${linha("Plano financeiro", escapar(r.plano_nome))}
            </section>
            <section class="pd-secao"><h3>${r.situacao === "F" ? "Faturado" : "Prévia"}</h3>${blocoPrevia(r)}</section>
            ${blocoFaturado(r)}`,
        rodape: rodapePrevia({
            abrir: `${base()}/realty/shopping_billing_orders/view/${encodeURIComponent(r.codigo)}`,
            rotuloAbrir: "Abrir ordem",
            editar: motivoFechado(r) ? "" : linkPermitido(`${base()}/realty/shopping_billing_orders/edit/${encodeURIComponent(r.codigo)}`, "alterar"),
            menu: itensMenu(r),
        }),
    };
}
