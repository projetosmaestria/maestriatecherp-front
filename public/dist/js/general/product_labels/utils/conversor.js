/*
 * Conversão de qualquer imagem que o navegador abre (PNG, JPG, BMP, GIF) em bitmap monocromático (1 bit por pixel),
 * o único formato que a impressora de etiquetas aceita (o desktop pedia o .bmp já monocromático). A API confere o
 * resultado de novo.
 *
 *   const r = await converter(arquivo, { limiar: 128, inverter: false, larguraMaxima: 600 })
 *   r = { bmp: Uint8Array, base64, largura, altura, reduzida, pontos: Uint8Array (1 = preto) }
 */

const LARGURA_MAXIMA = 600;

function carregar(arquivo) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(arquivo);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("O navegador não conseguiu abrir este arquivo como imagem.")); };
        img.src = url;
    });
}

/** Pontos pretos (1) e brancos (0) a partir dos pixels: transparente conta como branco. */
function limiarizar(dados, limiar, inverter) {
    const pontos = new Uint8Array(dados.length / 4);
    for (let i = 0; i < pontos.length; i++) {
        const [r, g, b, a] = [dados[i * 4], dados[i * 4 + 1], dados[i * 4 + 2], dados[i * 4 + 3]];
        const luz = a < 128 ? 255 : 0.299 * r + 0.587 * g + 0.114 * b;
        const preto = luz < limiar;
        pontos[i] = (inverter ? !preto : preto) ? 1 : 0;
    }
    return pontos;
}

/** BMP de 1 bit, como os que o desktop grava: paleta 0 = preto, 1 = branco, linhas de baixo para cima. */
export function montarBmp(pontos, largura, altura) {
    const bytesLinha = Math.ceil(largura / 32) * 4;
    const inicio = 62;
    const bmp = new Uint8Array(inicio + bytesLinha * altura);
    const v = new DataView(bmp.buffer);
    bmp[0] = 0x42; bmp[1] = 0x4d;
    v.setUint32(2, bmp.length, true);
    v.setUint32(10, inicio, true);
    v.setUint32(14, 40, true);
    v.setInt32(18, largura, true);
    v.setInt32(22, altura, true);
    v.setUint16(26, 1, true);
    v.setUint16(28, 1, true);
    v.setUint32(34, bytesLinha * altura, true);
    v.setUint32(38, 3780, true);
    v.setUint32(42, 3780, true);
    v.setUint32(46, 2, true);
    v.setUint32(58, 0x00ffffff, true);
    for (let y = 0; y < altura; y++) {
        const linha = inicio + (altura - 1 - y) * bytesLinha;
        for (let x = 0; x < largura; x++) {
            if (!pontos[y * largura + x]) bmp[linha + (x >> 3)] |= 0x80 >> (x & 7);
        }
    }
    return bmp;
}

const paraBase64 = (bytes) => {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
};

/** Converte o arquivo. A imagem maior que `larguraMaxima` é reduzida, mantendo a proporção. */
export async function converter(arquivo, { limiar = 128, inverter = false, larguraMaxima = LARGURA_MAXIMA } = {}) {
    const img = await carregar(arquivo);
    const escala = Math.min(1, larguraMaxima / Math.max(img.naturalWidth, img.naturalHeight));
    const largura = Math.max(1, Math.round(img.naturalWidth * escala));
    const altura = Math.max(1, Math.round(img.naturalHeight * escala));
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = escala < 1;
    ctx.drawImage(img, 0, 0, largura, altura);
    const pontos = limiarizar(ctx.getImageData(0, 0, largura, altura).data, limiar, inverter);
    const bmp = montarBmp(pontos, largura, altura);
    return { bmp, base64: paraBase64(bmp), largura, altura, reduzida: escala < 1, pontos };
}

/** Desenha os pontos num canvas (para a prévia ampliada, sem suavizar). */
export function desenharPontos(canvas, pontos, largura, altura) {
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    const imagem = ctx.createImageData(largura, altura);
    for (let i = 0; i < pontos.length; i++) {
        const c = pontos[i] ? 0 : 255;
        imagem.data.set([c, c, c, 255], i * 4);
    }
    ctx.putImageData(imagem, 0, 0);
}
