import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, base, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Busca da CBS na Receita (assíncrona: a tela confere sozinha até concluir), importação do arquivo do IBS e histórico.
 * estado = { empresas, bases } de GET /credito_ibscbs/estado.
 */

const LIMITE_MB = 30;
const rotuloBase = (b) => `${b.nome} (${b.base.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3")})`;

export async function carregarEstado() {
    const r = await api_requisicao("GET", "/credito_ibscbs/estado");
    return r.ok ? r.dados : { empresas: [], bases: [] };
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

/** "Buscar na Receita". Devolve true quando enviou. */
export async function buscarNaReceita(estado) {
    if (!estado.bases.length) return false;
    const b = await escolherBase(estado.bases, "Buscar na Receita");
    if (!b) return false;
    if (!b.possui_credencial) {
        const aviso = avisoPermissao("configurar");
        const r = await Swal.fire({
            icon: "info", title: "Falta a credencial da Receita", html: `A busca usa uma credencial gerada pela própria empresa no portal da Receita.${aviso ? `<hr class="my-2"><div class="small">${aviso}</div>` : ""}`,
            showCancelButton: !aviso, confirmButtonText: aviso ? "Entendi" : "Configurar", cancelButtonText: "Agora não", confirmButtonColor: "#1e1d3f",
        });
        if (r.isConfirmed && !aviso) location.href = `${base()}/accounting/ibs_cbs_credits/configuracao?base=${b.base}`;
        return false;
    }
    if (b.aberta) { Swal.fire({ icon: "info", title: "Busca em andamento", text: "A Receita ainda está preparando a busca anterior. A tela atualiza quando ela terminar." }); return false; }
    const restam = b.limite_dia - b.usadas_hoje;
    if (restam <= 0) { Swal.fire({ icon: "info", title: "Limite do dia atingido", text: `A Receita aceita ${b.limite_dia} buscas por dia. O limite volta à meia-noite.` }); return false; }
    const r = await Swal.fire({
        icon: "question", title: "Buscar os créditos da CBS?", html: `${escapar(rotuloBase(b))}<p class="small text-muted mt-2 mb-0">${restam === 1 ? "Resta 1 busca" : `Restam ${restam} buscas`} hoje. A Receita pode levar de minutos a horas para entregar o arquivo.${b.ambiente === "PRODUCAO" ? "" : " O ambiente é o de testes da Receita."}</p>`,
        showCancelButton: true, confirmButtonText: "Buscar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!r.isConfirmed) return false;
    const resposta = await api_requisicao("POST", "/credito_ibscbs/buscar", { base: b.base });
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível buscar na Receita"); return false; }
    toastr["success"](resposta.dados.message);
    return true;
}

const lerArquivo = (arquivo) => new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(arquivo);
});

/** Importa o extrato do IBS. Devolve true quando importou. */
export async function importarIbs(estado) {
    if (!estado.bases.length) return false;
    const b = await escolherBase(estado.bases, "Importar arquivo do IBS");
    if (!b) return false;
    const r = await Swal.fire({
        title: "Importar arquivo do IBS", html: `<p class="small text-left">Arquivo .json ou .zip baixado do portal do Comitê Gestor do IBS para <b>${escapar(rotuloBase(b))}</b>. Lançamentos já importados não se repetem.</p>
            <input type="file" id="arquivo_ibs" class="form-control-file" accept=".json,.zip" aria-label="Arquivo do IBS">`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        preConfirm: () => {
            const arquivo = document.getElementById("arquivo_ibs").files[0];
            const erro = !arquivo ? "Escolha o arquivo." : !/\.(json|zip)$/i.test(arquivo.name) ? "O arquivo precisa ser .json ou .zip." : arquivo.size > LIMITE_MB * 1048576 ? `O arquivo passa de ${LIMITE_MB} MB. Baixe um período menor no portal.` : "";
            if (erro) { Swal.showValidationMessage(erro); return false; }
            return arquivo;
        },
    });
    if (!r.isConfirmed) return false;
    const resposta = await api_requisicao("POST", "/credito_ibscbs/importar", { base: b.base, nome: r.value.name, conteudo: await lerArquivo(r.value) });
    if (!resposta.ok) { avisarErroApi(resposta, "Arquivo não importado"); return false; }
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
            const situacoes = await Promise.all(abertas.map((b) => fetch(`${api_url}/credito_ibscbs/buscar/${b.aberta.id}/verificar`, { method: "POST", headers, body: "{}" }).then((r) => r.json()).catch(() => ({}))));
            const terminou = situacoes.find((s) => ["CONCLUIDA", "ERRO", "EXPIRADA"].includes(s.situacao));
            if (terminou) return aoConcluir(terminou);
            const atual = await fetch(`${api_url}/credito_ibscbs/estado`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            acompanhar(atual || estado);
        }, espera * 1000);
    };
}

const SITUACAO = { PENDENTE: ["Na fila", "badge-info"], EM_PROCESSAMENTO: ["Em preparo", "badge-info"], CONCLUIDA: ["Concluída", "badge-success"], ERRO: ["Com erro", "badge-danger"], EXPIRADA: ["Expirada", "badge-secondary"] };

export async function abrirHistorico() {
    const $m = janela("Buscas e importações", "As últimas 30 consultas à Receita e os arquivos do IBS", "modal-lg");
    const r = await api_requisicao("GET", "/credito_ibscbs/buscas");
    if (!r.ok) { falhou($m, r); return; }
    $m.find(".modal-body").html(r.dados.data.length ? r.dados.data.map((l) => {
        const [texto, cor] = SITUACAO[l.situacao] || [l.situacao, "badge-light border"];
        const origem = l.tipo === "ARQUIVO" ? escapar(l.arquivo || "Arquivo") : `Busca na Receita${l.origem === "AUTOMATICA" ? " (automática)" : ""}${l.ambiente === "PRODUCAO_RESTRITA" ? " · ambiente de testes" : ""}`;
        return `<div class="border rounded p-2 mb-2"><div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><span><strong>${l.tributo}</strong> · ${origem}</span><span class="badge ${cor} align-self-center">${texto}</span></div>
            <div class="grid-subtitulo">${dataBr(l.solicitada_em)}${l.usuario ? ` · ${escapar(l.usuario)}` : ""}${l.situacao === "CONCLUIDA" ? ` · ${l.documentos} documento${Number(l.documentos) === 1 ? "" : "s"}` : ""}${l.cobre_de ? ` · cobre notas de ${dataBr(l.cobre_de)} a ${dataBr(l.cobre_ate)}` : ""}</div>
            ${l.mensagem ? `<div class="small text-danger">${escapar(l.mensagem)}</div>` : ""}</div>`;
    }).join("") : '<p class="text-muted mb-0">Nenhuma busca ou importação até agora.</p>');
}
