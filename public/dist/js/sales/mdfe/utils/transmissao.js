import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { textoOrigem } from "./pagamento.js";
import { abertosHtml } from "./abertos.js";
import { escapar, moeda, qtd, janela, falhou, base } from "../../../helpers/acoes_registro.js";

/*
 * Janela "Transmitir MDF-e": a prévia (GET /mdfe/:id/previa_emissao, que não envia nada) com o ambiente, os dados do
 * manifesto e o que falta acertar; a confirmação; e o resultado de POST /mdfe/:id/transmitir na própria janela.
 * O envio sem resposta conclusiva nunca oferece transmitir de novo: só "Consultar na SEFAZ". Durante o envio os botões
 * ficam travados e a janela não fecha.
 */

// Chave de acesso em grupos de 4 dígitos, como no DAMDFE
export const chaveFormatada = (chave) => String(chave || "").replace(/(\d{4})(?=\d)/g, "$1 ");
export const urlDamdfe = (id) => `${base()}/sales/mdfe/damdfe/${encodeURIComponent(id)}`;
export const urlAlterar = (id) => `${base()}/sales/mdfe/edit/${encodeURIComponent(id)}`;

const AMBIENTES = {
    producao: ["alert-warning", "fa-exclamation-triangle", "Produção", "O MDF-e tem valor fiscal."],
    homologacao: ["alert-info", "fa-flask", "Homologação", "Ambiente de teste da SEFAZ: o MDF-e não tem valor fiscal."],
};

