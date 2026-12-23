import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, dataBr, falhou, base } from "../../../helpers/acoes_registro.js";
import { ambienteHtml, aviso, chaveFormatada, janelaEnvio, lista, textos } from "./transmissao.js";
import { iniciarSelect2, preencherMunicipios } from "./municipios.js";

/*
 * Eventos do MDF-e (API /mdfe): encerrar (previa_encerramento e encerrar), cancelar (previa_cancelamento e cancelar) e
 * encerrar a partir do XML (encerrar_xml/previa e encerrar_xml), como o Gerenciador de MDF-e do desktop. As regras e os
 * impedimentos vêm da API. Repetir o envio é seguro: o evento já registrado é recuperado, por isso, sem resposta
 * conclusiva, a janela continua aberta para enviar de novo. Tudo o que vem do XML ou da API é escapado.
 */

const MINIMO = 15;
const MAXIMO = 255;
const TAMANHO_XML = 2 * 1024 * 1024;
const TEXTOS = {
    encerramento: { feito: "MDF-e encerrado", recusado: "O MDF-e não foi encerrado", o: "O encerramento" },
    cancelamento: { feito: "MDF-e cancelado", recusado: "O MDF-e não foi cancelado", o: "O cancelamento" },
};

const identificacao = (d) => `${d.serie ? `Série ${d.serie} ` : ""}nº ${d.numero}`;
const dados = (itens) => `<dl class="row mb-2">${itens.filter(([, v]) => v).map(([rotulo, valor]) => `<dt class="col-sm-3 text-muted font-weight-normal">${rotulo}</dt><dd class="col-sm-9 text-break">${escapar(valor)}</dd>`).join("")}</dl>`;
const impedimentosHtml = (d) => {
    const itens = textos(d.impedimentos);
    return aviso("alert-warning", "fa-exclamation-triangle", "Não é possível agora:", lista(itens.length ? itens : ["A situação deste MDF-e não permite."]));
};
/** O 403 da API vem em HTML (caminho da permissão): fica só o texto. As demais mensagens são texto. */
export const mensagemApi = (r) => (r.status === 403
    ? new DOMParser().parseFromString(String(r.mensagem).replace(/<br\s*\/?>/gi, " "), "text/html").body.textContent.replace(/\s+/g, " ").trim()
    : r.mensagem);

/** Mensagem no campo; vazia limpa. */
export function marcarCampo($campo, mensagem = "") {
    $campo.toggleClass("is-invalid", Boolean(mensagem)).attr("aria-invalid", mensagem ? "true" : null)
        .closest(".form-group").find(".campo-alerta").text(mensagem);
}

/**
 * Resultado do envio na própria janela. Devolve true quando o formulário continua valendo (recusa que dá para corrigir ou
 * falta de resposta); nos demais casos o formulário e o botão de envio saem.
 */
function mostrarRetorno(j, r, tipo, { id, consultarSefaz }) {
    const t = TEXTOS[tipo];
    const d = r.dados || {};
    const mensagem = mensagemApi(r);
    const detalhes = [...textos(d.impedimentos), ...textos(d.erros)].filter((x) => !mensagem.includes(x));
    let html;
    let continua = false;
    let consultar = false;
    if (r.ok) {
        const registro = d.data_registro ? dataBr(d.data_registro) || d.data_registro : "";
        html = aviso("alert-success", "fa-check-circle", t.feito, `
            ${mensagem ? `<div>${escapar(mensagem)}</div>` : ""}
            ${d.protocolo_evento ? `<div class="mt-1">Protocolo do ${tipo}: ${escapar(d.protocolo_evento)}</div>` : ""}
            ${registro ? `<div>Registrado em ${escapar(registro)}</div>` : ""}
            ${d.simulado ? '<div class="small mt-1">Simulação: nada foi enviado à SEFAZ e não há valor fiscal.</div>' : ""}
            ${d.aviso ? `<div class="small mt-1">${escapar(d.aviso)}</div>` : ""}`);
    } else if (d.codigo === "nao_gravado") {
        consultar = true;
        html = aviso("alert-warning", "fa-exclamation-triangle", "Aceito pela SEFAZ, mas não gravado no Maestria ERP", escapar(mensagem));
    } else if (d.codigo === "evento_pendente" || r.status === 504 || (!d.codigo && (r.status === 0 || r.status >= 500))) {
        // Nada chegou ou o servidor falhou sem dizer o resultado: o evento pode ter sido registrado
        continua = true;
        html = aviso("alert-warning", "fa-hourglass-half", "Resultado não confirmado", escapar(r.status === 504 && mensagem ? mensagem
            : `O servidor não confirmou o resultado. ${t.o} pode ter sido registrado: espere um pouco e envie de novo.`));
    } else {
        continua = ![403, 404, 409].includes(r.status);
        consultar = r.status === 409;
        html = aviso("alert-danger", "fa-times-circle", t.recusado, `<div>${escapar(mensagem || "Revise os dados e tente novamente.")}</div>${detalhes.length ? lista(detalhes) : ""}`);
    }
    j.$corpo.find(".ev-retorno").html(html);
    j.$corpo.scrollTop(0);
    if (continua) return true;
    j.$corpo.find(".ev-formulario").remove();
    j.$rodape.find(".ev-enviar").remove();
    if (consultar && id) {
        j.acao('<button type="button" class="btn btn-primary ev-consultar"><i class="fas fa-sync-alt mr-1"></i>Consultar na SEFAZ</button>');
        j.$m.on("click", ".ev-consultar", () => j.seguir(() => consultarSefaz(id, { aoFechar: j.aoFechar })));
    }
    return false;
}

