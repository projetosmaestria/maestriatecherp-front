import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { lancarCte } from "./lancar_cte.js";

/*
 * Ações dos documentos fiscais recebidos (menu "Mais ações" da linha, da prévia e manifestação em lote):
 *   NF-e: ciência, confirmação, desconhecimento, operação não realizada (justificativa 15 a 255);
 *   CT-e: prestação do serviço em desacordo (justificativa 15 a 255);
 *   XML completo (pede a ciência antes, quando a nota ainda não tem: a ciência obriga a uma manifestação conclusiva),
 *   baixar XML, DANFE, abrir a nota lançada e "Lançar a entrada" (NF-e: tela da nota de entrada; CT-e: lancar_cte.js).
 * Sem a permissão (data-aviso-manifestar e data-aviso-lancar na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export const EVENTOS = {
    ciencia: { rotulo: "Ciência da operação", icone: "fa-eye", tipo: "NFE", justificativa: false },
    confirmacao: { rotulo: "Confirmação da operação", icone: "fa-check-circle", tipo: "NFE", justificativa: false },
    desconhecimento: { rotulo: "Desconhecimento da operação", icone: "fa-question-circle", tipo: "NFE", justificativa: false },
    nao_realizada: { rotulo: "Operação não realizada", icone: "fa-ban", tipo: "NFE", justificativa: true },
    desacordo: { rotulo: "Prestação do serviço em desacordo", icone: "fa-truck-loading", tipo: "CTE", justificativa: true },
};

// Empresas processadas pelo Maestria ERP (as demais manifestam e baixam o XML pelo desktop); null = ainda não carregado
let empresasWeb = null;
export function definirEmpresasWeb(lista) { empresasWeb = new Set(lista.map(Number)); }
const MOTIVO_DESKTOP = "Esta empresa é processada pelo SAX desktop: manifeste e baixe o XML por lá (ou mude em Certificado digital).";
const daWeb = (r) => (r.empresa_web !== undefined ? !!r.empresa_web : empresasWeb === null || empresasWeb.has(Number(r.empresa)));

/** Motivo de o evento não valer para o documento ('' = pode). Mesmas regras da API (services/fiscal/dfe/regras.js). */
export function motivoIndisponivel(r, evento) {
    const def = EVENTOS[evento];
    if (!def || def.tipo !== r.tipo) return `Não vale para ${r.tipo === "CTE" ? "CT-e" : "NF-e"}.`;
    if (!daWeb(r)) return MOTIVO_DESKTOP;
    // Motivo calculado pela API (inclui o prazo que a SEFAZ confere: ciência em 10 dias, conclusivas em 90/180, desacordo em 45)
    if (r.bloqueios && r.bloqueios[evento] !== undefined) return r.bloqueios[evento] || "";
    if (r.situacao === "C") return "O documento foi cancelado pelo emitente.";
    if (r.situacao === "D") return "O uso do documento foi denegado.";
    const sit = Number(r.situacao_manifesto) || 0;
    if (r.tipo === "CTE") return sit === 0 ? "" : `O CT-e já está "${r.manifesto_rotulo}".`;
    if (evento === "ciencia") return sit === 0 ? "" : `A NF-e já está "${r.manifesto_rotulo}": a ciência só vale para nota sem manifestação.`;
    return sit === 0 || sit === 2 ? "" : `A NF-e já tem a manifestação conclusiva "${r.manifesto_rotulo}".`;
}

/** Motivo de não haver DANFE / XML para baixar ('' = há). Vem da API; sem a informação, deixa tentar. */
export const motivoSemDanfe = (r) => (r.tipo !== "NFE" ? "" : r.motivo_sem_danfe || "");
export const motivoSemXml = (r) => r.motivo_sem_xml || "";

/** Motivo de o documento não poder ser lançado ('' = pode). Calculado pela API (cancelado, já lançado, sem o XML completo...). */
export const motivoSemLancar = (r) => r.motivo_sem_lancar || "";

export function menuAcoes(r) {
    const eventos = Object.entries(EVENTOS).filter(([, d]) => d.tipo === r.tipo)
        .map(([chave, d]) => [chave, d.icone, d.rotulo, { permissao: "manifestar", indisponivel: motivoIndisponivel(r, chave) }]);
    const documento = [
        ["previa", "fa-columns", "Ver prévia"],
        ...(r.tipo === "NFE" ? [["xml_completo", "fa-cloud-download-alt", "Baixar o XML completo da SEFAZ", { indisponivel: daWeb(r) ? "" : MOTIVO_DESKTOP }], ["danfe", "fa-file-pdf", "DANFE", { indisponivel: motivoSemDanfe(r) }]] : []),
        ["xml", "fa-file-code", "Baixar XML", { indisponivel: motivoSemXml(r) }],
    ];
    const lancamento = r.nota_lancada ? [["nota", "fa-file-invoice", "Abrir a nota lançada"]] : [["lancar", "fa-file-import", r.tipo === "CTE" ? "Lançar o frete" : "Lançar a entrada", { indisponivel: motivoSemLancar(r) }]];
    return itensMenu([["Manifestação", eventos], ["Documento", documento], ["Lançamento", lancamento]], { atributo: "acao-dfe", codigo: r.id });
}

