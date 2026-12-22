import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Busca dos débitos na Receita (assíncrona: a tela confere sozinha até concluir) e histórico das buscas.
 * estado = { empresas, bases } de GET /debito_cbs/estado. A credencial é a dos créditos de CBS/IBS.
 */

const rotuloBase = (b) => `${b.nome} (${b.base.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3")})`;

export async function carregarEstado() {
    const r = await api_requisicao("GET", "/debito_cbs/estado");
    return r.ok ? r.dados : { empresas: [], bases: [] };
}

/** Escolhe a raiz de CNPJ (pula a pergunta quando há uma só). */
async function escolherBase(bases, titulo) {
    if (bases.length === 1) return bases[0];
    const r = await Swal.fire({
        title: titulo, input: "select", inputLabel: "Empresa", inputOptions: Object.fromEntries(bases.map((b) => [`b${b.base}`, rotuloBase(b)])), showCancelButton: true,
        confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    return r.isConfirmed ? bases.find((b) => `b${b.base}` === r.value) : null;
}

/** "Buscar na Receita". Devolve true quando enviou. */
export async function buscarNaReceita(estado) {
    if (!estado.bases.length) return false;
    const b = await escolherBase(estado.bases, "Buscar na Receita");
    if (!b) return false;
    if (!b.possui_credencial) {
        const aviso = avisoPermissao("configurar");
        const r = await Swal.fire({
            icon: "info", title: "Falta a credencial da Receita", html: `A busca usa a mesma credencial dos créditos de CBS/IBS, gerada pela própria empresa no portal da Receita.${aviso ? `<hr class="my-2"><div class="small">${aviso}</div>` : ""}`,
            showCancelButton: !aviso, confirmButtonText: aviso ? "Entendi" : "Configurar", cancelButtonText: "Agora não", confirmButtonColor: "#375265",
        });
        if (r.isConfirmed && !aviso) location.href = `${base()}/accounting/ibs_cbs_credits/configuracao?base=${b.base}`;
        return false;
    }
    if (b.aberta) { Swal.fire({ icon: "info", title: "Busca em andamento", text: "A Receita ainda está preparando a busca anterior. A tela atualiza quando ela terminar." }); return false; }
    const restam = b.limite_dia - b.usadas_hoje;
    if (restam <= 0) { Swal.fire({ icon: "info", title: "Limite do dia atingido", text: `A Receita aceita ${b.limite_dia} buscas de débitos por dia. O limite volta à meia-noite.` }); return false; }
    const r = await Swal.fire({
        icon: "question", title: "Buscar os débitos da CBS?", html: `${escapar(rotuloBase(b))}<p class="small text-muted mt-2 mb-0">${restam === 1 ? "Resta 1 busca" : `Restam ${restam} buscas`} de débitos hoje (separadas das buscas de créditos). A Receita pode levar de minutos a horas para entregar o arquivo.${b.ambiente === "PRODUCAO" ? "" : " O ambiente é o de testes da Receita."}</p>`,
        showCancelButton: true, confirmButtonText: "Buscar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!r.isConfirmed) return false;
    const resposta = await api_requisicao("POST", "/debito_cbs/buscar", { base: b.base });
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível buscar na Receita"); return false; }
    toastr["success"](resposta.dados.message);
    return true;
}

/** Confere sozinho as buscas abertas. aoConcluir() quando alguma termina. Devolve acompanhar(estado). */
export function criarAcompanhamento(aoConcluir) {
    let temporizador = null;
    return function acompanhar(estado) {
        clearTimeout(temporizador);
        const abertas = estado.bases.filter((b) => b.aberta);
        if (!abertas.length) return;
        const espera = Math.min(Math.max(Math.min(...abertas.map((b) => b.aberta.espera)), 3), 300);
        temporizador = setTimeout(async () => {
            // fetch direto: a conferência em segundo plano não mostra o carregamento da tela
            const situacoes = await Promise.all(abertas.map((b) => fetch(`${api_url}/debito_cbs/buscar/${b.aberta.id}/verificar`, { method: "POST", headers, body: "{}" }).then((r) => r.json()).catch(() => ({}))));
            const terminou = situacoes.find((s) => ["CONCLUIDA", "ERRO", "EXPIRADA"].includes(s.situacao));
            if (terminou) return aoConcluir(terminou);
            const atual = await fetch(`${api_url}/debito_cbs/estado`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            acompanhar(atual || estado);
        }, espera * 1000);
    };
}

const SITUACAO = { PENDENTE: ["Na fila", "badge-info"], EM_PROCESSAMENTO: ["Em preparo", "badge-info"], CONCLUIDA: ["Concluída", "badge-success"], ERRO: ["Com erro", "badge-danger"], EXPIRADA: ["Expirada", "badge-secondary"] };

export async function abrirHistorico() {
    const $m = janela("Buscas na Receita", "As últimas 30 buscas dos débitos de CBS", "modal-lg");
    const r = await api_requisicao("GET", "/debito_cbs/buscas");
    if (!r.ok) { falhou($m, r); return; }
    $m.find(".modal-body").html(r.dados.data.length ? r.dados.data.map((l) => {
        const [texto, cor] = SITUACAO[l.situacao] || [l.situacao, "badge-light border"];
        const origem = `Busca na Receita${l.origem === "AUTOMATICA" ? " (automática)" : ""}${l.ambiente === "PRODUCAO_RESTRITA" ? " · ambiente de testes" : ""}`;
        return `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><span>${origem}</span><span class="badge ${cor} align-self-center">${texto}</span></div>
            <div class="grid-subtitulo">${dataBr(l.solicitada_em)}${l.usuario ? ` · ${escapar(l.usuario)}` : ""}${l.situacao === "CONCLUIDA" ? ` · ${l.documentos} documento${Number(l.documentos) === 1 ? "" : "s"}` : ""}${l.cobre_de ? ` · cobre documentos de ${dataBr(l.cobre_de)} a ${dataBr(l.cobre_ate)}` : l.situacao === "CONCLUIDA" ? " · sem dias novos (atualiza os já consultados)" : ""}</div>
            ${l.mensagem ? `<div class="small text-danger">${escapar(l.mensagem)}</div>` : ""}</div>`;
    }).join("") : '<p class="text-muted mb-0">Nenhuma busca até agora.</p>');
}
