/*
 * Prints da novidade (cartão "Prints" do formulário): de 1 a 3 imagens, na ordem do modal.
 * A imagem escolhida, arrastada ou colada (Ctrl+V) fica pendente até o "Salvar". Imagem maior que 1920 px ou que
 * 2 MB é reduzida no navegador (PNG quando tem transparência e cabe, senão JPEG). A API confere o formato pelos bytes
 * (PNG, JPG, WebP ou GIF; SVG recusado), o limite de 2 MB e a quantidade (1 a 3).
 *
 * listaParaApi() devolve a lista final na ordem: [{ id }] mantém um print gravado, [{ nome, conteudo }] inclui um novo.
 */

export const MAX_PRINTS = 3;
const LADO_MAXIMO = 1920;
const LIMITE = 2 * 1024 * 1024;
const LIMITE_ORIGINAL = 25 * 1024 * 1024;
const FORMATOS = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tamanho = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const bytesDoDataUrl = (dataUrl) => Math.floor((dataUrl.length - dataUrl.indexOf(",") - 1) * 3 / 4);

let prints = []; // { id?, nome, tamanho, url, dataUrl? }
let leitura = false;
let aoAlterar = () => {};

const cabecalhos = () => ({ "token-api-sax": window.headers["token-api-sax"], "x-access-token": window.headers["x-access-token"], ...(window.headers["x-empresa"] ? { "x-empresa": window.headers["x-empresa"] } : {}) });

/** Print gravado, baixado da API com o token (o <img> não manda o token). */
async function urlGravada(codigo, id) {
    try {
        const r = await fetch(`${window.api_url}/novidade/${encodeURIComponent(codigo)}/imagem/${encodeURIComponent(id)}`, { headers: cabecalhos() });
        return r.ok ? URL.createObjectURL(await r.blob()) : "";
    } catch (e) {
        return "";
    }
}

function desenhar() {
    const $lista = $("#lista_prints");
    if (!prints.length) {
        $lista.html('<div class="novidade-prints-vazio"><i class="far fa-image mr-1"></i> Nenhum print. Inclua pelo menos 1.</div>');
    } else {
        $lista.html(prints.map((p, i) => `
            <figure class="novidade-print" data-indice="${i}">
                <span class="novidade-print-ordem">${i + 1}</span>
                <a href="${escapar(p.url)}" target="_blank" rel="noopener" title="Abrir em tamanho real">${p.url ? `<img src="${escapar(p.url)}" alt="Print ${i + 1}">` : '<span class="novidade-print-sem">sem imagem</span>'}</a>
                <figcaption>
                    <span class="novidade-print-nome" title="${escapar(p.nome)}">${escapar(p.nome)}</span>
                    <span class="novidade-print-info">${tamanho(p.tamanho || 0)}${p.dataUrl ? " · pendente" : ""}</span>
                </figcaption>
                ${leitura ? "" : `
                <div class="btn-group btn-group-sm novidade-print-acoes">
                    <button type="button" class="btn btn-light border" data-mover="-1" title="Mover para antes" ${i === 0 ? "disabled" : ""}><i class="fas fa-arrow-left"></i></button>
                    <button type="button" class="btn btn-light border" data-mover="1" title="Mover para depois" ${i === prints.length - 1 ? "disabled" : ""}><i class="fas fa-arrow-right"></i></button>
                    <button type="button" class="btn btn-light border text-danger" data-remover title="Remover"><i class="fas fa-trash-alt"></i></button>
                </div>`}
            </figure>`).join(""));
    }
    $("#btn_incluir_print").prop("disabled", prints.length >= MAX_PRINTS)
        .attr("title", prints.length >= MAX_PRINTS ? `Já tem ${MAX_PRINTS} prints (o máximo): remova um para incluir outro` : "");
}

function carregarImagem(arquivo) {
    return new Promise((resolver, rejeitar) => {
        const url = URL.createObjectURL(arquivo);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolver(img); };
        img.onerror = () => { URL.revokeObjectURL(url); rejeitar(new Error("imagem")); };
        img.src = url;
    });
}

const lerComoDataUrl = (arquivo) => new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(leitor.result);
    leitor.onerror = () => rejeitar(new Error("leitura"));
    leitor.readAsDataURL(arquivo);
});

function temTransparencia(contexto, largura, altura) {
    const dados = contexto.getImageData(0, 0, largura, altura).data;
    for (let i = 3; i < dados.length; i += 4) if (dados[i] < 255) return true;
    return false;
}

