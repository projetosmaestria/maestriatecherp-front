import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { registros, textoConta, seloSituacao, seloOrigem, linkEditar } from "./listagem.js";

/* Prévia do lote na listagem (GET /contabil_lote/:id/resumo): dados do lote, da integração e os primeiros lançamentos. */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

/** Título do lançamento da integração: documento, parcela, pessoa e vencimento (ou "título excluído"). */
export function textoTitulo(m) {
    if (!m.titulo) return "";
    const t = m.titulo_info;
    if (t && t.excluido) return `Título ${m.titulo} (não existe mais no financeiro)`;
    if (!t) return `Título ${m.titulo}`;
    return [`Título ${m.titulo}`, t.documento, t.pessoa, t.vencimento ? `venc. ${dataBr(t.vencimento)}` : ""].filter(Boolean).join(" · ");
}

function lancamento(m) {
    const historico = [m.historico_codigo ? `${m.historico_codigo} - ${m.historico_nome}` : "", m.complemento && m.complemento !== "." ? m.complemento : ""].filter(Boolean).join(": ");
    return `
        <div class="lote-previa-mvto">
            <div class="d-flex justify-content-between" style="gap:.5rem">
                <div class="lote-previa-contas">
                    <div><span class="lote-dc">D</span>${escapar(textoConta(m.conta_debito) || "—")}</div>
                    <div><span class="lote-dc">C</span>${escapar(textoConta(m.conta_credito) || "—")}</div>
                </div>
                <div class="text-nowrap font-weight-bold">${moeda(m.valor)}</div>
            </div>
            ${historico ? `<div class="grid-subtitulo">${escapar(historico)}</div>` : ""}
            ${m.titulo ? `<div class="grid-subtitulo"><i class="fas fa-file-invoice-dollar mr-1"></i>${escapar(textoTitulo(m))}</div>` : ""}
        </div>`;
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const lancs = Array.isArray(d.lancamentos) ? d.lancamentos : [];
    const historico = String(d.historico || "").replace(/\s+/g, " ").trim();
    const integracao = d.integracao ? [
        linha("Origem", escapar(d.origem_nome)),
        linha("Título", d.titulo ? escapar(String(d.titulo)) : ""),
        linha("Baixa", d.cod_baixa ? `${escapar(String(d.cod_baixa))}${d.baixa_multipla === "S" ? " (múltipla)" : ""}` : ""),
        linha("Recalculado em", d.data_recalculo ? dataBr(d.data_recalculo) : ""),
    ].join("") : "";
    return {
        titulo: `Lote ${escapar(d.numero)}`,
        subtitulo: `Competência ${escapar(d.competencia)} · ${seloSituacao(d)} ${seloOrigem(d, { detalhe: false })}`,
        corpo: [
            d.bloqueio ? `<div class="alert alert-warning py-2 small mb-2"><i class="fas fa-lock mr-1"></i>${escapar(d.bloqueio)}</div>` : "",
            bloco("Lote", [
                linha("Empresa", d.filial ? escapar(`${d.filial} - ${d.empresa_nome || ""}`) : "Sem empresa"),
                linha("Lançamento", dataBr(d.data_lancamento)),
                linha("Total", `<b>${moeda(d.total)}</b>`),
                Math.abs((Number(d.total_informado) || 0) - (Number(d.total) || 0)) >= 0.005 ? linha("Total gravado no lote", `<span class="text-warning">${moeda(d.total_informado)}</span>`) : "",
                linha("Exportados", d.qtd_exportados ? `${d.qtd_exportados} de ${d.qtd_lancamentos} lançamento(s)` : ""),
                historico ? `<p class="small mb-0 mt-1">${escapar(historico)}</p>` : "",
            ].join("")),
            bloco("Integração", integracao),
            bloco(`Lançamentos (${Number(d.qtd_lancamentos) || lancs.length})`, lancs.length
                ? lancs.map(lancamento).join("") + (d.qtd_lancamentos > lancs.length ? `<p class="small text-muted mb-0">… e mais ${d.qtd_lancamentos - lancs.length} lançamento(s). Abra o lote para ver todos.</p>` : "")
                : '<p class="small text-muted mb-0">Lote sem lançamentos.</p>'),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/accounting/lots/view/${d.codigo}`, rotuloAbrir: "Abrir lote",
            editar: linkEditar(d), menu: itensMenu(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "lotes_contabeis",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/contabil_lote/${encodeURIComponent(id)}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
