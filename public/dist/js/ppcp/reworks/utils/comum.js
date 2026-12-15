import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Peças comuns das telas de PPCP > Retrabalhos (listagem, prévia, cadastro e análise): situações com as cores, selos,
 * texto do cliente e as fotos/arquivos lidos da API com o token (GET /retrabalho/anexo/:id).
 */

export const SITUACOES = { A: "Aberto", P: "Em produção", E: "Enviado", R: "Resolvido" };
export const CORES = { A: "#d97706", P: "#2563eb", E: "#db2777", R: "#15803d" };
const CLASSES = { A: "warning", P: "primary", E: "info", R: "success" };

// Termo de entrega (situação do último termo; API retrabalho_filtros TERMOS)
export const TERMOS = { N: "Sem termo", G: "Aguardando assinatura", A: "Aguardando resposta", C: "Confirmado", D: "Com problema", F: "Falha no envio", X: "Sem resposta" };
const CLASSES_TERMO = { G: "light border", A: "info", C: "success", D: "danger", F: "danger", X: "warning" };
export const seloTermo = (s) => (!s || s === "N" ? '<span class="grid-subtitulo">Sem termo</span>'
    : `<span class="badge badge-${CLASSES_TERMO[s] || "secondary"}"><i class="fas fa-file-signature mr-1"></i>${escapar(TERMOS[s] || s)}</span>`);

export const seloSituacao = (s) => `<span class="badge badge-${CLASSES[s] || "secondary"}">${escapar(SITUACOES[s] || s || "—")}</span>`;
export const nomeCliente = (r) => String(r.cliente_apelido || r.cliente_nome || "").trim();
export const cidadeUf = (r) => [r.cidade, r.uf].filter(Boolean).join("/");
export const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Arquivo do retrabalho (com o token) como URL local do navegador. Guarda em cache por id. */
const cache = new Map();
export async function urlAnexo(id) {
    if (cache.has(id)) return cache.get(id);
    const promessa = fetch(`${window.api_url}/retrabalho/anexo/${id}`, { headers: window.headers })
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => URL.createObjectURL(b));
    cache.set(id, promessa);
    promessa.catch(() => cache.delete(id));
    return promessa;
}

/** Miniaturas das fotos (os outros arquivos viram um cartão com ícone). `remover` mostra o botão de excluir. */
export function htmlAnexos(anexos, { remover = false } = {}) {
    if (!anexos || !anexos.length) return "";
    return `<div class="rt-anexos">${anexos.map((a) => {
        const icone = /pdf/.test(a.tipo) ? "fa-file-pdf text-danger" : /video/.test(a.tipo) ? "fa-file-video text-primary" : /sheet|excel/.test(a.tipo) ? "fa-file-excel text-success" : /word/.test(a.tipo) ? "fa-file-word text-primary" : "fa-file-alt text-muted";
        return `<div class="rt-anexo" data-anexo="${escapar(a.id)}">
            <a href="#" class="rt-anexo-abrir" data-anexo-abrir="${escapar(a.id)}" title="${escapar(a.nome)}">
                ${a.imagem ? `<img alt="${escapar(a.nome)}" data-anexo-img="${escapar(a.id)}">` : `<span class="rt-anexo-icone"><i class="fas ${icone}"></i></span>`}
                <span class="rt-anexo-nome">${escapar(a.nome)}</span>
            </a>
            ${remover ? `<button type="button" class="btn btn-sm btn-light border rt-anexo-remover" data-anexo-remover="${escapar(a.id)}" title="Excluir ${escapar(a.nome)}"><i class="fas fa-times"></i><span class="sr-only">Excluir</span></button>` : ""}
        </div>`;
    }).join("")}</div>`;
}

/** Carrega as imagens das miniaturas dentro de `container`. */
export function carregarMiniaturas(container) {
    $(container).find("img[data-anexo-img]").each(function () {
        const $img = $(this);
        urlAnexo($img.data("anexo-img")).then((u) => $img.attr("src", u)).catch(() => $img.replaceWith('<span class="rt-anexo-icone"><i class="fas fa-image text-muted"></i></span>'));
    });
}

/** Abre o arquivo numa aba nova (ligado uma vez para todas as telas). */
if (!window.__retrabalhoAnexoAbrir) {
    window.__retrabalhoAnexoAbrir = true;
    $(document).on("click", "[data-anexo-abrir]", async function (e) {
        e.preventDefault();
        const janela = window.open("", "_blank");
        try {
            const url = await urlAnexo($(this).data("anexo-abrir"));
            if (janela) janela.location.href = url; else window.open(url, "_blank");
        } catch (erro) {
            if (janela) janela.close();
            toastr["error"]("Não foi possível abrir o arquivo agora.");
        }
    });
}

export const CSS_ANEXOS = `
    .rt-anexos { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: .5rem; }
    .rt-anexo { position: relative; border: 1px solid #e2e7ee; border-radius: 8px; overflow: hidden; background: #f8fafc; }
    .rt-anexo-abrir { display: block; color: inherit; text-decoration: none; }
    .rt-anexo img, .rt-anexo-icone { display: flex; width: 100%; height: 80px; object-fit: cover; align-items: center; justify-content: center; font-size: 2rem; background: #eef2f6; }
    .rt-anexo-nome { display: block; font-size: .72rem; padding: .2rem .35rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rt-anexo-remover { position: absolute; top: 4px; right: 4px; padding: 0 .35rem; line-height: 1.4; }`;

/** Injeta o CSS das miniaturas uma vez. */
export function estilosAnexos() {
    if (document.getElementById("rt-css-anexos")) return;
    $("head").append(`<style id="rt-css-anexos">${CSS_ANEXOS}</style>`);
}