export const lista = (itens) => `<ul class="mb-0 pl-3">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;
export const aviso = (classe, icone, titulo, html) => `<div class="alert ${classe} mb-3" role="alert"><div class="font-weight-bold"><i class="fas ${icone} mr-1"></i>${escapar(titulo)}</div>${html}</div>`;
const local = (l) => (l ? [l.municipio, l.uf].filter(Boolean).join("/") : "");
export const textos = (v) => (Array.isArray(v) ? v.filter((t) => typeof t === "string" && t) : []);

export function ambienteHtml(ambiente) {
    const [classe, icone, nome, texto] = AMBIENTES[ambiente] || ["alert-secondary", "fa-question-circle", ambiente || "não informado", ""];
    return aviso(classe, icone, `Ambiente: ${nome}`, escapar(texto));
}

function dadosHtml(m, previa) {
    const c = m.carga || {};
    const v = m.veiculo || {};
    const p = m.percurso || {};
    const documentos = [c.quantidade_nfe ? `${c.quantidade_nfe} NF-e` : "", c.quantidade_cte ? `${c.quantidade_cte} CT-e` : ""].filter(Boolean).join(" e ") || `${(m.notas || []).length} documento(s)`;
    return `<dl class="row mb-3">${[
        ["Empresa", m.empresa],
        ["Percurso", [local(p.carregamento), ...(p.trajeto || []), local(p.descarregamento)].filter(Boolean).join(" › ")],
        ["Veículo", [v.placa, v.uf].filter(Boolean).join("/") + (m.reboque ? ` + reboque ${m.reboque.placa}` : "")],
        ["Condutores", (m.condutores || []).map((x) => x.nome).join(", ")],
        ["Documentos", documentos],
        ["Carga", [c.produto, c.valor ? moeda(c.valor) : "", c.peso_bruto ? `${qtd(c.peso_bruto)} ${c.unidade_peso || ""}`.trim() : ""].filter(Boolean).join(" · ")],
        ["Pagamento do frete", previa.pagamento_origem === undefined ? "" : textoOrigem(previa.pagamento_origem)],
    ].filter(([, valor]) => valor).map(([rotulo, valor]) => `<dt class="col-sm-3 text-muted font-weight-normal">${rotulo}</dt><dd class="col-sm-9 text-break">${escapar(valor)}</dd>`).join("")}</dl>`;
}

/** O que mostrar para cada resposta da transmissão: { tipo: autorizado | pendente | rejeitado | recusado }. */
function lerResultado(r) {
    const d = r.dados || {};
    if (r.ok) return { tipo: d.situacao === "P" ? "pendente" : "autorizado", mensagem: d.mensagem || "", dados: d };
    const erros = textos(d.erros).filter((e) => e !== d.message);
    const falha = { mensagem: r.mensagem, erros, dados: d };
    if (d.situacao === "P" || d.situacao === "T") return { tipo: "pendente", ...falha };
    // Nada chegou ou o servidor falhou sem dizer a situação: o MDF-e pode ter sido enviado
    if (!d.situacao && !d.codigo && (r.status === 0 || r.status >= 500)) return { tipo: "pendente", ...falha, titulo: "Resultado não confirmado", mensagem: "O servidor não confirmou o resultado da transmissão." };
    return { tipo: d.situacao === "R" || d.situacao === "D" ? "rejeitado" : "recusado", ...falha };
}

function resultadoHtml(res, id) {
    const d = res.dados;
    if (res.tipo === "autorizado") {
        return aviso("alert-success", "fa-check-circle", "MDF-e autorizado", `
            ${d.chave_acesso ? `<div class="small mt-2">Chave de acesso</div><div class="small text-monospace text-break">${escapar(chaveFormatada(d.chave_acesso))}</div>` : ""}
            ${d.protocolo ? `<div class="mt-1">Protocolo ${escapar(d.protocolo)}</div>` : ""}
            ${d.ambiente === "homologacao" ? '<div class="small mt-1">Homologação: sem valor fiscal.</div>' : ""}
            ${d.aviso ? `<div class="small mt-1">${escapar(d.aviso)}</div>` : ""}`)
            + '<p class="small text-muted mb-0">Ao terminar a viagem, encerre o MDF-e em "Mais ações".</p>';
    }
    if (res.tipo === "pendente") {
        return aviso("alert-warning", "fa-hourglass-half", res.titulo || "MDF-e pendente", `${escapar(res.mensagem)}
            <p class="mt-2 mb-0"><b>Não transmita de novo.</b> Use "Consultar na SEFAZ" para saber se ele foi autorizado.</p>`);
    }
    const titulo = res.tipo === "rejeitado" ? (d.situacao === "D" ? "MDF-e denegado pela SEFAZ" : "MDF-e rejeitado") : "O MDF-e não foi transmitido";
    return aviso("alert-danger", "fa-times-circle", titulo, `<div>${escapar(res.mensagem || "Revise os dados e tente novamente.")}</div>${res.erros.length ? lista(res.erros) : ""}`)
        + (d.situacao === "D" ? "" : `<p class="small text-muted mb-0">Acerte o que foi apontado e transmita de novo. <a ${linkPermitido(urlAlterar(id), "alterar")}>Alterar o cadastro</a></p>`);
}

let aberta = false;

/**
 * Janela dos envios para a SEFAZ (transmitir, encerrar, cancelar): uma por vez (null se já há uma aberta).
 * enviar(botao, texto, requisicao) trava os campos, os botões e o fechamento até a resposta. seguir(acao) fecha a janela e abre a
 * próxima etapa; `aoFechar` roda quando o usuário fecha sem seguir (volta para a janela de onde ele veio).
 */
export function janelaEnvio(titulo, { aoFechar } = {}) {
    if (aberta) return null;
    aberta = true;
    let enviando = false;
    let proxima = aoFechar;
    const $m = janela(titulo, "", "modal-lg");
    const $corpo = $m.find(".modal-body");
    const $rodape = $m.find(".modal-footer");
    const travar = (e) => { if (enviando) { e.preventDefault(); e.stopImmediatePropagation(); } };
    const aoSair = (e) => { if (enviando) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", aoSair);
    $m.on("hide.bs.modal", travar).on("hidden.bs.modal", () => { aberta = false; window.removeEventListener("beforeunload", aoSair); if (proxima) setTimeout(proxima); });
    const seguir = (acao) => { proxima = acao; $m.modal("hide"); };
    async function enviar(botao, texto, requisicao) {
        if (enviando) return null;
        enviando = true;
        const $botao = $(botao);
        const rotulo = $botao.html();
        const $travados = $m.find("button, input, select, textarea").not(":disabled").prop("disabled", true);
        $botao.html(`<span class="spinner-border spinner-border-sm mr-1"></span>${texto}`);
        try { return await requisicao(); } finally {
            enviando = false;
            $travados.prop("disabled", false);
            $botao.html(rotulo);
        }
    }
    return { $m, $corpo, $rodape, enviar, seguir, aoFechar, acao: (html) => $rodape.append(html), subtitulo: (texto) => $m.find(".modal-title").next(".grid-subtitulo").text(texto) };
}

export async function abrirTransmissao(id, opcoes) {
    const { atualizar, consultarSefaz, baixarXml, encerrar } = opcoes;
    const j = janelaEnvio("Transmitir MDF-e");
    if (!j) return;
    const { $m, $corpo, acao } = j;
    const botaoConsultar = () => acao('<button type="button" class="btn btn-primary tm-consultar"><i class="fas fa-sync-alt mr-1"></i>Consultar na SEFAZ</button>');
    $m.on("click", ".tm-consultar", () => j.seguir(() => consultarSefaz(id)));
    // Encerra o outro MDF-e e volta para esta janela, com a prévia conferida de novo
    $m.on("click", ".ab-encerrar", function () {
        const outro = $(this).attr("data-codigo");
        j.seguir(() => encerrar(outro, { aoFechar: () => abrirTransmissao(id, opcoes) }));
    });
    $m.on("click", ".tm-xml", () => baixarXml(id));

    const ler = (url) => api_requisicao("GET", `/mdfe/${encodeURIComponent(id)}${url}`, null, { silencioso: true });
    const [p, det] = await Promise.all([ler("/previa_emissao"), ler("")]);
    if (!p.ok || !det.ok) { falhou($m, p.ok ? det : p); return; }
    const m = det.dados;
    const previa = p.dados;
    j.subtitulo(`${m.serie_nome || "MDF-e"} ${m.serie ? `série ${m.serie} ` : ""}nº ${previa.numero || m.numero}${previa.serie && String(previa.serie) !== String(m.serie || "") ? ` · na SEFAZ, série ${previa.serie}` : ""}`);

    const pendencias = textos(previa.pendencias);
    // Avisos orientam e não impedem (ex.: exigências da ANTT para transportador autônomo)
    const avisos = textos(previa.avisos);
    const resumo = ambienteHtml(previa.ambiente) + abertosHtml(previa.abertos) + (avisos.length ? aviso("alert-light border", "fa-info-circle", "Atenção", lista(avisos)) : "") + dadosHtml(m, previa);
    if (!previa.pronto) {
        const doCadastro = !Array.isArray(previa.erros) || previa.erros.length > 0;
        $corpo.html(aviso("alert-danger", "fa-clipboard-list", "Antes de transmitir, acerte:", lista(pendencias.length ? pendencias : ["O MDF-e não pode ser transmitido agora."])) + resumo);
        if (["P", "T"].includes(previa.situacao)) botaoConsultar();
        else if (doCadastro && m.pode_excluir) acao(`<a ${linkPermitido(urlAlterar(id), "alterar")} class="btn btn-primary"><i class="fas fa-pen mr-1"></i>Alterar o cadastro</a>`);
        return;
    }
    $corpo.html(`${resumo}<p class="mb-0">Confira os dados. Depois de autorizado, o MDF-e não pode mais ser alterado.</p>`);
    acao('<button type="button" class="btn btn-primary tm-transmitir"><i class="fas fa-paper-plane mr-1"></i>Transmitir</button>');

    $m.on("click", ".tm-transmitir", async function () {
        const r = await j.enviar(this, "Transmitindo…", () => api_requisicao("POST", `/mdfe/${encodeURIComponent(id)}/transmitir`, {}, { silencioso: true }));
        if (!r) return;
        $(this).remove();
        atualizar(id);
        if (r.status === 401 || r.status === 403) { $m.modal("hide"); avisarErroApi(r, "Transmitir MDF-e"); return; }
        const res = lerResultado(r);
        $corpo.html(resultadoHtml(res, id)).scrollTop(0);
        if (res.tipo === "pendente") botaoConsultar();
        if (res.tipo === "autorizado") {
            acao('<button type="button" class="btn btn-light border tm-xml"><i class="fas fa-file-code mr-1"></i>Baixar XML</button>');
            acao(`<a ${linkPermitido(urlDamdfe(id), "damdfe")} target="_blank" rel="noopener" class="btn btn-primary"><i class="fas fa-file-pdf mr-1"></i>Imprimir DAMDFE</a>`);
        }
    });
}
