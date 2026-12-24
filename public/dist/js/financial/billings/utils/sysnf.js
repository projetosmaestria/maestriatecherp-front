import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { SITUACOES_NFE } from "./listagem.js";
import { cancelarFaturamento } from "./alteracoes.js";
import { abrirSituacaoSefaz } from "./situacao_sefaz.js";
import { baixarXml, enviarEmail } from "./nota_fiscal.js";

/*
 * Gerenciador de faturamentos > visualização > card "Documento fiscal" (NF-e, NFC-e e NFS-e pelo SysNF).
 * O card só aparece quando a empresa emite aquele documento pelo SysNF (GET /sysnf/faturamento/:id). A emissão é o botão
 * "Transmitir" da barra (POST /faturamentos/transmitir, que a API encaminha ao SysNF); aqui ficam conferir o cadastro, consultar
 * a SEFAZ, ver se ela está no ar (./situacao_sefaz.js), imprimir, baixar o XML, enviar por e-mail, cancelar (033.03, pelo cancelamento do faturamento) e carta de correção. API:
 * api/docs/sysnf/nfe.md e nfse.md (permissão 033.20).
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ROTULO_PDF = { nfe: "Imprimir DANFE", nfce: "Imprimir DANFCE", nfse: "Imprimir DANFSE" };
const AMBIENTES = { 1: '<span class="badge badge-danger" title="Documento com valor fiscal">Produção</span>', 2: '<span class="badge badge-info">Homologação</span>' };

// Em que situação (cad_nf.SITUACAO_*) cada ação faz sentido e para quais documentos
const ACOES = {
    previa: { situacoes: ["N", "R"], tipos: ["nfe", "nfce", "nfse"] },
    consultar: { situacoes: ["R", "T", "P", "A", "D", "C"], tipos: ["nfe", "nfce", "nfse"] },
    sefaz: { situacoes: ["N", "R", "T", "P"], tipos: ["nfe", "nfce"] },
    pdf: { situacoes: ["A", "C"], tipos: ["nfe", "nfce", "nfse"] },
    xml: { situacoes: ["A", "C", "D"], tipos: ["nfe", "nfce", "nfse"] },
    email: { situacoes: ["A"], tipos: ["nfe", "nfce", "nfse"] },
    cce: { situacoes: ["A"], tipos: ["nfe"] },
    cancelar: { situacoes: ["A"], tipos: ["nfe", "nfce", "nfse"] },
};

let doc = null;
let codigoAtual = null;

const caminho = (acao) => `/sysnf/${doc.tipo}/${codigoAtual}/${acao}`;
const avisoSemPermissao = (el) => el.attr("data-sem-permissao"); // o template mostra o aviso no clique

function desenhar() {
    const card = $("#card_sysnf");
    if (!doc || !doc.usa_sysnf) {
        card.addClass("d-none");
        return;
    }
    card.removeClass("d-none");
    const s = SITUACOES_NFE[doc.situacao] || { texto: doc.situacao || "—", cor: "light border" };
    $("#sysnf_nome").text(doc.nome);
    $("#sysnf_selos").html(`<span class="badge badge-${s.cor}">${escapar(s.texto)}</span> ${doc.ambiente ? AMBIENTES[doc.ambiente] || "" : ""}`);

    const linhas = [];
    const par = (rotulo, valor) => { if (valor) linhas.push(`<dt class="col-sm-3 font-weight-normal text-muted">${escapar(rotulo)}</dt><dd class="col-sm-9 mb-1">${valor}</dd>`); };
    par("Número", doc.numero ? escapar(doc.numero) : "");
    par(doc.tipo === "nfse" ? "Código de verificação" : "Chave de acesso", doc.chave_acesso ? `<span class="text-monospace small">${escapar(doc.chave_acesso)}</span>` : "");
    par("Protocolo", escapar(doc.protocolo));
    par("Último retorno", escapar(doc.motivo));
    $("#sysnf_dados").html(linhas.join("") || '<dd class="col-12 text-muted mb-1">Ainda não transmitida.</dd>');

    const alerta = {
        T: "Emissão em andamento: o SysNF ainda não respondeu. Aguarde e use \"Consultar na SEFAZ\" para atualizar. Não transmita de novo.",
        P: "Sem resposta conclusiva do SysNF. A nota NÃO é reenviada sozinha: use \"Consultar na SEFAZ\" para confirmar se foi autorizada antes de qualquer outra ação.",
        R: "Nota rejeitada. Corrija o que o último retorno aponta e transmita de novo (use \"Conferir o cadastro\" antes).",
        D: "Nota denegada pela SEFAZ: não pode ser emitida de novo com este número.",
    }[doc.situacao] || "";
    $("#sysnf_alerta").toggleClass("d-none", !alerta).text(alerta);

    $("#sysnf_rotulo_pdf").text(ROTULO_PDF[doc.tipo] || "Imprimir");
    $("#sysnf_acoes [data-sysnf]").each(function () {
        const regra = ACOES[$(this).data("sysnf")];
        $(this).toggleClass("d-none", !(regra && regra.situacoes.includes(doc.situacao) && regra.tipos.includes(doc.tipo)));
    });
}

/** Lê a situação fiscal do faturamento e desenha o card; devolve o documento (ou null se não é documento do SysNF). */
export async function atualizarSysnf(codigo) {
    codigoAtual = codigo;
    const r = await api_requisicao("GET", `/sysnf/faturamento/${codigo}`);
    doc = r.ok && r.dados ? r.dados : null;
    desenhar();
    return doc && doc.usa_sysnf ? doc : null;
}

