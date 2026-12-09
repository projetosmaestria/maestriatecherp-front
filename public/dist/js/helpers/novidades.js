import { api_get } from "./api/get.js";

/*
 * Modal "Novidades" (templates/admin_template.php): quando o usuário entra num módulo, mostra o que há de novo no
 * sistema naquele módulo (e as novidades de todos os módulos) que ele ainda não viu, no período de cada uma
 * (API GET /novidade/pendentes?modulo=; cadastro em Parâmetros e Configurações > Novidades).
 *
 * - Consulta uma vez por módulo na sessão do navegador (sessionStorage), sem atrapalhar a tela: erro = nenhum modal.
 * - Uma novidade por vez (Anterior / Próxima), com até 3 prints (miniaturas para trocar; clique abre em tamanho real),
 *   a descrição e o link da wiki.
 * - "Entendi" marca como vistas as novidades mostradas (POST /novidade/vistas) e elas não aparecem mais.
 *   "Ver depois" (ou fechar) só fecha: voltam na próxima vez que ele entrar no sistema.
 *
 * O cadastro usa mostrarNovidades(lista, { previa: true }) para o botão "Ver como o usuário vê".
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Chamadas silenciosas (sem o spinner da tela): o modal nunca atrapalha quem está trabalhando
const cabecalhos = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });
async function baixarBlob(caminho) {
    try {
        const r = await fetch(window.api_url + caminho, { headers: cabecalhos() });
        return r.ok ? { ok: true, blob: await r.blob() } : { ok: false };
    } catch (e) {
        return { ok: false };
    }
}
const postar = (caminho, corpo) => fetch(window.api_url + caminho, { method: "POST", headers: { ...cabecalhos(), "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
const linkSeguro = (url) => (/^https?:\/\//i.test(String(url || "")) ? String(url) : "");

let estado = { lista: [], indice: 0, previa: false, urls: new Map() };

function montarModal() {
    if (document.getElementById("modalNovidades")) return;
    $("body").append(`
        <div class="modal fade modal-novidades" id="modalNovidades" tabindex="-1" role="dialog" aria-labelledby="novidadesTitulo" aria-modal="true">
            <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div class="novidades-cabecalho">
                            <div class="novidades-selos">
                                <span class="novidades-selo"><i class="fas fa-gift mr-1" aria-hidden="true"></i><span id="novidades_selo">Novidade</span></span>
                                <span class="novidades-modulo" id="novidades_modulo"></span>
                                <span class="novidades-contador" id="novidades_contador"></span>
                            </div>
                            <h2 class="modal-title" id="novidadesTitulo"></h2>
                        </div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <figure class="novidades-imagem" id="novidades_imagem">
                            <a href="#" id="novidades_ampliar" title="Abrir a imagem em tamanho real"><img id="novidades_img" alt=""></a>
                            <div class="novidades-carregando" id="novidades_carregando"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span></div>
                        </figure>
                        <div class="novidades-miniaturas" id="novidades_miniaturas"></div>
                        <div class="novidades-descricao" id="novidades_descricao"></div>
                        <a class="novidades-wiki d-none" id="novidades_wiki" target="_blank" rel="noopener"><i class="fas fa-book-open mr-1" aria-hidden="true"></i>Saiba mais na wiki</a>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-link text-muted mr-auto" id="novidades_depois" data-dismiss="modal">Ver depois</button>
                        <button type="button" class="btn btn-outline-secondary" id="novidades_anterior"><i class="fas fa-arrow-left mr-1"></i> Anterior</button>
                        <button type="button" class="btn btn-primary" id="novidades_proxima"></button>
                    </div>
                </div>
            </div>
        </div>`);

    $("#novidades_anterior").on("click", () => mostrar(estado.indice - 1));
    $("#novidades_proxima").on("click", () => {
        if (estado.indice < estado.lista.length - 1) mostrar(estado.indice + 1);
        else entendi();
    });
    $("#novidades_miniaturas").on("click", "button[data-imagem]", function () {
        trocarImagem(Number($(this).data("imagem")));
    });
    $("#novidades_ampliar").on("click", function (e) {
        e.preventDefault();
        const url = $("#novidades_img").attr("src");
        if (url) window.open(url, "_blank", "noopener");
    });
    $(document).on("keydown", (e) => {
        if (!$("#modalNovidades").hasClass("show")) return;
        if (e.key === "ArrowRight" && estado.indice < estado.lista.length - 1) mostrar(estado.indice + 1);
        if (e.key === "ArrowLeft" && estado.indice > 0) mostrar(estado.indice - 1);
    });
}

/** URL da imagem: na prévia já vem pronta (data: ou blob:); no modal, baixada da API com o token. */
async function urlImagem(novidade, imagem) {
    if (imagem.url) return imagem.url;
    const chave = `${novidade.codigo}-${imagem.id}`;
    if (!estado.urls.has(chave)) {
        const r = await baixarBlob(`/novidade/${encodeURIComponent(novidade.codigo)}/imagem/${encodeURIComponent(imagem.id)}`);
        estado.urls.set(chave, r.ok ? URL.createObjectURL(r.blob) : "");
    }
    return estado.urls.get(chave);
}

