import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { dataBr } from "../../../helpers/acoes_registro.js";
import { escapar, textoValido } from "../utils/comum.js";

/*
 * Linha do tempo da tarefa (gestão de projetos, etapa 2): comentários com @menções, imagens e arquivos, e os eventos
 * automáticos (criação, situação, responsável, prazos, pessoas, liberação). Fica na visualização e na edição da tarefa.
 *
 * - Comentar: texto (até 5.000 caracteres, com **negrito**, _itálico_, listas "- " e links), @ abre a lista dos
 *   participantes do projeto (GET /projeto_tarefa/:id/mencionaveis); Ctrl+Enter envia.
 * - Arquivos: até 10 por comentário, 20 MB cada (botão Anexar, arrastar para a caixa, colar imagem ou, no celular,
 *   Tirar foto). Vão direto para a API em multipart, com o token do usuário (o proxy /api/request só leva JSON).
 * - Imagens aparecem em miniatura e abrem em tamanho maior; os demais arquivos baixam. Tudo sai da API com o token
 *   (fetch → blob), nunca por link aberto.
 * - O autor edita e apaga por 24 h; depois, o responsável do projeto ou o supervisor apaga (a API confere).
 * - Link do aviso do sino com ?registro=N (ou #registro-N): abre a tarefa já no comentário, destacado.
 */

const MAX_ARQUIVOS = 10;
const TAMANHO_MAX = 20 * 1024 * 1024;
const ACEITOS = ".jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,.txt,.csv,.xml,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.zip,.rar,.7z,.dwg,.dxf,.mp4,.mov";
const ICONES = { pdf: "fa-file-pdf", doc: "fa-file-word", docx: "fa-file-word", odt: "fa-file-word", xls: "fa-file-excel", xlsx: "fa-file-excel", ods: "fa-file-excel", csv: "fa-file-csv",
    ppt: "fa-file-powerpoint", pptx: "fa-file-powerpoint", zip: "fa-file-archive", rar: "fa-file-archive", "7z": "fa-file-archive", txt: "fa-file-alt", xml: "fa-file-code", mp4: "fa-file-video", mov: "fa-file-video" };

const headersArquivo = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });

let tarefaId = 0;
let itens = [];
let filtro = "";
let pessoas = null; // mencionáveis (carregados no primeiro @)
let mencoesTexto = new Map(); // codigo -> nome, das menções escolhidas no comentário novo
let arquivos = []; // File[] do comentário novo
const blobs = [];

const extensao = (nome) => (String(nome || "").toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || "";
const tamanhoTexto = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const horaBr = (dh) => dataBr(dh); // dd/mm/aaaa hh:mm
const urlAnexo = (id, extra = "") => `${window.api_url}/projeto_tarefa/${encodeURIComponent(tarefaId)}/anexos/${id}${extra}`;

/** Texto do comentário em HTML seguro: escapa tudo e só então aplica **negrito**, _itálico_, listas, links e menções. */
function formatar(texto, mencoes) {
    let html = escapar(texto || "");
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])_(.+?)_(?=[\s).,!?:;]|$)/gm, "$1<em>$2</em>");
    html = html.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    for (const m of mencoes || []) {
        const nome = escapar(m.nome);
        if (nome) html = html.split(`@${nome}`).join(`<span class="lt-mencao">@${nome}</span>`);
    }
    // Listas: linhas seguidas começando com "- "
    const linhas = html.split("\n");
    const saida = [];
    let lista = false;
    for (const l of linhas) {
        const item = l.match(/^\s*[-•]\s+(.*)$/);
        if (item) {
            if (!lista) saida.push("<ul>");
            lista = true;
            saida.push(`<li>${item[1]}</li>`);
        } else {
            if (lista) saida.push("</ul>");
            lista = false;
            saida.push(`${l}<br>`);
        }
    }
    if (lista) saida.push("</ul>");
    return saida.join("").replace(/(<br>)+$/, "");
}

