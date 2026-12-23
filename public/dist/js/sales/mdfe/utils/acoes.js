import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, itensMenu } from "../../../helpers/acoes_registro.js";
import { abrirTransmissao, urlAlterar, urlDamdfe } from "./transmissao.js";
import { abrirCancelamento, abrirEncerramento, abrirEncerramentoXml } from "./eventos.js";
import { recuperarXml } from "./recuperar_xml.js";

/*
 * Ações do MDF-e na lista ("Mais ações") e na tela do registro: transmitir, consultar na SEFAZ, encerrar e baixar o XML
 * (033.20), cancelar (033.03) e DAMDFE (033.02), como o menu do Gerenciador de MDF-e do desktop. O que cada MDF-e aceita
 * vem da API (pode_transmitir, pode_consultar_sefaz, pode_encerrar, pode_cancelar, pode_damdfe). Sem a permissão a ação
 * aparece e o clique mostra o caminho (data-aviso-transmitir, data-aviso-cancelar e data-aviso-damdfe na .tela). A janela
 * de transmissão fica em transmissao.js; as de encerrar e cancelar, em eventos.js; a de recuperar o XML, em recuperar_xml.js.
 */

/** `cancelada` vem 'S'/'N' na lista e booleano no detalhe. */
const cancelado = (m) => m.situacao === "C" || m.cancelada === true || m.cancelada === "S";

/** Por que o MDF-e não pode ser transmitido agora; vazio quando pode. */
export function motivoSemTransmitir(m) {
    if (m.pode_transmitir) return "";
    if (cancelado(m)) return "Este MDF-e está cancelado.";
    if (m.situacao === "A" || m.situacao === "E") return `Este MDF-e já foi autorizado${m.situacao === "E" ? " e encerrado" : ""}.`;
    if (m.situacao === "D") return "Este MDF-e foi denegado pela SEFAZ.";
    if (m.situacao === "T") return 'Este MDF-e está em transmissão. Aguarde e, se ele continuar assim, use "Consultar na SEFAZ".';
    if (m.situacao === "P") return 'Este MDF-e ficou pendente, sem resposta conclusiva. Não transmita de novo: use "Consultar na SEFAZ" para saber se ele foi autorizado.';
    return "Este MDF-e não pode ser transmitido pelo Maestria ERP. Confira se a empresa emite MDF-e pelo SysNF (Empresas > Parâmetros da empresa > Documentos fiscais) e se o tipo de transporte é o rodoviário.";
}

/** Por que o MDF-e não pode ser encerrado ou cancelado agora (`verbo`); vazio quando pode. */
function motivoSemEvento(m, pode, verbo) {
    if (pode) return "";
    if (cancelado(m)) return "Este MDF-e está cancelado.";
    if (m.situacao === "E") return `Este MDF-e já foi encerrado${verbo === "cancelado" ? " e não pode mais ser cancelado" : ""}.`;
    if (m.situacao === "P" || m.situacao === "T") return 'Este MDF-e ainda não tem a autorização confirmada. Use "Consultar na SEFAZ" antes.';
    if (m.situacao !== "A") return `Só o MDF-e autorizado pode ser ${verbo}.`;
    return `Este MDF-e não pode ser ${verbo} pelo Maestria ERP. Confira se ele tem a chave de acesso e se a empresa emite MDF-e pelo SysNF (Empresas > Parâmetros da empresa > Documentos fiscais).`;
}

const itemPermitido = (pode, motivo) => (pode ? {} : { indisponivel: motivo });
const itensEventos = (m) => [
    ["encerrar", "fa-flag-checkered", "Encerrar MDF-e", { permissao: "transmitir", ...itemPermitido(m.pode_encerrar, motivoSemEvento(m, m.pode_encerrar, "encerrado")) }],
    ["cancelar", "fa-ban", "Cancelar MDF-e", itemPermitido(m.pode_cancelar, motivoSemEvento(m, m.pode_cancelar, "cancelado"))],
];

const itemRecuperar = (m) => ["recuperar_xml", "fa-file-import", "Recuperar XML", { permissao: "transmitir",
    ...itemPermitido(m.pode_recuperar_xml ?? ["A", "E", "C", "D"].includes(m.situacao), "Só há XML autorizado depois da resposta da SEFAZ.") }];

/** "Mais ações" da tela do MDF-e: o que não tem botão próprio no cabeçalho. */
export const menuEventos = (m, codigo) => itensMenu([["SEFAZ", itensEventos(m)], ["Documento", [itemRecuperar(m)]]], { atributo: "acao-mdfe", codigo });

/** Itens do "Mais ações" da linha e da prévia (que diz em `xml` o que está guardado). */
export function menuAcoes(m) {
    const autorizado = m.pode_baixar_xml ?? ["A", "E", "C", "D"].includes(m.situacao);
    const temXml = m.xml ? m.xml.autorizado : autorizado;
    const semChave = "Este MDF-e ainda não tem chave de acesso para consultar, ou a empresa não emite MDF-e pelo SysNF.";
    const semDamdfe = "O DAMDFE só pode ser impresso depois que o MDF-e é autorizado.";
    const semXml = m.xml && autorizado ? 'O XML não está guardado no Maestria ERP. Use "Recuperar XML".' : "Só há XML depois que o MDF-e é autorizado.";
    const se = itemPermitido;
    return itensMenu([
        ["Cadastro", m.pode_excluir ? [["alterar", "fa-pen", "Alterar"]] : []],
        ["SEFAZ", [
            ["transmitir", "fa-paper-plane", "Transmitir para a SEFAZ", se(m.pode_transmitir, motivoSemTransmitir(m))],
            ["consultar", "fa-sync-alt", "Consultar na SEFAZ", { permissao: "transmitir", ...se(m.pode_consultar_sefaz, semChave) }],
            ...itensEventos(m),
        ]],
        ["Documento", [
            ["damdfe", "fa-file-pdf", "Imprimir DAMDFE", se(m.pode_damdfe, semDamdfe)],
            ["xml", "fa-file-code", "Baixar XML", { permissao: "transmitir", ...se(temXml, semXml) }],
            itemRecuperar(m),
        ]],
    ], { atributo: "acao-mdfe", codigo: m.codigo });
}

