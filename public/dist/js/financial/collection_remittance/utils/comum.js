import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns de Financeiro > Recebimentos > Remessas de cobrança (API /cobranca_remessas e /cobranca_bancaria):
 * selos das situações (remessa, movimento, boleto e ocorrência do retorno), erros da API, o download do arquivo da
 * remessa e o sessionStorage dos filtros.
 */

export { escapar, moeda, dataBr };

/** "2026-11-09 05:36:27" -> "09/11/2026 05:36". */
export const dataHora = (d) => dataBr(d);

export const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

export const SITUACOES_REMESSA = {
    GERADA: ["Gerada: baixe o arquivo", "warning"],
    BAIXADA: ["Arquivo baixado", "success"],
    DESCARTADA: ["Descartada", "light border"],
};

export const MOVIMENTOS = {
    ENTRADA: ["Entrada", "primary", "Boleto novo enviado ao banco"],
    VENCIMENTO: ["Novo vencimento", "info", "Alteração do vencimento do boleto"],
    VALOR: ["Novo valor", "info", "Alteração do valor do boleto"],
    BAIXA: ["Pedido de baixa", "secondary", "Pedido para o banco baixar o boleto"],
};

// Situação atual do boleto (cobranca_titulo)
export const SITUACOES_BOLETO = {
    PENDENTE: ["Na fila da remessa", "warning"],
    ENVIADO: ["Enviado, aguardando o banco", "info"],
    REGISTRADO: ["Registrado no banco", "primary"],
    REJEITADO: ["Rejeitado pelo banco", "danger"],
    LIQUIDADO: ["Pago no banco", "success"],
    BAIXADO: ["Baixado no banco", "secondary"],
};

// O que aconteceu com a ocorrência do retorno (cobranca_evento)
export const SITUACOES_OCORRENCIA = {
    PROCESSADO: ["Aplicada", "success"],
    IGNORADO: ["Sem efeito", "light border"],
    ERRO: ["Com erro", "danger"],
    PENDENTE: ["Pendente", "warning"],
};

const selo = (tabela, codigo, nome, dica = "") => {
    const [texto, cor, dicaPadrao] = tabela[codigo] || [nome || codigo || "—", "secondary", ""];
    const titulo = dica || dicaPadrao || "";
    return `<span class="badge badge-${cor}"${titulo ? ` title="${escapar(titulo)}"` : ""}>${escapar(nome && !tabela[codigo] ? nome : texto)}</span>`;
};

export const seloRemessa = (situacao) => selo(SITUACOES_REMESSA, situacao);
export const seloMovimento = (movimento) => selo(MOVIMENTOS, movimento);
export const seloBoleto = (situacao, mensagem = "") => (situacao ? selo(SITUACOES_BOLETO, situacao, "", mensagem) : "");
export const seloOcorrencia = (situacao) => selo(SITUACOES_OCORRENCIA, situacao);
export const seloTeste = (r) => (r && r.teste === "S" ? ' <span class="badge badge-warning" title="Remessa de teste (homologação no banco)">Teste</span>' : "");

/** Linhas de uma mensagem da API ("a<br>b") ou da lista `erros`. */
function linhasErro(resultado) {
    const d = resultado && resultado.dados;
    if (d && Array.isArray(d.erros) && d.erros.length) return d.erros.map((e) => String(e));
    return String((resultado && resultado.mensagem) || "").split(/<br\s*\/?>/i).map((t) => t.replace(/<[^>]+>/g, "").trim()).filter(Boolean);
}

/** Erro da API no padrão das telas: 409/422 mostram a lista de problemas; os demais seguem avisarErroApi. */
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

/**
 * Baixa o arquivo da remessa (GET /cobranca_bancaria/remessa/:id/arquivo, texto latin1 gravado byte a byte). A primeira
 * baixa marca a remessa como "arquivo baixado". Devolve true quando baixou.
 */
export async function baixarArquivoRemessa(id, nomePadrao = "remessa.rem") {
    try {
        const resposta = await fetch(`${api_url}/cobranca_bancaria/remessa/${encodeURIComponent(id)}/arquivo`, { headers });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            avisarErro({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível baixar o arquivo");
            return false;
        }
        const disposicao = resposta.headers.get("Content-Disposition") || "";
        const nome = (disposicao.match(/filename="?([^";]+)"?/i) || [])[1] || nomePadrao;
        const url = URL.createObjectURL(new Blob([await resposta.arrayBuffer()], { type: "text/plain" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = String(nome).replace(/[^\w.-]/g, "_");
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        return true;
    } catch (e) {
        Swal.fire({ icon: "error", title: "Não foi possível baixar o arquivo", text: "Não foi possível falar com o servidor. Tente novamente." });
        return false;
    }
}

/** Tipos de recebimento com remessa CNAB (GET /cobranca_remessas/tipos), lidos uma vez por página. */
let tipos = null;
let semScript = "";
export async function carregarTipos(recarregar = false) {
    if (tipos && !recarregar) return tipos;
    const r = await api_requisicao("GET", "/cobranca_remessas/tipos");
    tipos = r.ok && r.dados && Array.isArray(r.dados.tipos) ? r.dados.tipos : [];
    semScript = r.ok && r.dados && r.dados.sem_script ? (r.dados.aviso || "") : "";
    return tipos;
}
export const avisoSemScript = () => semScript;

export const nomeTipo = (t) => `${t.tipo_nome || `Tipo ${t.tipo}`} · ${t.banco_nome || t.banco}${t.ativo === "N" ? " (desligada)" : ""}`;

export function opcoesTipos(lista, primeiro = "Todos") {
    return `<option value="">${escapar(primeiro)}</option>` + lista.map((t) => `<option value="${escapar(t.tipo)}">${escapar(nomeTipo(t))}</option>`).join("");
}

export function guardar(chave, valor) {
    try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ }
}

export function ler(chave) {
    let texto = null;
    try { texto = sessionStorage.getItem(chave); } catch (e) { return null; }
    try { return JSON.parse(texto || "null"); } catch (e) { return texto; }
}

export const semVazios = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== null && v !== undefined));