/** Justificativa (15 a 255) com contador. Devolve o texto ou null (cancelou). */
async function pedirJustificativa(titulo, explicacao) {
    const r = await Swal.fire({
        icon: "question", title: titulo, input: "textarea", inputLabel: explicacao, inputPlaceholder: "Escreva o motivo (de 15 a 255 caracteres)",
        inputAttributes: { maxlength: 255, "aria-label": "Justificativa" }, showCancelButton: true, confirmButtonText: "Enviar à SEFAZ", cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
        didOpen: () => {
            const campo = Swal.getInput();
            const contador = $('<div class="small text-muted text-right mt-1"></div>').insertAfter(campo);
            const atualizar = () => contador.text(`${campo.value.trim().length} de 255 caracteres (mínimo 15)`);
            campo.addEventListener("input", atualizar);
            atualizar();
        },
        preConfirm: (v) => {
            const t = String(v || "").replace(/\s+/g, " ").trim();
            if (t.length < 15 || t.length > 255) { Swal.showValidationMessage(`A justificativa precisa ter de 15 a 255 caracteres (hoje com ${t.length}).`); return false; }
            return t;
        },
    });
    return r.isConfirmed ? r.value : null;
}

const TEXTO_CIENCIA = "A ciência da operação libera o XML completo da nota, mas obriga a empresa a registrar a manifestação conclusiva (confirmação, desconhecimento ou operação não realizada) dentro do prazo: 90 dias da autorização da nota, ou o prazo reduzido das empresas obrigadas à manifestação. A ciência só é aceita pela SEFAZ até 10 dias da autorização.";

function resumoResultados(r) {
    const linhas = r.resultados.map((x) => `<li class="${x.ok ? "text-success" : "text-danger"}"><i class="fas ${x.ok ? "fa-check" : "fa-times"} mr-1"></i><span class="text-monospace small">${escapar(String(x.chave).slice(25, 34).replace(/^0+/, ""))}</span> — ${escapar(x.mensagem)}</li>`).join("");
    return Swal.fire({
        icon: r.recusados ? (r.registrados ? "warning" : "error") : "success",
        title: `${r.rotulo}: ${r.registrados} de ${r.resultados.length} registrada${r.resultados.length === 1 ? "" : "s"}`,
        html: `<ul class="text-left list-unstyled small mb-0">${linhas}</ul>`, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi",
    });
}

