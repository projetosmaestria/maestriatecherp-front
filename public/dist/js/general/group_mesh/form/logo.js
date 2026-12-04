import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Clientes > Rede e Grupos: logo / imagem da rede (cartão "Logo / imagem" do formulário).
 * A imagem escolhida (ou arrastada) é reduzida no navegador (lado maior de 512 px; PNG quando tem transparência, senão
 * JPEG 0,85) e fica pendente até o "Salvar": na inclusão vai logo depois de gravar a rede; na edição, depois de gravar os
 * dados. A API confere o formato pelos bytes (JPG, PNG, WebP ou GIF; SVG recusado) e o limite de 1 MB.
 * A exibição usa a rota general/group_mesh/logo/:id do Maestria ERP, que repassa a imagem da API com o token.
 */

const LADO_MAXIMO = 512;
const LIMITE = 1024 * 1024;
const LIMITE_ORIGINAL = 20 * 1024 * 1024;
const FORMATOS = ["image/png", "image/jpeg", "image/webp", "image/gif"];

let estado = { temLogo: false, url: "", pendente: null }; // pendente: null | { acao: "gravar", dataUrl, bytes } | { acao: "remover" }
let aoAlterar = () => {};

/** URL da logo pelo Maestria ERP (o <img> não manda o token da API); a versão muda a cada troca e evita o cache antigo. */
export function urlLogo(codigo, versao) {
    return `${window.base_url || ""}/general/group_mesh/logo/${encodeURIComponent(codigo)}${versao ? `?v=${encodeURIComponent(versao)}` : ""}`;
}

const tamanho = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function desenhar() {
    const imagem = estado.pendente ? (estado.pendente.acao === "gravar" ? estado.pendente.dataUrl : "") : estado.temLogo ? estado.url : "";
    $("#logo_img").toggleClass("d-none", !imagem).attr("src", imagem || null);
    $("#logo_vazio").toggleClass("d-none", !!imagem);
    $("#logo_area").toggleClass("com-imagem", !!imagem);
    $("#btn_logo_trocar span").text(imagem ? "Trocar" : "Escolher imagem");
    $("#btn_logo_remover").toggleClass("d-none", !imagem);
    const aviso = !estado.pendente ? ""
        : estado.pendente.acao === "gravar"
            ? `Imagem pronta (${tamanho(estado.pendente.bytes)}): será gravada ao clicar em Salvar.`
            : "A imagem será removida ao clicar em Salvar.";
    $("#logo_pendente").text(aviso).toggleClass("d-none", !aviso).toggleClass("text-info", !!aviso);
}

/** Lê o arquivo como imagem (o navegador decodifica; arquivo que não é imagem falha aqui). */
function carregarImagem(arquivo) {
    return new Promise((resolver, rejeitar) => {
        const url = URL.createObjectURL(arquivo);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolver(img); };
        img.onerror = () => { URL.revokeObjectURL(url); rejeitar(new Error("imagem")); };
        img.src = url;
    });
}

/** Algum pixel com transparência? (decide entre PNG e JPEG) */
function temTransparencia(contexto, largura, altura) {
    const dados = contexto.getImageData(0, 0, largura, altura).data;
    for (let i = 3; i < dados.length; i += 4) if (dados[i] < 255) return true;
    return false;
}

/** Reduz para o lado maior de 512 px e devolve { dataUrl, bytes }. */
async function reduzir(arquivo) {
    const img = await carregarImagem(arquivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const largura = Math.max(1, Math.round((img.naturalWidth || 1) * escala));
    const altura = Math.max(1, Math.round((img.naturalHeight || 1) * escala));
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const contexto = canvas.getContext("2d");
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(img, 0, 0, largura, altura);
    let dataUrl;
    if (temTransparencia(contexto, largura, altura)) {
        dataUrl = canvas.toDataURL("image/png");
    } else {
        // JPEG não tem transparência: fundo branco por baixo
        const fundo = document.createElement("canvas");
        fundo.width = largura;
        fundo.height = altura;
        const f = fundo.getContext("2d");
        f.fillStyle = "#FFFFFF";
        f.fillRect(0, 0, largura, altura);
        f.drawImage(canvas, 0, 0);
        dataUrl = fundo.toDataURL("image/jpeg", 0.85);
    }
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    return { dataUrl, bytes: Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0) };
}

