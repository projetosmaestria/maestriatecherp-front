import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, mesReferencia, periodo, selosConsidera, podeAlterar } from "./listagem.js";
import { itensMenu, lembrar, TIPOS, CHAVES } from "./acoes.js";

/*
 * Prévia da ordem de faturamento de repasse na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /ordem_repasse/:id/resumo: período e o que a ordem repassa, itens por tipo, dados dos títulos, movimento do
 * repasse e pré-notas gerados na prévia/faturamento e títulos a pagar. Blocos sem permissão chegam como
 * { bloqueado, mensagem } e aparecem com cadeado.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/ordem_repasse/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const codigoNome = (codigo, nome) => (Number(codigo) > 0 ? escapar(`${codigo}${nome ? ` - ${nome}` : ""}`) : "");

function itens(r) {
    const i = r.itens || {};
    const usados = CHAVES.filter((c) => r[TIPOS[c].opcao] === "S" || Number((i[c] || {}).qtd));
    if (!usados.length) return '<p class="text-muted mb-0">Nenhum item na ordem.</p>';
    const indicador = (c) => `<div class="pd-indicador"><small>${escapar(TIPOS[c].rotulo)}</small><strong>${qtd(i[c].qtd)}</strong><small>${Number(i[c].qtd) ? moeda(i[c].valor) : "—"}</small></div>`;
    return `<div class="pd-indicadores">${usados.map(indicador).join("")}</div>${linha("Soma dos itens", `<b>${moeda((r.totais || {}).geral)}</b>`)}`;
}

function faturamento(r) {
    const m = r.movimento || {};
    const p = r.prenotas || {};
    if (!Number(m.qtd)) {
        return `<p class="text-muted mb-0">${r.situacao === "A" ? "Ainda sem prévia: o repasse, a taxa e o IR são calculados na prévia (Mais ações > Faturar > Prévia)." : "Nenhum movimento gerado."}</p>`;
    }
    return `${linha("Lançamentos", `${qtd(m.qtd)} <span class="grid-subtitulo">(${Number(m.definitivos) ? "definitivo" : "prévia"})</span>`)}
        ${linha("Taxa de administração", moeda(m.taxa))}
        ${linha("IR do proprietário", Number(m.ir) ? moeda(m.ir) : "—")}
        ${linha("Pré-notas", `${qtd(p.qtd)}${Number(p.com_nota) ? ` <span class="grid-subtitulo">(${qtd(p.com_nota)} com NFS-e)</span>` : ""}`)}
        ${linha("Total da ordem", `<b>${moeda(r.total_valor)}</b>`)}`;
}

function titulos(r) {
    const t = r.titulos;
    if (!t) return "";
    if (t.bloqueado) return bloqueado("Títulos: sem permissão", t.mensagem);
    if (!Number(t.qtd)) return `<p class="text-muted mb-0">${r.situacao === "F" ? "Nenhum título a pagar ligado à ordem." : "Os títulos a pagar são gerados no faturamento definitivo (Mais ações > Faturar)."}</p>`;
    return `<div class="pd-indicadores">
            <div class="pd-indicador"><small>Títulos a pagar</small><strong>${qtd(t.qtd)}</strong><small>${moeda(t.valor)}</small></div>
            <div class="pd-indicador"><small>Pagos</small><strong>${qtd(t.pagos)}</strong><small>&nbsp;</small></div>
        </div>`;
}

function aviso(r) {
    if (r.situacao === "F") return '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Faturada: não pode ser alterada nem excluída. Para desfazer, use Mais ações &gt; Estornos.</div>';
    if (r.situacao === "C") return '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Cancelada: não pode ser alterada.</div>';
    if (r.situacao === "P") return '<div class="small text-info mt-2"><i class="fas fa-info-circle mr-1"></i>Em prévia: confira o movimento e fature pelo Mais ações. Mudar os itens apaga a prévia.</div>';
    return '<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Em aberto: a prévia e o faturamento ficam no Mais ações &gt; Faturar.</div>';
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `Ordem ${escapar(r.codigo)} · ${escapar(r.descricao || mesReferencia(r))}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Ordem</h3>
            ${linha("Mês de referência", escapar(mesReferencia(r) || "—"))}
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Período (vencimento)", periodo(r) || "—")}
            <div class="pd-linha"><span>Repassa</span><span class="text-right">${selosConsidera(r)}</span></div>
            ${linha("Proprietários no filtro", Number(r.qtd_proprietarios) ? qtd(r.qtd_proprietarios) : "todos da empresa")}
            ${linha("Filtro pela ordem de aluguel", codigoNome(r.ordem_locacao, r.ordem_locacao_nome))}
            ${aviso(r)}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens(r)}</section>
        <section class="pd-secao">
            <h3>Dados para os títulos</h3>
            ${linha("Lançamento", dataBr(r.data_lancamento) || "—")}
            ${linha("Vencimento", dataBr(r.data_vencimento) || "—")}
            ${linha("Tipo de pagamento", codigoNome(r.tipo_recebimento, r.tipo_recebimento_nome) || "—")}
            ${linha("Conta financeira", codigoNome(r.plano_financeiro, r.plano_nome) || "—")}
            ${linha("Centro de custo", codigoNome(r.centro_custo, r.centro_custo_nome))}
        </section>
        <section class="pd-secao"><h3>Prévia / faturamento</h3>${faturamento(r)}</section>
        ${r.titulos ? `<section class="pd-secao"><h3>Títulos</h3>${titulos(r)}</section>` : ""}
        <section class="pd-secao">
            <h3>Datas</h3>
            ${linha("Cadastro", dataBr(r.data_cadastro) || "—")}
            ${linha("Última alteração", dataBr(r.data_alteracao) || "—")}
            ${linha(r.situacao === "F" ? "Faturada em" : "Prévia/faturamento", dataBr(r.data_faturamento) || "—")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/transfer_orders/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir ordem",
        editar: podeAlterar(r) ? linkPermitido(`${base()}/realty/transfer_orders/edit/${encodeURIComponent(r.codigo)}`, "alterar") : null,
        menu: itensMenu(r, { semAlterar: true }),
    });
    return { titulo, subtitulo: SITUACOES[r.situacao] || "", corpo, rodape };
}
