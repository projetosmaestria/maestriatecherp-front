import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, dataBr, base, moeda, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, mesReferencia, vencimentos, selosConsidera, podeAlterar } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da ordem de faturamento de aluguel na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /ordem_locacao/:id/resumo: período e o que a ordem considera, itens por tipo (parcelas, 13º, extras, faturamento
 * de loja), locações do filtro, movimento gerado na prévia/faturamento (com o IR), títulos e uso no repasse.
 * Blocos sem permissão chegam como { bloqueado, mensagem } e aparecem com cadeado.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/ordem_locacao/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const codigoNome = (codigo, nome) => (Number(codigo) > 0 ? escapar(`${codigo}${nome ? ` - ${nome}` : ""}`) : "");

function itens(r) {
    const i = r.itens || {};
    if (i.bloqueado) return bloqueado("Itens: sem permissão", i.mensagem);
    const parcelas = i.parcelas || {};
    const decimos = i.decimos || {};
    const extras = i.extras || {};
    const faturloja = i.faturloja || {};
    const indicador = (titulo, bloco, valor, detalhe = "") => `<div class="pd-indicador"><small>${titulo}</small><strong>${qtd(bloco.qtd)}</strong><small>${Number(bloco.qtd) ? moeda(valor) : "—"}${detalhe}</small></div>`;
    const saldoExtras = (Number(extras.credito) || 0) - (Number(extras.debito) || 0);
    return `
        <div class="pd-indicadores">
            ${r.considerar_parcelas === "S" || Number(parcelas.qtd) ? indicador("Parcelas", parcelas, parcelas.valor) : ""}
            ${r.decimo_terceiro === "S" || Number(decimos.qtd) ? indicador("13º", decimos, decimos.valor) : ""}
            ${r.considerar_extras === "S" || Number(extras.qtd) ? indicador("Extras", extras, extras.valor !== undefined ? extras.valor : saldoExtras) : ""}
            ${r.considerar_faturloja === "S" || Number(faturloja.qtd) ? indicador("Faturamento de loja", faturloja, faturloja.valor) : ""}
        </div>
        ${Number(extras.qtd) ? linha("Extras: créditos / débitos", `${moeda(extras.credito)} / − ${moeda(extras.debito)}`) : ""}
        ${linha("Total da ordem", `<b>${moeda(r.total_valor)}</b>`)}`;
}

function movimento(r) {
    const m = r.movimento;
    if (!m) return '<p class="text-muted mb-0">Sem informação do movimento.</p>';
    if (m.bloqueado) return bloqueado("Movimento: sem permissão", m.mensagem);
    if (!Number(m.qtd)) {
        return `<p class="text-muted mb-0">${r.situacao === "A" ? "Ainda sem prévia: o movimento e o IR são gerados na prévia (Mais ações)." : "Nenhum movimento gerado."}</p>`;
    }
    const tipo = Number(m.definitivo) ? "definitivo" : "prévia";
    return `${linha("Lançamentos", `${qtd(m.qtd)} <span class="grid-subtitulo">(${tipo})</span>`)}
        ${linha("Total do movimento", moeda(m.total))}
        ${linha("IR retido", Number(m.ir_total) ? moeda(m.ir_total) : "—")}`;
}

function titulos(r) {
    const t = r.titulos;
    if (!t) return "";
    if (t.bloqueado) return bloqueado("Títulos: sem permissão", t.mensagem);
    if (!Number(t.qtd)) return `<p class="text-muted mb-0">${r.situacao === "F" ? "Nenhum título ligado à ordem." : "Os títulos são gerados no faturamento definitivo (Mais ações)."}</p>`;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Títulos</small><strong>${qtd(t.qtd)}</strong><small>${moeda(t.valor)}</small></div>
            <div class="pd-indicador"><small>Em aberto</small><strong>${qtd(t.em_aberto)}</strong><small>&nbsp;</small></div>
            <div class="pd-indicador"><small>Recebidos</small><strong>${qtd(t.recebidos)}</strong><small>&nbsp;</small></div>
        </div>`;
}

function aviso(r) {
    const repasse = r.repasse && Number(r.repasse.qtd) ? ` Já usada em ${qtd(r.repasse.qtd)} repasse(s).` : "";
    if (r.situacao === "F") return `<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Faturada: não pode ser alterada nem excluída. Para desfazer, use “Estornar a ordem” no Mais ações.${repasse}</div>`;
    if (r.situacao === "C") return '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Cancelada: não pode ser alterada.</div>';
    if (r.situacao === "P") return '<div class="small text-info mt-2"><i class="fas fa-info-circle mr-1"></i>Em prévia: confira o movimento e fature em definitivo pelo Mais ações. Mudar os itens apaga a prévia.</div>';
    return '<div class="small text-muted mt-2"><i class="fas fa-info-circle mr-1"></i>Em aberto: faça a prévia ou fature em definitivo pelo Mais ações.</div>';
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `Ordem ${escapar(r.codigo)} · ${escapar(r.descricao || mesReferencia(r))}`;
    const subtitulo = `${SITUACOES[r.situacao] || ""}`;
    const corpo = `
        <section class="pd-secao">
            <h3>Ordem</h3>
            ${linha("Mês de referência", escapar(mesReferencia(r) || "—"))}
            ${linha("Empresa", escapar(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`))}
            ${linha("Vencimentos", vencimentos(r) || "—")}
            <div class="pd-linha"><span>Considera</span><span class="text-right">${selosConsidera(r)}</span></div>
            ${linha("Filtro por tipo de recebimento", codigoNome(r.tipo_recebimento_filtro, r.tipo_recebimento_filtro_nome))}
            ${linha("Locações no filtro", r.qtd_locacoes !== undefined ? (Number(r.qtd_locacoes) ? qtd(r.qtd_locacoes) : "todas da empresa") : "")}
            ${aviso(r)}
        </section>
        <section class="pd-secao"><h3>Itens</h3>${itens(r)}</section>
        <section class="pd-secao">
            <h3>Dados para os títulos</h3>
            ${linha("Tipo de recebimento", codigoNome(r.tipo_recebimento, r.tipo_recebimento_nome) || "o da parcela")}
            ${linha("Plano financeiro", codigoNome(r.plano_financeiro, r.plano_nome) || "—")}
            ${linha("Vencimento dos extras / fatur. loja", dataBr(r.data_vencimento_extras) || "—")}
        </section>
        <section class="pd-secao"><h3>Movimento gerado</h3>${movimento(r)}</section>
        ${r.titulos ? `<section class="pd-secao"><h3>Títulos</h3>${titulos(r)}</section>` : ""}
        <section class="pd-secao">
            <h3>Datas</h3>
            ${linha("Cadastro", dataBr(r.data_cadastro) || "—")}
            ${linha("Última alteração", dataBr(r.data_alteracao) || "—")}
            ${linha(r.situacao === "F" ? "Faturada em" : "Prévia/faturamento", dataBr(r.data_faturamento) || "—")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/lease_orders/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir ordem",
        editar: podeAlterar(r) ? linkPermitido(`${base()}/realty/lease_orders/edit/${encodeURIComponent(r.codigo)}`, "alterar") : null,
        menu: itensMenu(r, { semAlterar: true }),
    });
    return { titulo, subtitulo, corpo, rodape };
}
