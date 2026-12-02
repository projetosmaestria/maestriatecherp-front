import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { TIPOS, SITUACOES_LOCACAO, nomeLocatario, podeAlterar } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do registro do histórico de locações na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /locacao_historico/:id/resumo: o texto completo, quem e quando registrou, a locação (locatário, empresa,
 * vigência, situação e imóveis — o detalhe que a consulta do desktop mostra embaixo da grid) e quantos registros a
 * locação tem.
 */

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/locacao_historico/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");

function locacao(r) {
    const l = r.locacao_dados;
    if (r.locacao_situacao === "X" || !l) {
        return `${linha("Locação", `<span class="grid-numero">${escapar(r.locacao)}</span> ${SITUACOES_LOCACAO.X}`)}
            <p class="small text-muted mb-0">O contrato foi excluído; o histórico dele continua aqui.</p>`;
    }
    const numero = `<a href="${base()}/realty/leases/view/${encodeURIComponent(r.locacao)}" class="grid-numero">${escapar(r.locacao)}</a>`;
    const imoveis = (l.imoveis || []).map((i) => `${escapar(i.nome || `Imóvel ${i.imovel}`)}${i.ativo === "N" ? ' <small class="text-muted">(inativo)</small>' : ""}`).join(", ");
    return `<div class="grid-titulo">${escapar(nomeLocatario(r))}</div>
        <div class="grid-subtitulo mb-1">Cód. ${escapar(r.locatario)}${r.locatario_fantasia && r.locatario_fantasia !== r.locatario_nome ? ` · ${escapar(r.locatario_fantasia)}` : ""}</div>
        ${linha("Locação", `${numero} ${SITUACOES_LOCACAO[l.situacao] || ""}`)}
        ${linha("Vigência", [dataBr(l.vigencia_inicial), dataBr(l.vigencia_final)].filter(Boolean).join(" a "))}
        ${l.cancelamento ? linha("Cancelada em", dataBr(l.cancelamento)) : ""}
        ${linha("Empresa", escapar(`${l.filial}${l.empresa_nome ? ` - ${l.empresa_nome}` : ""}`))}
        ${linha("Imóveis", imoveis || "—")}`;
}

export function desenharResumo(r) {
    lembrar(r);
    const titulo = `${escapar(nomeLocatario(r))} · ${dataBr(r.data)}`;
    const subtitulo = `${TIPOS[r.tipo] || ""} <span class="grid-subtitulo">Locação ${escapar(r.locacao)}</span>`;
    const q = r.registros_locacao || {};
    const corpo = `
        <section class="pd-secao">
            <h3>Histórico</h3>
            <div style="white-space:pre-line">${escapar(r.mensagem) || '<span class="text-muted">(sem texto)</span>'}</div>
            ${r.formatado ? '<div class="small text-muted mt-1"><i class="fas fa-info-circle mr-1"></i>Escrito no SAX desktop com formatação; aqui aparece só o texto.</div>' : ""}
            ${r.tipo === "A" ? '<div class="small text-muted mt-2"><i class="fas fa-lock mr-1"></i>Registro automático (gerado pelo sistema): só pode ser consultado.</div>' : ""}
        </section>
        <section class="pd-secao">
            <h3>Registro</h3>
            ${linha("Número", `<span class="grid-numero">${escapar(r.numero || r.codigo)}</span>`)}
            ${linha("Registrado em", `${dataBr(r.data) || "—"}${r.hora ? ` às ${escapar(r.hora)}` : ""}`)}
            ${linha("Usuário", escapar(r.usuario_nome || `Usuário ${r.usuario}`))}
            ${r.tipo === "M" && r.data_alteracao && r.data_alteracao !== r.data ? linha("Última alteração", dataBr(r.data_alteracao)) : ""}
        </section>
        <section class="pd-secao"><h3>Locação</h3>${locacao(r)}</section>
        <section class="pd-secao">
            <h3>Histórico desta locação</h3>
            ${linha("Registros", `${Number(q.total || 0).toLocaleString("pt-BR")}${q.manuais ? ` (${q.manuais} ${q.manuais === 1 ? "manual" : "manuais"})` : ""}`)}
            ${linha("Primeiro registro", dataBr(q.primeiro) || "—")}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/realty/lease_history/view/${encodeURIComponent(r.codigo)}`,
        rotuloAbrir: "Abrir registro",
        editar: podeAlterar(r) ? `href="${base()}/realty/lease_history/edit/${encodeURIComponent(r.codigo)}"` : null,
        menu: itensMenu(r),
    });
    return { titulo, subtitulo, corpo, rodape };
}
