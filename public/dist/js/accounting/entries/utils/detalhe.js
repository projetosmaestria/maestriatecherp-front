import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, moeda, dataBr, base } from "../../../helpers/acoes_registro.js";
import { seloOrigem } from "../../lots/utils/listagem.js";
import { itensMenu } from "./acoes.js";
import { registros, textoConta, textoTitulo, complemento, seloSituacao, linkEditar } from "./listagem.js";

/*
 * Prévia do lançamento na listagem (GET /contabil_lancamento/:id/resumo): o lançamento, o lote, o título do
 * pagar/receber da integração e os demais lançamentos do lote.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const TIPOS_TITULO = { P: "Contas a pagar", R: "Contas a receber" };

/** Um lançamento do lote na prévia (o atual em destaque). */
export function htmlOutro(m) {
    const historico = [m.historico_codigo ? `${m.historico_codigo} - ${m.historico_nome}` : "", complemento(m)].filter(Boolean).join(": ");
    return `
        <div class="lote-previa-mvto${m.atual ? " lancamento-atual" : ""}">
            <div class="d-flex justify-content-between" style="gap:.5rem">
                <div class="lote-previa-contas">
                    <div><span class="lote-dc">D</span>${escapar(textoConta(m.conta_debito) || "—")}</div>
                    <div><span class="lote-dc">C</span>${escapar(textoConta(m.conta_credito) || "—")}</div>
                </div>
                <div class="text-nowrap font-weight-bold">${moeda(m.valor)}</div>
            </div>
            ${historico ? `<div class="grid-subtitulo">${escapar(historico)}</div>` : ""}
            ${m.atual ? '<div class="grid-subtitulo"><i class="fas fa-arrow-right mr-1"></i>Este lançamento</div>' : ""}
        </div>`;
}

function desenhar(d) {
    registros.set(String(d.codigo), { ...(registros.get(String(d.codigo)) || {}), ...d });
    const lote = d.lote_info || {};
    const outros = Array.isArray(d.lancamentos_lote) ? d.lancamentos_lote : [];
    const qtd = Number(lote.qtd_lancamentos) || outros.length;
    const t = d.titulo_info;
    const titulo = d.titulo ? [
        linha("Título", escapar(`${d.titulo}${TIPOS_TITULO[d.tipo] ? ` (${TIPOS_TITULO[d.tipo].toLowerCase()})` : ""}`)),
        t && t.excluido ? linha("Situação", '<span class="text-warning">Não existe mais no financeiro</span>') : "",
        linha("Documento", t && t.documento ? escapar(t.documento) : escapar(d.documento || "")),
        linha(d.tipo === "P" ? "Fornecedor" : "Cliente", t && t.pessoa ? escapar(t.pessoa) : ""),
        linha("Vencimento", t && t.vencimento ? dataBr(t.vencimento) : ""),
        linha("Valor do título", t && !t.excluido && t.valor !== undefined ? moeda(t.valor) : ""),
        linha("Baixa", d.cod_baixa ? escapar(String(d.cod_baixa)) : ""),
    ].join("") : "";
    return {
        titulo: `Lançamento ${escapar(d.numero)}`,
        subtitulo: `Lote ${escapar(d.lote)} · ${escapar(d.competencia)} · ${seloSituacao(d)} ${seloOrigem(d, { detalhe: false })}`,
        corpo: [
            d.bloqueio ? `<div class="alert alert-warning py-2 small mb-2"><i class="fas fa-lock mr-1"></i>${escapar(d.bloqueio)}</div>` : "",
            bloco("Lançamento", [
                `<div class="lote-previa-contas mb-1"><div><span class="lote-dc">D</span>${escapar(textoConta(d.conta_debito) || "—")}</div><div><span class="lote-dc">C</span>${escapar(textoConta(d.conta_credito) || "—")}</div></div>`,
                linha("Valor", `<b>${moeda(d.valor)}</b>`),
                linha("Data", dataBr(d.data_lancamento)),
                linha("Histórico padrão", d.historico_codigo ? escapar(`${d.historico_codigo} - ${d.historico_nome || ""}`) : ""),
                linha("Tipo", escapar(d.tipo_nome)),
                linha("Exportação", d.lote_exportacao ? `Exportado (lote ${escapar(d.lote_exportacao)})` : "Pendente"),
                complemento(d) ? `<p class="small mb-0 mt-1">${escapar(complemento(d))}</p>` : "",
            ].join("")),
            bloco("Lote", [
                linha("Empresa", d.filial ? escapar(`${d.filial} - ${d.empresa_nome || ""}`) : "Sem empresa"),
                linha("Competência do lote", d.lote_competencia !== d.competencia ? escapar(d.lote_competencia) : ""),
                linha("Total do lote", lote.total !== undefined ? `<b>${moeda(lote.total)}</b>` : ""),
                linha("Origem", escapar(d.origem_nome)),
                d.lote_historico ? `<p class="small mb-0 mt-1">${escapar(d.lote_historico)}</p>` : "",
            ].join("")),
            bloco(d.tipo === "P" ? "Título do contas a pagar" : "Título do contas a receber", titulo),
            bloco(`Lançamentos do lote (${qtd})`, outros.length
                ? outros.map(htmlOutro).join("") + (qtd > outros.length ? `<p class="small text-muted mb-0">… e mais ${qtd - outros.length} lançamento(s). Abra o lote para ver todos.</p>` : "")
                : ""),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/accounting/entries/view/${d.codigo}`, rotuloAbrir: "Abrir lançamento",
            editar: linkEditar(d), menu: itensMenu(d),
        }),
    };
}

/** Texto do título para outras partes da tela. */
export { textoTitulo };

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "lancamentos_contabeis",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/contabil_lancamento/${encodeURIComponent(id)}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