function aoMudar() {
    // A tela recarrega a nota (cabeçalho, selos, botão Transmitir, histórico) e o card junto
    document.dispatchEvent(new CustomEvent("faturamento-alterado", { detail: { codigo: codigoAtual } }));
}

async function conferir() {
    const r = await api_requisicao("GET", caminho("previa"));
    if (!r.ok) return avisarErroApi(r, "Não foi possível conferir o cadastro");
    const d = r.dados || {};
    if (d.pronto) {
        const total = d.totais && d.totais.total !== undefined ? ` Total da nota: ${escapar(d.totais.total)}.` : "";
        return Swal.fire({ icon: "success", title: "Cadastro conferido", html: `A nota está pronta para transmitir.${total}<br><small class="text-muted">Ambiente: ${d.ambiente === "producao" ? "<b>produção</b> (documento com valor fiscal)" : "homologação"}.</small>`, confirmButtonText: "Entendi" });
    }
    const erros = (d.erros || []).map((e) => `<li>${escapar(e)}</li>`).join("");
    return Swal.fire({ icon: "warning", title: "Corrija antes de transmitir", html: `<ul style="text-align:left;margin:0">${erros}</ul>`, confirmButtonText: "Entendi" });
}

async function consultar() {
    const r = await api_requisicao("POST", caminho("consultar"), {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar a SEFAZ");
    const d = r.dados || {};
    toastr[d.atualizado ? "success" : "info"](d.mensagem || (d.atualizado ? "Situação atualizada." : "Sem mudança na situação."));
    aoMudar();
    return null;
}

async function pedirTexto({ titulo, rotulo, minimo, maximo, confirmar, cor }) {
    const r = await Swal.fire({
        icon: "warning", title: titulo, input: "textarea", inputLabel: rotulo, inputAttributes: { maxlength: maximo, rows: 4 },
        showCancelButton: true, confirmButtonText: confirmar, cancelButtonText: "Voltar", confirmButtonColor: cor,
        inputValidator: (v) => (String(v || "").trim().length < minimo ? `Escreva pelo menos ${minimo} caracteres.` : null),
    });
    return r.isConfirmed ? String(r.value).trim() : null;
}

// Cancelar: desde 20/12/2026 pelo cancelamento do faturamento (033.03), que cancela no órgão pelo SysNF e desfaz no Maestria ERP
// (estoque, títulos, pedido), em vez de só marcar o documento como cancelado
async function cancelar() {
    await cancelarFaturamento(codigoAtual, aoMudar);
    return null;
}

async function cartaDeCorrecao() {
    const correcao = await pedirTexto({
        titulo: "Carta de correção", rotulo: "Texto da correção (15 a 1000 caracteres). Não corrige valores, impostos, dados do destinatário nem datas.",
        minimo: 15, maximo: 1000, confirmar: "Enviar à SEFAZ", cor: "#1e1d3f",
    });
    if (correcao === null) return null;
    const r = await api_requisicao("POST", caminho("cce"), { correcao });
    if (!r.ok) return avisarErroApi(r, "Não foi possível enviar a carta de correção");
    toastr.success(`Carta de correção ${r.dados && r.dados.sequencia ? "nº " + r.dados.sequencia + " " : ""}registrada.`);
    aoMudar();
    return null;
}

/** PDF e XML saem como arquivo: busca com os cabeçalhos da API e abre/baixa pelo navegador. */
async function arquivo(acao) {
    const rota = acao === "pdf" && doc.tipo === "nfse" ? "danfse" : acao;
    try {
        const resposta = await fetch(`${api_url}${caminho(rota)}`, { headers: { "token-api-sax": headers["token-api-sax"], "x-access-token": headers["x-access-token"] } });
        if (!resposta.ok) {
            let dados = {};
            try { dados = await resposta.json(); } catch (e) { /* sem corpo JSON */ }
            return avisarErroApi({ ok: false, status: resposta.status, dados, mensagem: dados.message || "" }, acao === "pdf" ? "Não foi possível gerar a impressão" : "Não foi possível baixar o XML");
        }
        const url = URL.createObjectURL(await resposta.blob());
        if (acao === "pdf") {
            window.open(url, "_blank", "noopener");
        } else {
            const nome = ((resposta.headers.get("Content-Disposition") || "").match(/filename="?([^";]+)"?/) || [])[1] || `${doc.nome}-${codigoAtual}.xml`;
            const link = document.createElement("a");
            link.href = url;
            link.download = nome;
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
        toastr.error("Não foi possível concluir agora. Tente novamente.");
    }
    return null;
}

/** Liga os botões do card (uma vez). O código do faturamento vem de atualizarSysnf(). */
export function ligarSysnf() {
    $("#sysnf_acoes").on("click", "[data-sysnf]", async function () {
        if (avisoSemPermissao($(this)) || !doc) return;
        const acao = $(this).data("sysnf");
        const botao = $(this).prop("disabled", true);
        try {
            if (acao === "previa") await conferir();
            else if (acao === "consultar") await consultar();
            else if (acao === "sefaz") await abrirSituacaoSefaz(doc.filial);
            else if (acao === "cancelar") await cancelar();
            else if (acao === "cce") await cartaDeCorrecao();
            else if (acao === "email") await enviarEmail(codigoAtual);
            else if (acao === "xml" && doc.tipo === "nfse") await baixarXml(codigoAtual);
            else await arquivo(acao);
        } finally {
            botao.prop("disabled", false);
        }
    });
}