async function escolher(arquivo) {
    if (!arquivo) return;
    const tipo = String(arquivo.type || "").toLowerCase();
    if (tipo.includes("svg") || /\.svg$/i.test(arquivo.name || "")) {
        Swal.fire({ icon: "warning", title: "Formato não aceito", text: "Imagem SVG não é aceita, por segurança. Envie a logo em JPG, PNG, WebP ou GIF." });
        return;
    }
    if (!FORMATOS.includes(tipo)) {
        Swal.fire({ icon: "warning", title: "Formato não aceito", text: "Envie a logo em JPG, PNG, WebP ou GIF." });
        return;
    }
    if (arquivo.size > LIMITE_ORIGINAL) {
        Swal.fire({ icon: "warning", title: "Arquivo muito grande", text: `O arquivo tem ${tamanho(arquivo.size)}. Escolha uma imagem de até 20 MB (ela é reduzida antes de ser enviada).` });
        return;
    }
    let reduzida;
    try {
        reduzida = await reduzir(arquivo);
    } catch (e) {
        Swal.fire({ icon: "warning", title: "Imagem inválida", text: "Não foi possível abrir o arquivo como imagem. Envie a logo em JPG, PNG, WebP ou GIF." });
        return;
    }
    if (reduzida.bytes > LIMITE) {
        Swal.fire({ icon: "warning", title: "Imagem muito grande", text: `Mesmo reduzida, a imagem ficou com ${tamanho(reduzida.bytes)}; o limite é 1 MB. Use uma imagem mais simples (ex.: a logo com fundo liso).` });
        return;
    }
    estado.pendente = { acao: "gravar", ...reduzida };
    desenhar();
    aoAlterar();
}

/**
 * Cartão "Logo / imagem". registro: { codigo, tem_logo, logo_versao } (vazio na inclusão).
 * aoMudar: chamado quando o usuário escolhe ou remove a imagem (marca o formulário como alterado).
 */
export function iniciarLogo({ registro = null, modo, aoMudar = () => {} }) {
    estado = {
        temLogo: !!registro && registro.tem_logo === "S",
        url: registro && registro.tem_logo === "S" ? urlLogo(registro.codigo, registro.logo_versao) : "",
        pendente: null,
    };
    aoAlterar = aoMudar;
    // Imagem que não carregou (ex.: removida em outra tela): mostra como sem logo
    $("#logo_img").off("error.logo").on("error.logo", function () {
        if (estado.pendente) return;
        estado.temLogo = false;
        desenhar();
    });
    desenhar();
    if (modo === "view") return;

    const abrirSeletor = () => $("#logo_arquivo").trigger("click");
    $("#btn_logo_trocar").on("click", abrirSeletor);
    $("#logo_area").on("click", abrirSeletor).on("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            abrirSeletor();
        }
    });
    $("#logo_arquivo").on("change", async function () {
        const arquivo = this.files && this.files[0];
        this.value = "";
        await escolher(arquivo);
    });
    $("#logo_area")
        .on("dragenter dragover", (e) => { e.preventDefault(); $("#logo_area").addClass("arrastando"); })
        .on("dragleave dragend", () => $("#logo_area").removeClass("arrastando"))
        .on("drop", async (e) => {
            e.preventDefault();
            $("#logo_area").removeClass("arrastando");
            const arquivos = e.originalEvent && e.originalEvent.dataTransfer ? e.originalEvent.dataTransfer.files : null;
            await escolher(arquivos && arquivos[0]);
        });
    $("#btn_logo_remover").on("click", () => {
        // Imagem escolhida e ainda não gravada: só descarta; a gravada é removida ao salvar
        estado.pendente = estado.pendente && estado.pendente.acao === "gravar" && !estado.temLogo ? null : estado.temLogo ? { acao: "remover" } : null;
        desenhar();
        aoAlterar();
    });
}

/** Há troca ou remoção da logo esperando o "Salvar"? */
export function logoPendente() {
    return !!estado.pendente;
}

/**
 * Grava a troca/remoção pendente na rede (depois de gravar os dados). Devolve true quando deu certo ou não havia nada;
 * em erro mostra o aviso da API (403 com o caminho da permissão, 422 com o motivo) e devolve false.
 */
export async function gravarLogoPendente(codigo) {
    if (!estado.pendente) return true;
    const resultado = estado.pendente.acao === "gravar"
        ? await api_requisicao("PUT", `/rede_grupo/${codigo}/logo`, { imagem: estado.pendente.dataUrl })
        : await api_requisicao("DELETE", `/rede_grupo/${codigo}/logo`);
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Os dados foram gravados, mas a logo não");
        return false;
    }
    estado.temLogo = estado.pendente.acao === "gravar";
    estado.url = estado.temLogo ? urlLogo(codigo, resultado.dados && resultado.dados.logo_versao) : "";
    estado.pendente = null;
    desenhar();
    return true;
}
