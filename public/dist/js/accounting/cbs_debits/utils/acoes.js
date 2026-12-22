import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirDarfs } from "../../darf_cbs/darf.js";

/*
 * "Mais ações" da linha e da prévia: o documento no Maestria ERP, o XML autorizado, os créditos do mesmo período e a justificativa
 * da divergência (1060.03, conferida de novo na API).
 */

const ultimoDia = (p) => { const [a, m] = p.split("-").map(Number); return `${p}-${String(new Date(a, m, 0).getDate()).padStart(2, "0")}`; };
const periodoDo = (r) => (r.periodo || String(r.emissao || "").slice(0, 7));

export function menuAcoes(r) {
    const semSax = r.nota || r.cte ? "" : "Este documento só existe na Receita.";
    const justificavel = !["CONFERE", "SEM_CBS", "CANCELADA", "AJUSTE_RECEITA"].includes(r.situacao);
    return itensMenu([
        ["Documento", [
            ["previa", "fa-columns", "Ver prévia"],
            ["nota", "fa-file-invoice", r.cte ? "Abrir o CT-e no Maestria ERP" : "Abrir a nota no Maestria ERP", { indisponivel: semSax }],
            ["xml", "fa-file-code", "Baixar o XML", { indisponivel: semSax || (r.origem_xml === "SEM_XML" ? "O XML autorizado deste documento não está no Maestria ERP." : "") }],
            ["creditos", "fa-percentage", "Ver os créditos do período", { permissao: "creditos", indisponivel: periodoDo(r) ? "" : "Documento sem data de emissão." }],
            ["darfs", "fa-file-invoice-dollar", "DARFs do período", { indisponivel: periodoDo(r) ? "" : "Documento sem data de emissão." }],
        ]],
        ["Divergência", [r.justificado
            ? ["desfazer", "fa-undo", "Desfazer a justificativa", { permissao: "justificar" }]
            : ["justificar", "fa-comment-dots", "Justificar divergência", { permissao: "justificar", indisponivel: justificavel ? "" : "Este documento não tem divergência para justificar." }]]],
    ], { atributo: "acao-debito", codigo: r.id });
}

async function enviar(corpo) {
    const r = await api_requisicao("POST", "/debito_cbs/justificar", corpo);
    if (!r.ok) { avisarErroApi(r, "Não foi possível gravar a justificativa"); return false; }
    toastr["success"](r.dados.message);
    return true;
}

/** Justifica a divergência dos documentos (pede o motivo). Devolve true quando gravou. */
export async function justificar(docs) {
    const aviso = avisoPermissao("justificar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return false; }
    const um = docs.length === 1 ? docs[0] : null;
    const r = await Swal.fire({
        title: "Justificar divergência", input: "textarea", inputPlaceholder: "Ex.: nota complementar emitida no dia seguinte; a Receita juntou as duas", inputAttributes: { maxlength: 255, "aria-label": "Justificativa" },
        inputLabel: um ? `${um.modelo_rotulo || "Documento"} ${um.numero}${um.destinatario ? ` de ${um.destinatario}` : ""} · ${um.situacao_rotulo}` : `Justificativa para os ${docs.length} documentos`,
        footer: '<span class="small text-muted">O documento sai das pendências, mas a situação continua visível. Se a situação mudar numa próxima busca, ele volta às pendências. Nada muda na Receita.</span>',
        showCancelButton: true, confirmButtonText: "Justificar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        preConfirm: (v) => { const t = String(v || "").trim(); if (t.length < 5) { Swal.showValidationMessage("Informe a justificativa (pelo menos 5 letras)."); return false; } return t; },
    });
    return r.isConfirmed ? enviar({ ids: docs.map((d) => d.id), justificar: true, justificativa: r.value }) : false;
}

async function desfazer(d) {
    const r = await Swal.fire({
        icon: "question", title: "Desfazer a justificativa?", html: `O documento ${escapar(d.numero)} volta às pendências.<p class="small text-muted mt-2 mb-0">Justificativa atual: ${escapar(d.justificativa)}</p>`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed && enviar({ ids: [d.id], justificar: false });
}

// Headers da API para download (sem o Content-Type)
function headersDownload() {
    const h = { ...window.headers };
    delete h["Content-Type"];
    delete h["Access-Control-Allow-Origin"];
    delete h["Access-Control-Allow-Headers"];
    return h;
}

async function baixarXml(d) {
    try {
        const resposta = await fetch(`${window.api_url}/debito_cbs/${encodeURIComponent(d.id)}/xml`, { headers: headersDownload() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível baixar o XML");
        }
        const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `documento-${d.chave || d.id}.xml`;
        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = nome;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
        toastr["error"]("Não foi possível baixar o XML agora. Tente novamente.");
    }
}

/** Créditos de CBS do mesmo período de apuração (tela Créditos de CBS/IBS, já filtrada). */
export function abrirCreditos(periodo) {
    try {
        sessionStorage.setItem("creditos_ibscbs_filtros", JSON.stringify({ texto: "", tributo: "CBS", empresa: "", situacao: "", de: `${periodo}-01`, ate: ultimoDia(periodo) }));
        sessionStorage.removeItem("creditos_ibscbs_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/accounting/ibs_cbs_credits`;
}

function abrirNoSax(d) {
    if (d.nota) { location.href = `${base()}/financial/billings/view/${d.nota}`; return; }
    try {
        sessionStorage.setItem("consulta_cte_filtros", JSON.stringify({ texto: String(d.numero), empresa: "", de: d.emissao, ate: d.emissao, cancelamento: "todas" }));
    } catch (e) { /* armazenamento indisponível */ }
    location.href = `${base()}/general/cte_consultation`;
}

export function ligarAcoes({ registro, abrirPrevia, aoConcluir }) {
    $(document).on("click", "[data-acao-debito]", async function (e) {
        e.preventDefault();
        const id = String($(this).data("codigo"));
        const d = registro(id);
        if (!d) return;
        switch ($(this).data("acao-debito")) {
            case "previa": abrirPrevia(id); return;
            case "nota": abrirNoSax(d); return;
            case "xml": baixarXml(d); return;
            case "creditos": abrirCreditos(periodoDo(d)); return;
            case "darfs": abrirDarfs({ tipo: "CONTRIBUINTE", periodo: periodoDo(d) }); return;
            case "justificar": if (await justificar([d])) aoConcluir(); return;
            case "desfazer": if (await desfazer(d)) aoConcluir(); return;
            default:
        }
    });
}