/** Mostra o aviso de permissão; devolve true quando o usuário não pode. */
function semPermissao(chave) {
    const aviso = avisoPermissao(chave);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
    return Boolean(aviso);
}

/** Erro das ações do SysNF: a API já escreve a mensagem para o usuário (pendente, sem chave, SEFAZ fora do ar). */
function avisarSysnf(r, titulo) {
    const d = r.dados || {};
    if (r.status === 403 || !d.message || ![404, 409, 422, 500, 502, 503, 504].includes(r.status)) return avisarErroApi(r, titulo);
    return Swal.fire({ icon: "warning", title: titulo, text: d.message });
}

// Headers da API para download (sem o Content-Type)
function headersDownload() {
    const h = { ...window.headers };
    delete h["Content-Type"];
    delete h["Access-Control-Allow-Origin"];
    delete h["Access-Control-Allow-Headers"];
    return h;
}

/** Baixa o XML guardado (autorizado ou, com `cancelamento`, o do cancelamento). */
export async function baixarXml(id, cancelamento = false) {
    if (semPermissao("transmitir")) return;
    try {
        const resposta = await fetch(`${window.api_url}/mdfe/${encodeURIComponent(id)}/xml${cancelamento ? "?tipo=cancelamento" : ""}`, { headers: headersDownload() });
        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => null);
            avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: (dados && dados.message) || "" }, "Não foi possível baixar o XML");
            return;
        }
        const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || `mdfe-${id}.xml`;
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

/** `atualizar(id)` recarrega a lista ou o registro depois que a situação pode ter mudado. */
export function criarAcoes({ atualizar }) {
    let consultando = false;

    /** `aoFechar`: a janela de onde a consulta foi aberta volta depois do resultado (ou do encerramento que ele oferece). */
    async function consultarSefaz(id, { aoFechar } = {}) {
        if (consultando || semPermissao("transmitir")) return;
        consultando = true;
        Swal.fire({ title: "Consultando na SEFAZ…", allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
        const r = await api_requisicao("POST", `/mdfe/${encodeURIComponent(id)}/consultar_sefaz`, {}, { silencioso: true });
        consultando = false;
        if (!r.ok) {
            await avisarSysnf(r, "Consultar na SEFAZ");
            if (aoFechar) aoFechar();
            return;
        }
        const d = r.dados || {};
        // Constava encerrado no Maestria ERP, mas continua aberto na SEFAZ: a mensagem é da API e a janela leva ao encerramento
        const reaberto = d.reaberto === true;
        const icone = reaberto ? "warning" : { autorizada: "success", encerrada: "success", cancelada: "info", denegada: "error", nao_consta: "warning" }[d.situacao_sefaz] || "info";
        const liberado = d.atualizado && d.situacao === "R";
        const resposta = Swal.fire({
            icon: icone, title: "Situação na SEFAZ",
            ...(reaberto ? { showCancelButton: true, confirmButtonText: "Encerrar MDF-e", cancelButtonText: "Fechar", returnFocus: false } : {}),
            html: `${escapar(d.mensagem)}${d.motivo ? `<br><span class="small text-muted">${escapar(`${d.cstat ? `${d.cstat} - ` : ""}${d.motivo}`)}</span>` : ""}${d.atualizado ? `<p class="small mt-2 mb-0">O MDF-e foi atualizado no Maestria ERP.${liberado ? " Ele já pode ser transmitido de novo." : ""}</p>` : ""}`,
        });
        if (d.atualizado) atualizar(id);
        const { isConfirmed } = await resposta;
        if (reaberto && isConfirmed) encerrar(id, { aoFechar });
        else if (aoFechar) aoFechar();
    }

    function transmitir(id) {
        if (semPermissao("transmitir")) return;
        abrirTransmissao(id, { atualizar, consultarSefaz, baixarXml, encerrar });
    }

    function damdfe(id) {
        if (semPermissao("damdfe")) return;
        window.open(urlDamdfe(id), "_blank", "noopener");
    }

    function encerrar(id, { aoFechar } = {}) {
        if (!semPermissao("transmitir")) abrirEncerramento(id, { atualizar, consultarSefaz, aoFechar });
    }

    function cancelar(id) {
        if (!semPermissao("cancelar")) abrirCancelamento(id, { atualizar, consultarSefaz });
    }

    function encerrarXml({ aoFechar } = {}) {
        if (!semPermissao("transmitir")) abrirEncerramentoXml({ atualizar, consultarSefaz, aoFechar });
    }

    function recuperar(id) {
        if (!semPermissao("transmitir")) recuperarXml(id, { atualizar, baixarXml });
    }

    const porNome = { alterar: (id) => { location.href = urlAlterar(id); }, transmitir, consultar: consultarSefaz, encerrar, cancelar, damdfe, xml: (id) => baixarXml(id), recuperar_xml: recuperar };
    $(document).on("click", "[data-acao-mdfe]", function (e) {
        e.preventDefault();
        porNome[$(this).attr("data-acao-mdfe")]?.($(this).attr("data-codigo"));
    });
    return { transmitir, consultarSefaz, damdfe, encerrar, encerrarXml };
}