/** Envia o evento para os documentos (todos da mesma empresa). Devolve true quando registrou algum. */
export async function manifestar(docs, evento) {
    const aviso = avisoPermissao("manifestar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return false; }
    const def = EVENTOS[evento];
    const aptos = docs.filter((d) => !motivoIndisponivel(d, evento));
    if (!aptos.length) {
        Swal.fire({ icon: "info", title: def.rotulo, text: docs.length === 1 ? motivoIndisponivel(docs[0], evento) : "Nenhum dos documentos selecionados aceita esta manifestação." });
        return false;
    }
    if (new Set(aptos.map((d) => d.empresa)).size > 1) {
        Swal.fire({ icon: "warning", title: def.rotulo, text: "Selecione documentos de uma empresa só por vez (cada empresa usa o próprio certificado digital)." });
        return false;
    }
    const quais = aptos.length === 1 ? `o documento nº ${escapar(aptos[0].numero)} de ${escapar(aptos[0].emitente)}` : `${aptos.length} documentos`;
    const fora = docs.length - aptos.length;
    let justificativa = "";
    if (def.justificativa) {
        justificativa = await pedirJustificativa(def.rotulo, `Motivo para ${quais}. Ele vai para a SEFAZ e fica no histórico.`);
        if (justificativa === null) return false;
    } else {
        const extra = evento === "ciencia" ? `<p class="small text-muted mt-2 mb-0">${TEXTO_CIENCIA}</p>` : evento === "desconhecimento" ? '<p class="small text-muted mt-2 mb-0">Use quando a empresa não reconhece a operação (nota emitida contra ela por engano ou fraude).</p>' : "";
        const ok = await Swal.fire({
            icon: "question", title: def.rotulo, html: `Registrar "${def.rotulo}" na SEFAZ para ${quais}?${fora ? `<p class="small mt-2 mb-0">${fora} selecionado(s) não aceitam esta manifestação e ficam de fora.</p>` : ""}${extra}`,
            showCancelButton: true, confirmButtonText: "Enviar à SEFAZ", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return false;
    }
    const r = await api_requisicao("POST", "/dfe/documentos/manifestar", { ids: aptos.map((d) => d.id), evento, justificativa });
    if (!r.ok) { avisarErroApi(r, "Não foi possível manifestar"); return false; }
    await resumoResultados(r.dados);
    return r.dados.registrados > 0;
}

/** Baixa o XML completo da NF-e (com a ciência antes, se o usuário aceitar). Devolve true quando gravou algo. */
export async function xmlCompleto(d) {
    let r = await api_requisicao("POST", `/dfe/documentos/${d.id}/xml_completo`, {});
    if (!r.ok && r.status === 409 && r.dados && r.dados.ciencia_vencida) {
        // A SEFAZ não aceita a ciência depois de 10 dias da autorização: o XML só sai depois de uma manifestação conclusiva
        Swal.fire({ icon: "info", title: "Prazo da ciência vencido", html: `${escapar(r.mensagem)}<p class="small text-muted mt-2 mb-0">Use <b>Mais ações &gt; Confirmação da operação</b> se a mercadoria ou o serviço foi recebido; depois baixe o XML completo.</p>`, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
        return false;
    }
    if (!r.ok && r.status === 409 && r.dados && r.dados.precisa_ciencia) {
        const aviso = avisoPermissao("manifestar");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: `Para baixar o XML completo é preciso registrar a ciência da operação.<br><br>${aviso}`, confirmButtonColor: "#06afa8" }); return false; }
        const ok = await Swal.fire({
            icon: "warning", title: "Registrar a ciência da operação?",
            html: `A SEFAZ só libera o XML completo depois da ciência ou da confirmação da operação.<p class="small text-muted mt-2 mb-0">${TEXTO_CIENCIA}</p>`,
            showCancelButton: true, confirmButtonText: "Registrar a ciência e baixar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return false;
        r = await api_requisicao("POST", `/dfe/documentos/${d.id}/xml_completo`, { ciencia: true });
    }
    if (!r.ok) { avisarErroApi(r, "Não foi possível baixar o XML completo"); return false; }
    toastr["success"](r.dados.message, "XML completo");
    window.open(`${base()}/sales/received_documents/xml/${d.id}`, "_blank");
    return true;
}

/** NF-e: abre a nota de entrada com o XML do documento. CT-e: janela "Lançar o frete" (um ou vários). */
export async function lancarEntrada(docs, aoConcluir) {
    const aviso = avisoPermissao("lancar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
    const aptos = docs.filter((d) => !motivoSemLancar(d));
    if (!aptos.length) {
        Swal.fire({ icon: "info", title: "Lançar a entrada", text: docs.length === 1 ? motivoSemLancar(docs[0]) : "Nenhum dos documentos selecionados pode ser lançado.", confirmButtonText: "Entendi" });
        return;
    }
    if (docs.length === 1 && aptos[0].tipo === "NFE") {
        location.href = `${base()}/financial/billings/entry_note?${new URLSearchParams({ documento: aptos[0].id, empresa: aptos[0].empresa })}`;
        return;
    }
    const ctes = aptos.filter((d) => d.tipo === "CTE");
    if (!ctes.length) {
        Swal.fire({ icon: "info", title: "Lançar CT-e", text: "O lançamento de vários de uma vez vale só para CT-e. A NF-e é lançada uma por vez, em Mais ações > Lançar a entrada.", confirmButtonText: "Entendi" });
        return;
    }
    if (new Set(ctes.map((d) => Number(d.empresa))).size > 1) {
        Swal.fire({ icon: "warning", title: "Lançar CT-e", text: "Selecione CT-e de uma empresa só por vez.", confirmButtonText: "Entendi" });
        return;
    }
    if (ctes.length < docs.length) toastr["info"](`${docs.length - ctes.length} selecionado(s) ficam de fora: NF-e, já lançados, cancelados ou sem XML.`);
    await lancarCte(ctes, aoConcluir);
}

/** Liga os cliques do menu. registro(id) devolve a linha; abrirPrevia(id); aoConcluir() depois de gravar. */
export function ligarAcoes({ registro = () => null, abrirPrevia = () => {}, aoConcluir = () => {} }) {
    $(document).on("click", "[data-acao-dfe]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-dfe");
        const id = String($(this).data("codigo"));
        const d = registro(id);
        if (!d) return;
        if (EVENTOS[acao]) { if (await manifestar([d], acao)) aoConcluir(); return; }
        switch (acao) {
            case "previa": abrirPrevia(id); return;
            case "xml_completo": if (await xmlCompleto(d)) aoConcluir(); return;
            case "xml": window.open(`${base()}/sales/received_documents/xml/${id}`, "_blank"); return;
            case "danfe": window.open(`${base()}/sales/received_documents/danfe/${id}`, "_blank"); return;
            case "nota": location.href = `${base()}/financial/billings/view/${d.nota_lancada}`; return;
            case "lancar": lancarEntrada([d], aoConcluir); return;
            default:
        }
    });
}
