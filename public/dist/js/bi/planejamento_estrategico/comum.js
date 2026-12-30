import { api_get } from "../../helpers/api/get.js";

/*
 * BI > Planejamento estratégico: o que o painel (index.js) e Metas e indicadores (metas.js) têm em comum —
 * formatação pela unidade do indicador, nomes das situações, a lista de empresas liberadas e os estados da tela
 * (carregando, empresa sem tipo de sistema, tipo sem modelo, erro da API).
 */

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const base = () => window.base_url || "";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "2026-12" -> "dezembro de 2026" */
export const mesExtenso = (competencia) => `${MESES[Number(competencia.slice(5, 7)) - 1]} de ${competencia.slice(0, 4)}`;
/** "2026-12" -> "dez/2026" */
export const mesCurto = (competencia) => `${MESES_CURTOS[Number(competencia.slice(5, 7)) - 1]}/${competencia.slice(0, 4)}`;
export const competenciaAtual = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export const numero = (v, casas = 2, minimo = 0) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: minimo, maximumFractionDigits: casas });

export const UNIDADES = { moeda: "R$", percentual: "%", dias: "dias", horas: "h", numero: "nº" };

/** Valor do indicador com a unidade. `curto` abrevia a moeda (R$ 292 mil) para os cartões do mapa. */
export function formatar(v, unidade, { curto = false } = {}) {
    if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return "—";
    const n = Number(v);
    const casas = Math.abs(n) < 100 ? 1 : 0;
    switch (unidade) {
        case "moeda":
            if (curto && Math.abs(n) >= 1e6) return `R$ ${numero(n / 1e6, 2, 2)} mi`;
            if (curto && Math.abs(n) >= 1e4) return `R$ ${numero(n / 1e3, 1)} mil`;
            return `R$ ${numero(n, 2, 2)}`;
        case "percentual": return `${numero(n, 1)}%`;
        case "dias": return `${numero(n, casas)} ${Math.abs(n) === 1 ? "dia" : "dias"}`;
        case "horas": return `${numero(n, casas)} h`;
        default: return numero(n, Math.abs(n) < 100 ? 2 : 0);
    }
}

export const SITUACOES = {
    NA_META: { classe: "ok", nome: "Na meta" },
    ATENCAO: { classe: "at", nome: "Atenção" },
    FORA_DA_META: { classe: "fo", nome: "Fora da meta" },
    SEM_META: { classe: "sm", nome: "Sem meta" },
    SEM_DADOS: { classe: "sd", nome: "Sem dados" },
    PENDENTE: { classe: "pe", nome: "Pendente" },
};

/** Mesma regra da API: maior é melhor = valor ÷ meta; menor é melhor = meta ÷ valor (em %). */
export function atingimento(valor, meta, sentido) {
    if (valor === null || valor === undefined || meta === null || meta === undefined) return null;
    const v = Number(valor);
    const m = Number(meta);
    if (sentido === "MENOR") return v > 0 && m > 0 ? (m / v) * 100 : (v <= m ? 100 : 0);
    return m > 0 ? (v / m) * 100 : (v >= m ? 100 : 0);
}

/** Situação de um valor (usada nos valores simulados; os reais já vêm com a situação da API). */
export function situacaoDe(indicador, valor) {
    if (indicador.situacao === "PENDENTE") return "PENDENTE";
    if (valor === null || valor === undefined) return "SEM_DADOS";
    if (indicador.meta === null || indicador.meta === undefined) return "SEM_META";
    const a = atingimento(valor, indicador.meta, indicador.sentido);
    if (a >= 100) return "NA_META";
    return a >= 90 ? "ATENCAO" : "FORA_DA_META";
}

/** Empresas ativas liberadas ao usuário, em ordem de código: [{ codigo, nome }]. */
export async function carregarEmpresas() {
    const resposta = await api_get("/empresa/", { situacao: "A" });
    const lista = Array.isArray(resposta) ? resposta : (resposta && resposta.data) || [];
    return lista
        .map((e) => ({ codigo: Number(e.codigo), nome: String(e.nome_fantasia || e.nome_reduz || e.razao_social || "").trim() }))
        .filter((e) => e.codigo > 0)
        .sort((a, b) => a.codigo - b.codigo);
}