function desenharAnexos(lista) {
    if (!lista || !lista.length) return "";
    const imagens = lista.filter((a) => a.miniatura === "S");
    const outros = lista.filter((a) => a.miniatura !== "S");
    return `<div class="lt-anexos">
        ${imagens.map((a) => `<button type="button" class="lt-imagem" data-anexo="${a.id}" data-nome="${escapar(a.nome)}" title="${escapar(a.nome)}">
            <img data-src="${urlAnexo(a.id, "?miniatura=1")}" alt="${escapar(a.nome)}"></button>`).join("")}
        ${outros.map((a) => `<button type="button" class="lt-arquivo" data-anexo="${a.id}" data-nome="${escapar(a.nome)}" title="Baixar ${escapar(a.nome)}">
            <i class="fas ${ICONES[extensao(a.nome)] || "fa-file"}"></i><span class="lt-arquivo-nome">${escapar(a.nome)}</span><small>${tamanhoTexto(a.tamanho)}</small></button>`).join("")}
    </div>`;
}

function desenharItem(e) {
    const quem = escapar(textoValido(e.nome_usuario) || "Sistema");
    if (e.tipo !== "C") {
        return `<div class="lt-item lt-evento" id="registro-${e.id}"><i class="fas fa-circle lt-marcador"></i>
            <div><span>${escapar(e.texto)}</span><div class="grid-subtitulo">${quem} · ${horaBr(e.data_hora)}</div></div></div>`;
    }
    const acoes = [
        e.pode_editar ? `<button type="button" class="btn btn-link btn-sm p-0 lt-editar" data-id="${e.id}">Editar</button>` : "",
        e.pode_apagar ? `<button type="button" class="btn btn-link btn-sm p-0 text-danger lt-apagar" data-id="${e.id}">Apagar</button>` : "",
        e.pode_visivel ? `<button type="button" class="btn btn-link btn-sm p-0 lt-visivel" data-id="${e.id}" data-visivel="${e.visivel_cliente === "S" ? "N" : "S"}">${e.visivel_cliente === "S" ? "Ocultar do cliente" : "Mostrar ao cliente"}</button>` : "",
    ].filter(Boolean).join('<span class="text-muted mx-1">·</span>');
    return `<div class="lt-item lt-comentario" id="registro-${e.id}">
        <div class="lt-avatar" aria-hidden="true">${escapar(quem.trim().charAt(0).toUpperCase())}</div>
        <div class="lt-corpo">
            <div class="lt-cabecalho"><strong>${quem}</strong>${e.cliente ? ' <span class="badge badge-primary">Cliente</span>' : ""}${!e.cliente && e.visivel_cliente === "S" ? ' <span class="badge badge-info" title="Aparece no portal do cliente"><i class="fas fa-eye mr-1"></i>visível ao cliente</span>' : ""} <span class="text-muted small">${horaBr(e.data_hora)}${e.editado_em ? ` · <span title="Editado em ${horaBr(e.editado_em)}">editado</span>` : ""}</span>
                ${acoes ? `<span class="lt-acoes small">${acoes}</span>` : ""}</div>
            ${e.texto ? `<div class="lt-texto">${formatar(e.texto, e.mencoes)}</div>` : ""}
            ${desenharAnexos(e.anexos)}
        </div>
    </div>`;
}

function desenharLista() {
    const lista = itens.filter((e) => !filtro || (filtro === "C" ? e.tipo === "C" : e.tipo !== "C"));
    const qtd = itens.filter((e) => e.tipo === "C").length;
    $("#lt_resumo").text(qtd ? `· ${qtd} comentário${qtd > 1 ? "s" : ""}` : "");
    $("#lt_lista").html(lista.length ? lista.map(desenharItem).join("")
        : `<p class="text-muted mb-0">${filtro === "C" ? "Nenhum comentário ainda. Seja o primeiro a comentar." : "Nenhum registro ainda."}</p>`);
    carregarMiniaturas();
}

