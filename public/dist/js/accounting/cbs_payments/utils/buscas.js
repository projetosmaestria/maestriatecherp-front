import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Busca dos pagamentos e dos recolhimentos na Receita (duas APIs, cada uma com a sua cota de 4 por dia; assíncrona: a
 * tela confere sozinha até concluir) e histórico das buscas. estado = { empresas, bases } de GET /pagamento_cbs/estado,
 * cada raiz com a situação por API. A credencial é a dos créditos de CBS/IBS.
 */

export const NOME_API = { PAGAMENTOS: "pagamentos", RECOLHIMENTOS: "recolhimentos" };
const rotuloBase = (b) => `${b.nome} (${String(b.base).replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3")})`;

/** Situação de cada API da raiz, como lista [{ api, ultima, aberta, falha, usadas_hoje, limite_dia, lacuna }]. */
export function apisDe(b) {
    if (Array.isArray(b.apis)) return b.apis;
    if (b.apis && typeof b.apis === "object") return Object.entries(b.apis).map(([api, s]) => ({ api, ...s }));
    return [{ api: "PAGAMENTOS", ultima: b.ultima, aberta: b.aberta, falha: b.falha, usadas_hoje: b.usadas_hoje, limite_dia: b.limite_dia, lacuna: b.lacuna }];
}

export async function carregarEstado() {
    const r = await api_requisicao("GET", "/pagamento_cbs/estado");
    return r.ok && r.dados && Array.isArray(r.dados.bases) ? { empresas: r.dados.empresas || [], bases: r.dados.bases } : { empresas: [], bases: [] };
}