/** Envia e mostra o resultado; a lista ou a tela é recarregada sempre, porque a situação pode ter mudado. */
async function enviarEvento(j, botao, { url, corpo, tipo, id, atualizar, consultarSefaz }) {
    j.$corpo.find(".ev-retorno").empty();
    const r = await j.enviar(botao, "Enviando…", () => api_requisicao("POST", url, corpo, { silencioso: true }));
    if (!r) return;
    atualizar(id);
    if (r.status === 401) { avisarErroApi(r, TEXTOS[tipo].recusado); return; }
    mostrarRetorno(j, r, tipo, { id, consultarSefaz });
}

// ------------------------------------------------------------------ data e cidade do encerramento
let ufs = null;
async function listaUfs(sugerida) {
    if (!ufs) {
        const r = await api_requisicao("GET", "/mdfe/cadastro/opcoes", null, { silencioso: true });
        if (r.ok && Array.isArray(r.dados.ufs)) ufs = r.dados.ufs;
    }
    const todas = ufs || [];
    return sugerida && !todas.includes(sugerida) ? [sugerida, ...todas] : todas;
}

/** Campos da data e da cidade, com a sugestão da API, dentro de `$alvo`; devolve ler(), que confere e marca o que falta. */
async function camposEncerramento(j, $alvo, d) {
    const s = d.sugestao || {};
    const emissao = String(d.data_emissao || "").slice(0, 10);
    const lista = await listaUfs(s.uf);
    if (!$alvo[0].isConnected) return null;
    $alvo.html(`
        <div class="form-row">
            <div class="form-group col-12 col-md-4">
                <label for="ev_data" class="obrigatorio">Data do encerramento</label>
                <input type="date" id="ev_data" class="form-control" value="${escapar(s.data)}" min="${escapar(emissao)}" max="${escapar(s.data)}">
                <div class="campo-alerta small text-danger" role="alert"></div>
            </div>
            <div class="form-group col-4 col-md-2">
                <label for="ev_uf" class="obrigatorio">UF</label>
                <select id="ev_uf" class="custom-select"><option value="">UF</option>${lista.map((uf) => `<option value="${escapar(uf)}"${uf === s.uf ? " selected" : ""}>${escapar(uf)}</option>`).join("")}</select>
                <div class="campo-alerta small text-danger" role="alert"></div>
            </div>
            <div class="form-group col-8 col-md-6">
                <label for="ev_municipio" class="obrigatorio">Cidade do encerramento</label>
                <select id="ev_municipio" class="custom-select"></select>
                <div class="campo-alerta small text-danger" role="alert"></div>
            </div>
        </div>
        <p class="ajuda mb-0">Confirme onde e quando a viagem terminou. Depois de encerrado, o MDF-e não pode mais ser cancelado.</p>`);
    const $data = $alvo.find("#ev_data");
    const $uf = $alvo.find("#ev_uf");
    const $municipio = $alvo.find("#ev_municipio");
    iniciarSelect2($municipio, j.$m);
    $uf.on("change", () => { marcarCampo($uf); marcarCampo($municipio); preencherMunicipios($municipio, $uf.val(), "", { silencioso: true }); });
    $data.on("change", () => marcarCampo($data));
    $municipio.on("change", () => marcarCampo($municipio));
    await preencherMunicipios($municipio, s.uf, s.municipio, { silencioso: true });

    return () => {
        const data = $data.val();
        marcarCampo($data, !data ? "Informe a data do encerramento." : emissao && data < emissao ? `A data não pode ser antes da emissão (${dataBr(emissao)}).`
            : s.data && data > s.data ? "A data não pode ser depois de hoje." : "");
        marcarCampo($uf, $uf.val() ? "" : "Informe a UF.");
        marcarCampo($municipio, $municipio.val() ? "" : "Escolha a cidade.");
        const $invalido = $alvo.find(".is-invalid").first();
        if ($invalido.length) { $invalido[0].focus(); return null; }
        return { data, municipio: Number($municipio.val()) };
    };
}

