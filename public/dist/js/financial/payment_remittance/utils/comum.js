import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns de Financeiro > Pagamentos por remessa (API /pagamento_remessa): selos das situações (remessa, título
 * no banco e forma de pagamento), datas, erros da API com a lista de problemas e o download do arquivo da remessa.
 * Também usadas pela tela de Pagamentos (selo "no banco", boleto e envios do título).
 */

export { escapar, moeda, dataBr };

/** "2026-11-09 05:36:27" -> "09/11/2026 05:36" (dataBr já leva a hora quando há). */
export const dataHora = (d) => dataBr(d);

export const SITUACOES_REMESSA = {
    G: ["Aguardando liberação", "warning"],
    L: ["Liberada para envio", "info"],
    E: ["Enviada ao banco", "primary"],
    R: ["Com retorno", "success"],
    D: ["Descartada", "light border"],
};

// Situação do título no banco (pagamento_titulo)
export const SITUACOES_TITULO = {
    NE: ["Não enviado", "light border"],
    RE: ["Enviado ao banco", "info"],
    AG: ["Agendado no banco", "primary"],
    PG: ["Pago pelo banco", "success"],
    ER: ["Recusado pelo banco", "danger"],
    CA: ["Envio cancelado", "secondary"],
};

// Situação de cada pagamento dentro da remessa (pagamento_remessa_item)
export const SITUACOES_ITEM = {
    EN: ["Enviado", "info"],
    AG: ["Agendado", "primary"],
    PG: ["Pago", "success"],
    ER: ["Recusado", "danger"],
    CA: ["Cancelado", "secondary"],
};

export const FORMAS = {
    BOLETO: ["Boleto", "fa-barcode"],
    PIX: ["PIX", "fa-qrcode"],
    TED: ["TED", "fa-exchange-alt"],
    CREDITO: ["Crédito em conta Sicredi", "fa-university"],
};

const selo = (tabela, codigo, nome, extra = "") => {
    const [texto, cor] = tabela[codigo] || [nome || codigo || "—", "secondary"];
    return `<span class="badge badge-${cor}"${extra}>${escapar(nome || texto)}</span>`;
};

export const seloRemessa = (situacao, nome) => selo(SITUACOES_REMESSA, situacao, nome);
export const seloItem = (situacao, nome) => selo(SITUACOES_ITEM, situacao, nome);
export const seloTipo = (tipo) => (tipo === "C" ? '<span class="badge badge-warning">Cancelamento</span>' : '<span class="badge badge-light border">Pagamentos</span>');

/** Selo da situação do título no banco, com o ícone do banco (usado também na listagem de Pagamentos). */
export function seloTitulo(situacao, nome, titulo = "") {
    if (!situacao) return "";
    const [texto, cor] = SITUACOES_TITULO[situacao] || [nome || situacao, "secondary"];
    return `<span class="badge badge-${cor}"${titulo ? ` title="${escapar(titulo)}"` : ""}><i class="fas fa-university mr-1"></i>${escapar(nome || texto)}</span>`;
}

export function seloForma(forma, nome) {
    if (!forma) return '<span class="grid-subtitulo">—</span>';
    const [texto, icone] = FORMAS[forma] || [nome || forma, "fa-money-bill"];
    return `<span class="badge badge-light border"><i class="fas ${icone} mr-1"></i>${escapar(forma === "CREDITO" ? "Crédito Sicredi" : texto)}</span>`;
}

/** Linhas de uma mensagem da API ("a<br>b") ou da lista `erros`, como texto escapado. */
export function linhasErro(resultado) {
    const d = resultado && resultado.dados;
    if (d && Array.isArray(d.erros) && d.erros.length) return d.erros.map((e) => String(e));
    return String((resultado && resultado.mensagem) || "").split(/<br\s*\/?>/i).map((t) => t.replace(/<[^>]+>/g, "").trim()).filter(Boolean);
}

/**
 * Erro da API no padrão das telas. 409/422 mostram a lista de problemas (uma linha cada); os demais seguem
 * avisarErroApi (403 com o caminho da permissão, sessão expirada, servidor fora).
 */
export function avisarErro(resultado, titulo) {
    if (resultado && (resultado.status === 409 || resultado.status === 422)) {
        const linhas = linhasErro(resultado);
        if (linhas.length > 1) {
            return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${linhas.map((l) => `<li>${escapar(l)}</li>`).join("")}</ul>` });
        }
        return Swal.fire({ icon: "warning", title: titulo, text: linhas[0] || "Revise os dados e tente novamente." });
    }
    return avisarErroApi(resultado, titulo);
}

/** Convênios de pagamento (GET /pagamento_remessa/convenios), lidos uma vez por página. */
let convenios = null;
export async function carregarConvenios(recarregar = false) {
    if (convenios && !recarregar) return convenios;
    const r = await api_requisicao("GET", "/pagamento_remessa/convenios");
    convenios = r.ok && Array.isArray(r.dados) ? r.dados : [];
    return convenios;
}

export const nomeConvenio = (c) => `${c.conta_nome || `Conta ${c.conta_id}`} · convênio ${c.convenio}${c.ativo === "N" ? " (inativo)" : ""}`;

/** <option> dos convênios (o primeiro item é "Todos" ou "Escolha"). */
export function opcoesConvenio(lista, primeiro = "Todos", { soAtivos = false } = {}) {
    return `<option value="">${escapar(primeiro)}</option>` + lista
        .filter((c) => !soAtivos || c.ativo !== "N")
        .map((c) => `<option value="${escapar(c.id)}">${escapar(nomeConvenio(c))}</option>`).join("");
}

/**
 * Baixa o arquivo da remessa no navegador: o conteúdo é texto ASCII/latin1 (o banco não aceita acento), gravado
 * byte a byte para não virar UTF-8.
 */
export function baixarTexto(nome, conteudo) {
    const texto = String(conteudo || "");
    const bytes = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i += 1) bytes[i] = texto.charCodeAt(i) & 0xff;
    const url = URL.createObjectURL(new Blob([bytes], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = String(nome || "remessa.REM").replace(/[^\w.-]/g, "_");
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function guardar(chave, valor) {
    try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ }
}

export function ler(chave) {
    let texto = null;
    try { texto = sessionStorage.getItem(chave); } catch (e) { return null; }
    try { return JSON.parse(texto || "null"); } catch (e) { return texto; }
}

export const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