async function trocarImagem(posicao) {
    const n = estado.lista[estado.indice];
    const imagens = (n && n.imagens) || [];
    const img = imagens[posicao];
    $("#novidades_miniaturas button").removeClass("ativa").attr("aria-pressed", "false");
    $(`#novidades_miniaturas button[data-imagem="${posicao}"]`).addClass("ativa").attr("aria-pressed", "true");
    $("#novidades_imagem").toggleClass("d-none", !img);
    if (!img) return;
    $("#novidades_carregando").removeClass("d-none");
    $("#novidades_img").attr({ src: "", alt: `${n.titulo} (imagem ${posicao + 1} de ${imagens.length})` });
    const url = await urlImagem(n, img);
    // Ainda é a mesma novidade e a mesma imagem? (o usuário pode ter avançado enquanto baixava)
    if (estado.lista[estado.indice] !== n) return;
    $("#novidades_img").attr("src", url || "");
    $("#novidades_carregando").addClass("d-none");
}

function mostrar(indice) {
    const total = estado.lista.length;
    estado.indice = Math.max(0, Math.min(indice, total - 1));
    const n = estado.lista[estado.indice];
    $("#novidadesTitulo").text(n.titulo || "");
    $("#novidades_modulo").text(n.modulo_nome || "").toggleClass("d-none", !n.modulo_nome);
    $("#novidades_contador").text(total > 1 ? `${estado.indice + 1} de ${total}` : "");
    $("#novidades_selo").text(estado.previa ? "Prévia da novidade" : "Novidade");
    $("#novidades_descricao").html(escapar(n.descricao || "").replace(/\n/g, "<br>"));
    const wiki = linkSeguro(n.link_wiki);
    $("#novidades_wiki").toggleClass("d-none", !wiki).attr("href", wiki || null);
    const imagens = n.imagens || [];
    $("#novidades_miniaturas").html(imagens.length > 1
        ? imagens.map((img, i) => `<button type="button" class="novidades-miniatura" data-imagem="${i}" aria-pressed="false" title="Imagem ${i + 1}">${i + 1}</button>`).join("")
        : "");
    trocarImagem(0);
    $("#novidades_anterior").toggleClass("d-none", estado.indice === 0);
    const ultima = estado.indice === total - 1;
    $("#novidades_proxima").html(ultima
        ? `<i class="fas fa-check mr-1"></i> ${estado.previa ? "Fechar prévia" : "Entendi"}`
        : 'Próxima <i class="fas fa-arrow-right ml-1"></i>');
    $("#novidades_depois").toggleClass("d-none", estado.previa);
}

async function entendi() {
    $("#modalNovidades").modal("hide");
    if (estado.previa) return;
    const codigos = estado.lista.map((n) => n.codigo);
    // Falha ao marcar não atrapalha: voltam na próxima vez
    await postar("/novidade/vistas", { codigos }).catch(() => null);
}

function abrirModal(lista, { previa = false } = {}) {
    if (!Array.isArray(lista) || !lista.length) return;
    montarModal();
    estado = { lista, indice: 0, previa, urls: estado.urls };
    mostrar(0);
    $("#modalNovidades").modal({ backdrop: previa ? true : "static", keyboard: true }).modal("show");
}

/** Outro modal ou aviso aberto (ex.: "Acesso negado")? Espera ele fechar para não empilhar. */
function telaOcupada() {
    return $(".modal.show").length > 0 || $(".swal2-container").length > 0;
}

async function verificar() {
    const cfg = window.SAX_NOVIDADES || {};
    const modulo = Number(cfg.modulo) || 0;
    if (!modulo || !cfg.usuario) return;
    const chave = `saxweb_novidades_${cfg.empresa || "unica"}_${cfg.usuario}_${modulo}`;
    try {
        if (sessionStorage.getItem(chave)) return;
    } catch (e) { /* sem armazenamento: consulta a cada tela (a API só devolve o que ele ainda não viu) */ }

    const r = await api_get("/novidade/pendentes", { modulo }).catch(() => null);
    if (!r || typeof r !== "object" || !Array.isArray(r.data)) return;
    try { sessionStorage.setItem(chave, "1"); } catch (e) { /* idem */ }
    if (!r.data.length) return;

    let tentativas = 0;
    const abrir = () => {
        if (telaOcupada() && tentativas++ < 40) return setTimeout(abrir, 1500);
        mostrarNovidades(r.data);
    };
    setTimeout(abrir, 700);
}

/*
 * Uma instância só por página: o template carrega este arquivo com ?versão e o cadastro o importa sem ela (seriam dois
 * módulos, com dois estados para o mesmo modal). O primeiro que carrega registra window.SaxNovidades e consulta a API.
 */
if (!window.SaxNovidades) {
    window.SaxNovidades = { mostrar: abrirModal };
    $(function () {
        verificar();
    });
}

/** Abre o modal com a lista ({ codigo, titulo, descricao, link_wiki, modulo_nome, imagens: [{ id } | { url }] }). */
export function mostrarNovidades(lista, opcoes) {
    window.SaxNovidades.mostrar(lista, opcoes);
}