const botaoEncerrar = '<button type="button" class="btn btn-primary ev-enviar"><i class="fas fa-flag-checkered mr-1"></i>Encerrar MDF-e</button>';

/** Abre a janela com a prévia da API; devolve { j, d } ou null quando não dá para seguir (o motivo fica na janela). */
async function abrirComPrevia(titulo, url, aoFechar) {
    const j = janelaEnvio(titulo, { aoFechar });
    if (!j) return null;
    const p = await api_requisicao("GET", url, null, { silencioso: true });
    if (!p.ok) { falhou(j.$m, p); return null; }
    const d = p.dados;
    j.subtitulo(identificacao(d));
    j.$corpo.html(`<div class="ev-retorno" aria-live="polite">${d.pode ? "" : impedimentosHtml(d)}</div>${ambienteHtml(d.ambiente)}<div class="ev-formulario"></div>`);
    return d.pode ? { j, d } : null;
}

export async function abrirEncerramento(id, { atualizar, consultarSefaz, aoFechar }) {
    const url = `/mdfe/${encodeURIComponent(id)}`;
    const aberta = await abrirComPrevia("Encerrar MDF-e", `${url}/previa_encerramento`, aoFechar);
    if (!aberta) return;
    const { j, d } = aberta;
    const ler = await camposEncerramento(j, j.$corpo.find(".ev-formulario"), d);
    if (!ler) return;
    j.acao(botaoEncerrar);
    j.$m.on("click", ".ev-enviar", function () {
        const corpo = ler();
        if (corpo) enviarEvento(j, this, { url: `${url}/encerrar`, corpo, tipo: "encerramento", id, atualizar, consultarSefaz });
    });
}

export async function abrirCancelamento(id, { atualizar, consultarSefaz }) {
    const url = `/mdfe/${encodeURIComponent(id)}`;
    const aberta = await abrirComPrevia("Cancelar MDF-e", `${url}/previa_cancelamento`);
    if (!aberta) return;
    const { j } = aberta;
    j.$corpo.find(".ev-formulario").html(`
        <p class="mb-2"><b>O cancelamento não pode ser desfeito.</b></p>
        <div class="form-group mb-0">
            <label for="ev_justificativa" class="obrigatorio">Justificativa</label>
            <textarea id="ev_justificativa" class="form-control" rows="4" aria-describedby="ev_contador"></textarea>
            <div class="campo-alerta small text-danger" role="alert"></div>
            <small class="ajuda d-block" id="ev_contador"></small>
        </div>`);
    const $texto = j.$corpo.find("#ev_justificativa");
    // Quebras de linha e espaços repetidos viram um espaço só, como no CT-e: conta o que vai para a SEFAZ
    const justificativa = () => String($texto.val()).replace(/\s+/g, " ").trim();
    const contar = () => {
        const n = justificativa().length;
        j.$corpo.find("#ev_contador").text(`${n} de ${MAXIMO} caracteres (mínimo de ${MINIMO})`).toggleClass("text-danger", n > MAXIMO);
    };
    contar();
    $texto.on("input", () => { marcarCampo($texto); contar(); });
    // Foco nativo: o trigger("focus") do jQuery deixa de funcionar no campo se for chamado com a janela ainda oculta
    $texto[0].focus();
    j.$m.one("shown.bs.modal", () => $texto[0].focus());
    j.acao('<button type="button" class="btn btn-danger ev-enviar"><i class="fas fa-ban mr-1"></i>Cancelar MDF-e</button>');
    j.$m.on("click", ".ev-enviar", function () {
        const texto = justificativa();
        marcarCampo($texto, texto.length < MINIMO ? `Escreva a justificativa com pelo menos ${MINIMO} caracteres.`
            : texto.length > MAXIMO ? `A justificativa passou de ${MAXIMO} caracteres.` : "");
        if ($texto.hasClass("is-invalid")) { $texto[0].focus(); return; }
        enviarEvento(j, this, { url: `${url}/cancelar`, corpo: { justificativa: texto }, tipo: "cancelamento", id, atualizar, consultarSefaz });
    });
}

// ------------------------------------------------------------------ arquivo XML (encerrar por XML e recuperar XML)
/** Campo de escolha do XML do MDF-e. */
export const campoArquivo = (id, ajuda) => `
            <div class="form-group">
                <label for="${id}" class="obrigatorio">XML do MDF-e autorizado</label>
                <div class="custom-file">
                    <input type="file" class="custom-file-input" id="${id}" accept=".xml,text/xml,application/xml">
                    <label class="custom-file-label text-truncate" for="${id}" data-browse="Escolher">Escolha o arquivo</label>
                </div>
                <div class="campo-alerta small text-danger" role="alert"></div>
                <small class="ajuda d-block">${ajuda}</small>
            </div>`;