/** Miniaturas com o token: fetch → blob; libera os blobs ao sair. */
function carregarMiniaturas() {
    $("#lt_lista img[data-src]").each(async function () {
        const img = this;
        const url = img.getAttribute("data-src");
        img.removeAttribute("data-src");
        try {
            const r = await fetch(url, { headers: headersArquivo() });
            if (!r.ok) throw new Error(String(r.status));
            const b = URL.createObjectURL(await r.blob());
            blobs.push(b);
            img.src = b;
        } catch (e) {
            $(img).closest(".lt-imagem").addClass("lt-imagem-erro").attr("title", "Não foi possível carregar a imagem");
        }
    });
}

async function baixarAnexo(id, nome, abrirImagem) {
    const r = await fetch(urlAnexo(id, abrirImagem ? "" : "?baixar=1"), { headers: headersArquivo() }).catch(() => null);
    if (!r || !r.ok) {
        const msg = r ? ((await r.json().catch(() => ({}))).message || "") : "";
        Swal.fire({ icon: "error", title: "Arquivo indisponível", html: escapar(msg || "Não foi possível abrir o arquivo agora.") });
        return;
    }
    const b = URL.createObjectURL(await r.blob());
    blobs.push(b);
    if (abrirImagem) {
        Swal.fire({
            imageUrl: b, imageAlt: nome, title: escapar(nome), width: "min(96vw, 1200px)", showCloseButton: true,
            confirmButtonText: '<i class="fas fa-download mr-1"></i>Baixar', showCancelButton: true, cancelButtonText: "Fechar",
            customClass: { title: "lt-imagem-titulo", image: "lt-imagem-grande" },
        }).then((res) => { if (res.isConfirmed) baixarAnexo(id, nome, false); });
        return;
    }
    const a = document.createElement("a");
    a.href = b;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

async function carregar() {
    const r = await api_requisicao("GET", `/projeto_tarefa/${encodeURIComponent(tarefaId)}/linha_do_tempo`);
    if (!r.ok) {
        $("#lt_lista").html('<span class="text-muted">Não foi possível carregar a linha do tempo agora.</span>');
        return;
    }
    itens = (r.dados && r.dados.data) || [];
    desenharLista();
    destacarRegistro();
}

/** Aviso do sino (?registro=N ou #registro-N): rola até o comentário e destaca. */
function destacarRegistro() {
    // Link do sino: ?registro=N; também aceita #registro-N
    const alvo = (location.hash.match(/^#registro-(\d+)$/) || [])[1] || (new URLSearchParams(location.search).get("registro") || "").replace(/\D/g, "");
    if (!alvo || !itens.some((e) => String(e.id) === alvo)) return;
    if (!document.getElementById(`registro-${alvo}`)) {
        filtro = "";
        $("#lt_filtro").val("").trigger("change");
    }
    const el = document.getElementById(`registro-${alvo}`);
    if (!el) return;
    el.classList.remove("lt-destaque");
    void el.offsetWidth; // reinicia a animação
    el.classList.add("lt-destaque");
    el.scrollIntoView({ block: "center" });
}

// ---------------------------------------------------------------- menções (@)

async function carregarPessoas() {
    if (pessoas) return pessoas;
    const r = await api_requisicao("GET", `/projeto_tarefa/${encodeURIComponent(tarefaId)}/mencionaveis`);
    pessoas = r.ok ? ((r.dados && r.dados.data) || []) : [];
    return pessoas;
}

/** "@texto" logo antes do cursor: { inicio, termo } ou null. */
function termoMencao(campo) {
    const antes = campo.value.slice(0, campo.selectionStart);
    const m = antes.match(/(^|\s)@([^\s@]{0,30})$/);
    return m ? { inicio: antes.length - m[2].length - 1, termo: m[2] } : null;
}

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function ligarMencoes(campo, $lista, mapa) {
    let opcoes = [];
    let ativa = 0;
    const fechar = () => { $lista.removeClass("show").empty(); opcoes = []; };
    const escolher = (p) => {
        const t = termoMencao(campo);
        if (!t) return fechar();
        const fim = campo.selectionStart;
        const inserir = `@${p.nome} `;
        campo.value = campo.value.slice(0, t.inicio) + inserir + campo.value.slice(fim);
        const pos = t.inicio + inserir.length;
        campo.setSelectionRange(pos, pos);
        mapa.set(p.codigo, p.nome);
        fechar();
        campo.focus();
        $(campo).trigger("input");
    };
    const desenhar = () => {
        $lista.html(opcoes.map((p, i) => `<button type="button" class="dropdown-item${i === ativa ? " active" : ""}" data-i="${i}">
            <strong>${escapar(p.nome)}</strong>${p.apelido && p.apelido !== p.nome ? ` <small class="text-muted">${escapar(p.apelido)}</small>` : ""}</button>`).join(""))
            .toggleClass("show", opcoes.length > 0);
    };
    $(campo).on("input click", async () => {
        const t = termoMencao(campo);
        if (!t) return fechar();
        const lista = await carregarPessoas();
        const termo = semAcento(t.termo);
        // Início de qualquer palavra do nome ou do apelido ("ra" acha Rafael, não Demonstração)
        const comeca = (t) => semAcento(t).split(/\s+/).some((palavra) => palavra.startsWith(termo));
        opcoes = lista.filter((p) => !termo || comeca(p.nome) || comeca(p.apelido)).slice(0, 8);
        ativa = 0;
        if (!opcoes.length && !lista.length) {
            $lista.html('<span class="dropdown-item-text text-muted small">Ninguém do projeto pode ser mencionado.</span>').addClass("show");
            return;
        }
        desenhar();
    });
    $(campo).on("keydown", (e) => {
        if (!$lista.hasClass("show") || !opcoes.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            ativa = (ativa + (e.key === "ArrowDown" ? 1 : opcoes.length - 1)) % opcoes.length;
            desenhar();
        } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            escolher(opcoes[ativa]);
        } else if (e.key === "Escape") {
            e.preventDefault();
            fechar();
        }
    });
    $lista.on("mousedown", "[data-i]", function (e) {
        e.preventDefault();
        escolher(opcoes[Number(this.dataset.i)]);
    });
    $(campo).on("blur", () => setTimeout(fechar, 150));
}

/** Menções que continuam no texto (a pessoa pode ter apagado o "@Nome"). */
const mencoesNoTexto = (texto, mapa) => [...mapa.entries()].filter(([, nome]) => texto.includes(`@${nome}`)).map(([codigo]) => codigo);

// ---------------------------------------------------------------- arquivos do comentário novo

function incluirArquivos(lista) {
    const problemas = [];
    for (const f of lista) {
        if (arquivos.length >= MAX_ARQUIVOS) { problemas.push(`No máximo ${MAX_ARQUIVOS} arquivos por comentário.`); break; }
        if (!ACEITOS.split(",").includes(`.${extensao(f.name)}`)) problemas.push(`"${f.name}": tipo de arquivo não aceito.`);
        else if (f.size > TAMANHO_MAX) problemas.push(`"${f.name}": passa de 20 MB.`);
        else arquivos.push(f);
    }
    if (problemas.length) Swal.fire({ icon: "warning", title: "Arquivos não incluídos", html: problemas.map(escapar).join("<br>") });
    desenharArquivosNovos();
}

function desenharArquivosNovos() {
    $("#lt_arquivos").html(arquivos.map((f, i) => `<span class="lt-chip">
        <i class="fas ${/^image\//.test(f.type) ? "fa-image" : ICONES[extensao(f.name)] || "fa-file"}"></i>
        <span class="lt-arquivo-nome">${escapar(f.name)}</span><small>${tamanhoTexto(f.size)}</small>
        <button type="button" class="close ml-1 lt-tirar" data-i="${i}" aria-label="Tirar ${escapar(f.name)}">&times;</button></span>`).join(""));
}

async function enviar() {
    const $btn = $("#lt_enviar");
    const texto = $("#lt_texto").val().trim();
    if (!texto && !arquivos.length) {
        $("#lt_texto").trigger("focus");
        return;
    }
    const form = new FormData();
    form.append("texto", texto);
    form.append("mencoes", JSON.stringify(mencoesNoTexto(texto, mencoesTexto)));
    if ($("#lt_visivel_cliente").is(":checked")) form.append("visivel_cliente", "S");
    arquivos.forEach((f) => form.append("arquivos", f, f.name));
    $btn.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Enviando…');
    try {
        const r = await fetch(`${window.api_url}/projeto_tarefa/${encodeURIComponent(tarefaId)}/comentarios`, { method: "POST", headers: headersArquivo(), body: form });
        const dados = await r.json().catch(() => null);
        if (!r.ok) {
            await avisarErroApi({ ok: false, status: r.status, dados, mensagem: (dados && dados.message) || "" }, "Comentário não incluído");
            return;
        }
        $("#lt_texto").val("");
        $("#lt_visivel_cliente").prop("checked", false);
        mencoesTexto = new Map();
        arquivos = [];
        desenharArquivosNovos();
        if (dados && dados.data) itens.unshift(dados.data);
        if (filtro === "E") filtro = "";
        $("#lt_filtro").val(filtro).trigger("change");
        desenharLista();
    } catch (e) {
        await avisarErroApi({ ok: false, status: 0, mensagem: "" }, "Comentário não incluído");
    } finally {
        $btn.prop("disabled", false).html('<i class="fas fa-paper-plane mr-1"></i>Comentar');
    }
}

// ---------------------------------------------------------------- editar e apagar

/** Portal do cliente (etapa 7a): mostra ou oculta o comentário (e os arquivos dele) no portal. */
async function alternarVisivel(id, visivel) {
    const r = await api_requisicao("PUT", `/projeto_tarefa/${encodeURIComponent(tarefaId)}/comentarios/${id}`, { visivel_cliente: visivel });
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível alterar");
        return;
    }
    const item = itens.find((x) => Number(x.id) === Number(id));
    if (item) item.visivel_cliente = visivel;
    toastr["success"](visivel === "S" ? "O comentário aparece no portal do cliente." : "O comentário deixou de aparecer no portal do cliente.");
    desenharLista();
}

function editar(id) {
    const e = itens.find((x) => x.id === id);
    if (!e) return;
    const mapa = new Map((e.mencoes || []).map((m) => [m.codigo, m.nome]));
    const $item = $(`#registro-${id} .lt-corpo`);
    $item.find(".lt-texto, .lt-edicao").remove();
    const $ed = $(`<div class="lt-edicao position-relative">
        <textarea class="form-control" rows="3" maxlength="5000" aria-label="Editar comentário"></textarea>
        <div class="dropdown-menu lt-sugestoes"></div>
        <div class="mt-2"><button type="button" class="btn btn-primary btn-sm lt-salvar-edicao">Salvar</button>
        <button type="button" class="btn btn-outline-secondary btn-sm ml-1 lt-cancelar-edicao">Cancelar</button></div></div>`);
    $item.find(".lt-cabecalho").after($ed);
    const campo = $ed.find("textarea")[0];
    campo.value = e.texto || "";
    ligarMencoes(campo, $ed.find(".lt-sugestoes"), mapa);
    campo.focus();
    $ed.on("click", ".lt-cancelar-edicao", () => desenharLista());
    $ed.on("click", ".lt-salvar-edicao", async function () {
        const texto = campo.value.trim();
        $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", `/projeto_tarefa/${encodeURIComponent(tarefaId)}/comentarios/${id}`, { texto, mencoes: mencoesNoTexto(texto, mapa) });
        if (!r.ok) {
            $(this).prop("disabled", false);
            await avisarErroApi(r, "Comentário não alterado");
            return;
        }
        const i = itens.findIndex((x) => x.id === id);
        if (i >= 0 && r.dados && r.dados.data) itens[i] = r.dados.data;
        desenharLista();
    });
}

async function apagar(id) {
    const e = itens.find((x) => x.id === id);
    const qtd = e && e.anexos ? e.anexos.length : 0;
    const ok = await Swal.fire({
        icon: "warning", title: "Apagar o comentário?",
        html: `O comentário${qtd ? ` e ${qtd === 1 ? "o arquivo anexado" : `os ${qtd} arquivos anexados`}` : ""} sai da linha do tempo. O histórico de alterações guarda o registro de que ele foi apagado.`,
        showCancelButton: true, confirmButtonText: "Apagar", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/projeto_tarefa/${encodeURIComponent(tarefaId)}/comentarios/${id}`);
    if (!r.ok) {
        await avisarErroApi(r, "Comentário não apagado");
        return;
    }
    itens = itens.filter((x) => x.id !== id);
    desenharLista();
}

// ---------------------------------------------------------------- início

export function iniciarLinhaTempo(id) {
    tarefaId = id;
    const campo = document.getElementById("lt_texto");
    ligarMencoes(campo, $("#lt_sugestoes"), mencoesTexto);
    $("#lt_arquivo").attr("accept", ACEITOS);
    $("#lt_anexar").on("click", () => $("#lt_arquivo").trigger("click"));
    $("#lt_foto").on("click", () => $("#lt_camera").trigger("click"));
    $("#lt_arquivo, #lt_camera").on("change", function () {
        incluirArquivos([...this.files]);
        this.value = "";
    });
    $("#lt_arquivos").on("click", ".lt-tirar", function () {
        arquivos.splice(Number(this.dataset.i), 1);
        desenharArquivosNovos();
    });
    // Arrastar arquivos para a caixa e colar imagem (print)
    const $caixa = $("#lt_novo");
    $caixa.on("dragover", (e) => { e.preventDefault(); $caixa.addClass("lt-arrastando"); });
    $caixa.on("dragleave drop", () => $caixa.removeClass("lt-arrastando"));
    $caixa.on("drop", (e) => {
        e.preventDefault();
        const dt = e.originalEvent.dataTransfer;
        if (dt && dt.files && dt.files.length) incluirArquivos([...dt.files]);
    });
    campo.addEventListener("paste", (e) => {
        const colados = [...(e.clipboardData ? e.clipboardData.files : [])];
        if (!colados.length) return;
        e.preventDefault();
        incluirArquivos(colados.map((f, i) => (f.name && f.name !== "image.png" ? f : new File([f], `imagem-colada-${Date.now()}-${i + 1}.png`, { type: f.type }))));
    });
    $(campo).on("keydown", (e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            enviar();
        }
    });
    $("#lt_enviar").on("click", enviar);
    $("#lt_filtro").on("change", function () {
        filtro = this.value;
        desenharLista();
    });
    $("#lt_lista").on("click", ".lt-imagem", function () { baixarAnexo(this.dataset.anexo, this.dataset.nome, true); });
    $("#lt_lista").on("click", ".lt-arquivo", function () { baixarAnexo(this.dataset.anexo, this.dataset.nome, false); });
    $("#lt_lista").on("click", ".lt-editar", function () { editar(Number(this.dataset.id)); });
    $("#lt_lista").on("click", ".lt-apagar", function () { apagar(Number(this.dataset.id)); });
    $("#lt_lista").on("click", ".lt-visivel", function () { alternarVisivel(Number(this.dataset.id), this.dataset.visivel === "S" ? "S" : "N"); });
    window.addEventListener("hashchange", destacarRegistro);
    window.addEventListener("pagehide", () => blobs.forEach((b) => URL.revokeObjectURL(b)));
    // Comentário escrito e não enviado: avisa ao sair (também na visualização)
    window.addEventListener("beforeunload", (e) => {
        if (!comentarioPendente()) return;
        e.preventDefault();
        e.returnValue = "";
    });
    carregar();
}

/** Texto ainda não enviado no comentário novo (para o aviso de alterações ao sair da tela). */
export const comentarioPendente = () => !!($("#lt_texto").val() || "").trim() || arquivos.length > 0;
