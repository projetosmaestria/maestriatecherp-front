import { escapar } from "../../helpers/acoes_registro.js";

/* Arquivos das Pendências e dos Documentos com o contador: leitura dos escolhidos e download. A API confere o tipo pelo conteúdo. */

const mb = (n) => `${Math.floor(n / 1048576)} MB`;
export const tamanho = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024)).toLocaleString("pt-BR")} KB`);
const extensao = (nome) => (/\.([a-z0-9]+)$/i.exec(nome) || ["", ""])[1].toLowerCase();
// Só estes abrem no navegador; os demais (Word, Excel, XML, ZIP...) são sempre baixados
const NO_NAVEGADOR = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
export const abreNoNavegador = (nome) => !!NO_NAVEGADOR[extensao(nome)];
const ICONES = { pdf: "fa-file-pdf", jpg: "fa-file-image", jpeg: "fa-file-image", png: "fa-file-image", doc: "fa-file-word", docx: "fa-file-word", xls: "fa-file-excel", xlsx: "fa-file-excel", xml: "fa-file-code", zip: "fa-file-archive" };
export const icone = (nome) => ICONES[extensao(nome)] || "fa-file-alt";

/** Prepara o campo de arquivo com os tipos e os limites da API. */
export function prepararCampo($campo, $ajuda, o, inicio = "Opcional. ") {
    $campo.attr("accept", o.extensoes.map((e) => `.${e}`).join(","));
    $ajuda.text(`${inicio}Até ${o.max_arquivos} arquivos de ${mb(o.limite)}: PDF, imagem, Word, Excel, TXT, XML ou ZIP.`);
}

/** Problemas dos arquivos escolhidos (lista de textos). */
export function conferir(arquivos, o) {
    const erros = [];
    if (arquivos.length > o.max_arquivos) erros.push(`Arquivos: escolha até ${o.max_arquivos}`);
    arquivos.forEach((a) => {
        if (!o.extensoes.includes(extensao(a.name))) erros.push(`${a.name}: tipo não aceito`);
        else if (a.size > o.limite) erros.push(`${a.name}: passa de ${mb(o.limite)}`);
        else if (!a.size) erros.push(`${a.name}: está vazio`);
    });
    if (!erros.length && arquivos.reduce((s, a) => s + a.size, 0) > o.limite_total) erros.push(`Os arquivos somam mais de ${mb(o.limite_total)}: envie em partes`);
    return erros;
}

export const ler = (arquivos) => Promise.all(arquivos.map((a) => new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve({ nome: a.name, conteudo: String(leitor.result || "") });
    leitor.onerror = () => reject(new Error(`Não foi possível ler ${a.name}. Escolha de novo.`));
    leitor.readAsDataURL(a);
})));

/** Abre (PDF e imagem) ou baixa o anexo pela API, que precisa dos cabeçalhos do login. */
export async function abrirAnexo(url, nome, baixar = false) {
    const nova = !baixar && abreNoNavegador(nome) ? window.open("", "_blank") : null;
    try {
        const resposta = await fetch(`${api_url}${url}`, { headers });
        if (!resposta.ok) throw new Error(String((await resposta.json().catch(() => ({}))).message || "Não foi possível abrir o arquivo.").replace(/<[^>]+>/g, " "));
        const endereco = URL.createObjectURL(new Blob([await resposta.blob()], { type: NO_NAVEGADOR[extensao(nome)] || "application/octet-stream" }));
        if (nova) nova.location.href = endereco;
        else {
            const a = document.createElement("a");
            a.href = endereco;
            a.download = nome;
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(endereco), 60000);
    } catch (e) {
        if (nova) nova.close();
        toastr["error"](escapar(e.message));
    }
}