/** Por que o arquivo escolhido não serve; vazio quando serve (ou quando nada foi escolhido). */
export const erroDoArquivo = (arquivo) => (arquivo && !/\.xml$/i.test(arquivo.name) ? "Escolha um arquivo .xml." : arquivo && arquivo.size > TAMANHO_XML ? "O arquivo passa de 2 MB."
    : arquivo && !arquivo.size ? "O arquivo está vazio." : "");

/** Texto do arquivo em UTF-8; o que não for UTF-8 é lido como ISO-8859-1. */
export async function lerArquivo(arquivo) {
    const bytes = await arquivo.arrayBuffer();
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder("iso-8859-1").decode(bytes); }
}

// ------------------------------------------------------------------ encerrar por XML
export function abrirEncerramentoXml({ atualizar, consultarSefaz, aoFechar }) {
    const j = janelaEnvio("Encerrar por XML", { aoFechar });
    if (!j) return;
    j.subtitulo("Para o MDF-e autorizado que não está no Maestria ERP ou que foi emitido em outro sistema");
    j.$corpo.html(`
        <div class="ev-retorno" aria-live="polite"></div>
        <div class="ev-formulario">
            ${campoArquivo("ev_arquivo", "Arquivo com o protocolo de autorização, de até 2 MB. Nada é enviado agora: primeiro aparecem os dados para conferir.")}
            <div class="ev-previa"></div>
        </div>`);
    const $arquivo = j.$corpo.find("#ev_arquivo");
    const $previa = j.$corpo.find(".ev-previa");
    let leitura = 0;
    let atual = null;

    $arquivo.on("change", async function () {
        const arquivo = this.files[0];
        const vez = ++leitura;
        const vencida = () => vez !== leitura || !$previa[0].isConnected;
        atual = null;
        j.$rodape.find(".ev-enviar").remove();
        j.$corpo.find(".ev-retorno").empty();
        $previa.empty();
        j.$corpo.find(".custom-file-label").text(arquivo ? arquivo.name : "Escolha o arquivo");
        marcarCampo($arquivo, erroDoArquivo(arquivo));
        if (!arquivo || $arquivo.hasClass("is-invalid")) return;

        $previa.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Conferindo o XML…</div>');
        let xml;
        try { xml = await lerArquivo(arquivo); } catch (e) {
            if (!vencida()) { $previa.empty(); marcarCampo($arquivo, "Não foi possível ler o arquivo. Escolha de novo."); }
            return;
        }
        const p = await api_requisicao("POST", "/mdfe/encerrar_xml/previa", { xml }, { silencioso: true });
        if (vencida()) return;
        if (p.status === 401) { $previa.empty(); avisarErroApi(p, "Encerrar por XML"); return; }
        if (!p.ok) {
            const erros = textos(p.dados && p.dados.erros).filter((x) => !p.mensagem.includes(x));
            $previa.html(aviso("alert-danger", "fa-times-circle", "Não foi possível usar este XML",
                `<div>${escapar(mensagemApi(p) || "O servidor não conferiu o arquivo. Tente de novo em instantes.")}</div>${erros.length ? lista(erros) : ""}`));
            // O mesmo arquivo pode ser escolhido de novo
            $arquivo.val("");
            return;
        }
        const d = p.dados;
        $previa.html(`${d.pode ? "" : impedimentosHtml(d)}${ambienteHtml(d.ambiente)}${dados([
            ["MDF-e", identificacao(d)], ["Empresa", d.empresa_nome], ["Emissão", dataBr(d.data_emissao)],
            ["Chave de acesso", chaveFormatada(d.chave)], ["Protocolo", d.protocolo],
        ])}<p class="small text-muted">${d.id
            ? `Este MDF-e está no Maestria ERP: a situação dele também muda. <a href="${base()}/sales/mdfe/view/${encodeURIComponent(d.id)}" target="_blank" rel="noopener">Abrir o MDF-e</a>`
            : "Este MDF-e não está no Maestria ERP: só o encerramento é enviado para a SEFAZ."}</p><div class="ev-campos"></div>`);
        if (!d.pode) return;
        const ler = await camposEncerramento(j, $previa.find(".ev-campos"), d);
        if (!ler || vencida()) return;
        atual = { xml, id: d.id || null, ler };
        j.acao(botaoEncerrar);
    });

    j.$m.on("click", ".ev-enviar", function () {
        const corpo = atual && atual.ler();
        if (corpo) enviarEvento(j, this, { url: "/mdfe/encerrar_xml", corpo: { xml: atual.xml, ...corpo }, tipo: "encerramento", id: atual.id, atualizar, consultarSefaz });
    });
}