export const opcoesEmpresas = (empresas) => empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("");

/** Bloco de estado no lugar do conteúdo (ícone, título, texto e ações já em HTML). */
export function estado({ icone = "fa-info-circle", titulo = "", html = "", acoes = "" }) {
    return `<div class="pe-estado"><i class="fas ${icone}" aria-hidden="true"></i>${titulo ? `<h2>${escapar(titulo)}</h2>` : ""}${html ? `<p>${html}</p>` : ""}${acoes ? `<div class="pe-estado-acoes">${acoes}</div>` : ""}</div>`;
}

export const estadoCarregando = () => estado({ icone: "fa-circle-notch fa-spin", html: "Carregando os indicadores…" });

/**
 * Estados que valem para as duas telas, a partir da resposta da API (painel ou configuração):
 * erro, empresa sem tipo de sistema e tipo de sistema ainda sem modelo. Devolve "" quando há o que mostrar.
 */
export function estadoDaResposta(resultado, { filial, urlParametros }) {
    if (!resultado.ok) {
        if (resultado.status === 403) {
            return `<div class="pe-estado"><i class="fas fa-lock" aria-hidden="true"></i><h2>Acesso negado</h2><p>${resultado.mensagem || "Você não tem permissão para esta consulta."}</p></div>`;
        }
        const texto = resultado.status === 404 || resultado.status === 422
            ? escapar(resultado.mensagem || "Empresa não encontrada ou não liberada para você.")
            : (resultado.status === 0
                ? "O servidor da empresa não respondeu. Confira a conexão e tente novamente."
                : `Não foi possível carregar os indicadores agora.${resultado.mensagem ? ` <small>Detalhe: ${escapar(resultado.mensagem)} (HTTP ${resultado.status})</small>` : ` <small>(HTTP ${resultado.status})</small>`}`);
        return estado({ icone: "fa-exclamation-triangle", titulo: "Não foi possível carregar", html: texto, acoes: '<button type="button" class="btn btn-primary pe-tentar"><i class="fas fa-redo mr-1"></i> Tentar novamente</button>' });
    }
    const dados = resultado.dados || {};
    const linkParametros = `<a class="btn btn-primary" href="${escapar(urlParametros)}/${Number(filial)}"><i class="fas fa-sliders-h mr-1"></i> Abrir os parâmetros da empresa</a>`;
    if (!dados.perfil) {
        return estado({
            icone: "fa-compass",
            titulo: "Esta empresa ainda não tem o tipo de sistema escolhido",
            html: "O tipo de sistema define o modelo de indicadores do planejamento estratégico. Escolha-o em <b>Empresas &gt; Parâmetros da empresa &gt; Regras das telas &gt; BI: planejamento estratégico</b>.",
            acoes: linkParametros,
        });
    }
    if (!dados.perfil_disponivel) {
        return estado({
            icone: "fa-hourglass-half",
            titulo: `O tipo de sistema "${dados.perfil.nome}" ainda não tem modelo de indicadores`,
            html: "Os modelos estão sendo entregues por etapas. Enquanto o deste tipo não chega, a empresa pode usar outro tipo de sistema em <b>Empresas &gt; Parâmetros da empresa &gt; Regras das telas &gt; BI: planejamento estratégico</b>.",
            acoes: linkParametros,
        });
    }
    return "";
}

/** Lê e grava o que a tela guarda no sessionStorage (limpo na troca de empresa do login). */
export function memoria(chave) {
    return {
        ler() { try { return JSON.parse(sessionStorage.getItem(chave) || "{}") || {}; } catch (e) { return {}; } },
        gravar(valor) { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem sessionStorage: segue sem guardar */ } },
    };
}