/** Escolhe a raiz de CNPJ (pula a pergunta quando há uma só). */
async function escolherBase(bases, titulo) {
    if (bases.length === 1) return bases[0];
    const r = await Swal.fire({
        title: titulo, input: "select", inputLabel: "Empresa", inputOptions: Object.fromEntries(bases.map((b) => [`b${b.base}`, rotuloBase(b)])), showCancelButton: true,
        confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed ? bases.find((b) => `b${b.base}` === r.value) : null;
}

/** "Buscar na Receita": pede as duas APIs (ou só a que ainda pode). Devolve true quando enviou. */
export async function buscarNaReceita(estado) {
    if (!estado.bases.length) { toastr["info"]("Nenhuma empresa liberada para você tem a credencial da Receita."); return false; }
    const b = await escolherBase(estado.bases, "Buscar na Receita");
    if (!b) return false;
    if (!b.possui_credencial) {
        const aviso = avisoPermissao("configurar");
        const r = await Swal.fire({
            icon: "info", title: "Falta a credencial da Receita", html: `A busca usa a mesma credencial dos créditos de CBS/IBS, gerada pela própria empresa no portal da Receita.${aviso ? `<hr class="my-2"><div class="small">${aviso}</div>` : ""}`,
            showCancelButton: !aviso, confirmButtonText: aviso ? "Entendi" : "Configurar", cancelButtonText: "Agora não", confirmButtonColor: "#1e1d3f",
        });
        if (r.isConfirmed && !aviso) location.href = `${base()}/accounting/ibs_cbs_credits/configuracao?base=${b.base}`;
        return false;
    }
    const apis = apisDe(b);
    const restam = (a) => (Number(a.limite_dia) || 4) - (Number(a.usadas_hoje) || 0);
    const podem = apis.filter((a) => !a.aberta && restam(a) > 0);
    if (!podem.length) {
        const aberta = apis.some((a) => a.aberta);
        Swal.fire({ icon: "info", title: aberta ? "Busca em andamento" : "Limite do dia atingido", text: aberta ? "A Receita ainda está preparando a busca anterior. A tela atualiza quando ela terminar." : "A Receita aceita 4 buscas de pagamentos e 4 de recolhimentos por dia. O limite volta à meia-noite." });
        return false;
    }
    const linhas = apis.map((a) => {
        const nome = NOME_API[a.api] || String(a.api).toLowerCase();
        if (a.aberta) return `<li>${nome}: a busca anterior ainda está em preparo</li>`;
        const n = restam(a);
        return `<li>${nome}: ${n <= 0 ? "limite do dia atingido" : n === 1 ? "resta 1 busca hoje" : `restam ${n} buscas hoje`}</li>`;
    }).join("");
    const r = await Swal.fire({
        icon: "question", title: "Buscar os pagamentos da CBS?",
        html: `${escapar(rotuloBase(b))}<ul class="small text-left mt-2 mb-1">${linhas}</ul><p class="small text-muted mb-0">A Receita pode levar de minutos a horas para entregar os arquivos.${b.ambiente && b.ambiente !== "PRODUCAO" ? " O ambiente é o de testes da Receita." : ""}</p>`,
        showCancelButton: true, confirmButtonText: "Buscar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!r.isConfirmed) return false;
    const corpo = { base: b.base };
    if (podem.length === 1 && apis.length > 1) corpo.api = podem[0].api;
    const resposta = await api_requisicao("POST", "/pagamento_cbs/buscar", corpo);
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível buscar na Receita"); return false; }
    toastr["success"]((resposta.dados && resposta.dados.message) || "Busca enviada à Receita.");
    return true;
}

/** Confere sozinho as buscas abertas. aoConcluir() quando alguma termina. Devolve acompanhar(estado). */
export function criarAcompanhamento(aoConcluir) {
    let temporizador = null;
    return function acompanhar(estado) {
        clearTimeout(temporizador);
        const abertas = estado.bases.flatMap((b) => apisDe(b).filter((a) => a.aberta && a.aberta.id).map((a) => a.aberta));
        if (!abertas.length) return;
        const espera = Math.min(Math.max(Math.min(...abertas.map((a) => Number(a.espera) || 30)), 3), 300);
        temporizador = setTimeout(async () => {
            // fetch direto: a conferência em segundo plano não mostra o carregamento da tela
            const situacoes = await Promise.all(abertas.map((a) => fetch(`${api_url}/pagamento_cbs/buscar/${a.id}/verificar`, { method: "POST", headers, body: "{}" }).then((r) => r.json()).catch(() => ({}))));
            const terminou = situacoes.find((s) => ["CONCLUIDA", "ERRO", "EXPIRADA"].includes(s.situacao));
            if (terminou) return aoConcluir(terminou);
            const atual = await fetch(`${api_url}/pagamento_cbs/estado`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            acompanhar(atual && Array.isArray(atual.bases) ? atual : estado);
        }, espera * 1000);
    };
}

const SITUACAO = { PENDENTE: ["Na fila", "badge-info"], EM_PROCESSAMENTO: ["Em preparo", "badge-info"], CONCLUIDA: ["Concluída", "badge-success"], ERRO: ["Com erro", "badge-danger"], EXPIRADA: ["Expirada", "badge-secondary"] };

export async function abrirHistorico() {
    const $m = janela("Buscas na Receita", "As últimas buscas de pagamentos e de recolhimentos da CBS", "modal-lg");
    const r = await api_requisicao("GET", "/pagamento_cbs/buscas");
    if (!r.ok) { falhou($m, r); return; }
    const lista = Array.isArray(r.dados) ? r.dados : (r.dados && r.dados.data) || [];
    $m.find(".modal-body").html(lista.length ? lista.map((l) => {
        const [texto, cor] = SITUACAO[l.situacao] || [l.situacao, "badge-light border"];
        const qual = l.api === "RECOLHIMENTOS" ? "Recolhimentos" : "Pagamentos";
        const origem = `${qual}${l.origem === "AUTOMATICA" ? " (automática)" : ""}${l.ambiente === "PRODUCAO_RESTRITA" ? " · ambiente de testes" : ""}`;
        const quantos = Number(l.pagamentos) || 0;
        return `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><span>${origem}</span><span class="badge ${cor} align-self-center">${texto}</span></div>
            <div class="grid-subtitulo">${dataBr(l.solicitada_em)}${l.usuario ? ` · ${escapar(l.usuario)}` : ""}${l.situacao === "CONCLUIDA" ? ` · ${quantos} pagamento${quantos === 1 ? "" : "s"}` : ""}${l.cobre_de ? ` · cobre de ${dataBr(l.cobre_de)} a ${dataBr(l.cobre_ate)}` : ""}</div>
            ${l.mensagem ? `<div class="small text-danger">${escapar(l.mensagem)}</div>` : ""}</div>`;
    }).join("") : '<p class="text-muted mb-0">Nenhuma busca até agora.</p>');
}