/** Mantém o arquivo quando cabe (até 1920 px e 2 MB); senão reduz. Devolve o data URL. */
async function prepararArquivo(arquivo) {
    if (!FORMATOS.includes(arquivo.type)) throw new Error(`"${arquivo.name}" não é PNG, JPG, WebP ou GIF.`);
    if (arquivo.size > LIMITE_ORIGINAL) throw new Error(`"${arquivo.name}" tem ${tamanho(arquivo.size)}: escolha uma imagem de até 25 MB.`);
    const img = await carregarImagem(arquivo).catch(() => { throw new Error(`"${arquivo.name}" não pôde ser lida como imagem.`); });
    if (Math.max(img.width, img.height) <= LADO_MAXIMO && arquivo.size <= LIMITE) return lerComoDataUrl(arquivo);

    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
    const largura = Math.max(1, Math.round(img.width * escala));
    const altura = Math.max(1, Math.round(img.height * escala));
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const contexto = canvas.getContext("2d");
    contexto.drawImage(img, 0, 0, largura, altura);
    if (temTransparencia(contexto, largura, altura)) {
        const png = canvas.toDataURL("image/png");
        if (bytesDoDataUrl(png) <= LIMITE) return png;
    }
    // JPEG sem transparência: fundo branco
    contexto.globalCompositeOperation = "destination-over";
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, largura, altura);
    for (const qualidade of [0.9, 0.8, 0.7, 0.6]) {
        const jpeg = canvas.toDataURL("image/jpeg", qualidade);
        if (bytesDoDataUrl(jpeg) <= LIMITE) return jpeg;
    }
    throw new Error(`"${arquivo.name}" continua acima de 2 MB mesmo reduzida: recorte a imagem e tente de novo.`);
}

async function incluirArquivos(arquivos) {
    const lista = Array.from(arquivos || []).filter((a) => a && a.type && a.type.startsWith("image/"));
    if (!lista.length) return;
    const vagas = MAX_PRINTS - prints.length;
    const problemas = [];
    if (lista.length > vagas) problemas.push(vagas > 0 ? `Só cabem mais ${vagas} print(s): as demais imagens ficaram de fora.` : `A novidade já tem ${MAX_PRINTS} prints (o máximo).`);
    for (const arquivo of lista.slice(0, Math.max(vagas, 0))) {
        try {
            const dataUrl = await prepararArquivo(arquivo);
            const nome = arquivo.name && arquivo.name !== "image.png" ? arquivo.name : `print-${prints.length + 1}.png`;
            prints.push({ nome, tamanho: bytesDoDataUrl(dataUrl), url: dataUrl, dataUrl });
        } catch (e) {
            problemas.push(e.message);
        }
    }
    desenhar();
    aoAlterar();
    if (problemas.length) Swal.fire({ icon: "warning", title: "Prints", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
}

/** Liga os botões e mostra os prints gravados ([{ id, nome, tamanho }]) da novidade `codigo`. */
export async function iniciarPrints({ codigo = null, gravados = [], somenteLeitura = false, alterou = () => {} } = {}) {
    leitura = somenteLeitura;
    aoAlterar = alterou;
    prints = gravados.map((g) => ({ id: g.id, nome: g.nome, tamanho: g.tamanho, url: "" }));
    desenhar();
    if (codigo && prints.length) {
        await Promise.all(prints.map(async (p) => { p.url = await urlGravada(codigo, p.id); }));
        desenhar();
    }
    if (leitura) return;

    $("#btn_incluir_print").off("click").on("click", () => $("#arquivo_print").trigger("click"));
    $("#arquivo_print").off("change").on("change", async function () {
        await incluirArquivos(this.files);
        this.value = "";
    });
    $("#lista_prints").off("click").on("click", "[data-mover]", function () {
        const i = Number($(this).closest(".novidade-print").data("indice"));
        const j = i + Number($(this).data("mover"));
        if (j < 0 || j >= prints.length) return;
        [prints[i], prints[j]] = [prints[j], prints[i]];
        desenhar();
        aoAlterar();
    }).on("click", "[data-remover]", function () {
        prints.splice(Number($(this).closest(".novidade-print").data("indice")), 1);
        desenhar();
        aoAlterar();
    });
    // Arrastar para o cartão e colar (Ctrl+V) uma imagem da área de transferência
    const $cartao = $("#lista_prints").closest(".card");
    $cartao.off("dragover dragleave drop").on("dragover", (e) => { e.preventDefault(); $cartao.addClass("novidade-arrastando"); })
        .on("dragleave", () => $cartao.removeClass("novidade-arrastando"))
        .on("drop", (e) => {
            e.preventDefault();
            $cartao.removeClass("novidade-arrastando");
            incluirArquivos(e.originalEvent.dataTransfer && e.originalEvent.dataTransfer.files);
        });
    $(document).off("paste.novidade").on("paste.novidade", (e) => {
        if ($(e.target).is("input[type=text], input[type=url], textarea")) return;
        const itens = (e.originalEvent.clipboardData && e.originalEvent.clipboardData.items) || [];
        const arquivos = Array.from(itens).filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter(Boolean);
        if (arquivos.length) incluirArquivos(arquivos);
    });
}

export const quantidade = () => prints.length;

export function listaParaApi() {
    return prints.map((p) => (p.id ? { id: p.id } : { nome: p.nome, conteudo: p.dataUrl }));
}

/** Para a prévia do modal: [{ url }] na ordem. */
export function paraPrevia() {
    return prints.filter((p) => p.url).map((p) => ({ url: p.url }));
}
