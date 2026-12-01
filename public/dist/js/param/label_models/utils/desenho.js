/*
 * Desenho do layout da etiqueta em SVG (medidas em mm no viewBox), usado pelo editor e pela miniatura da prévia.
 * Segue as regras do PDF da API (api/services/etiquetas/pdf.js): caixa do elemento fica onde foi desenhada e a rotação
 * gira o conteúdo dentro dela; texto com as fontes de mesmas medidas que Helvetica/Times/Courier (Arimo, Tinos,
 * Cousine); "reduzir" diminui a fonte até caber, "cortar" mostra uma linha com reticências. Códigos de barras, QR e
 * DataMatrix são ilustrações (o desenho real sai no "Pré-visualizar PDF"). A seta segue o desenho do PDF (mesmos
 * pontos e ângulos: C 0°, CD 45°, D 90°, BD 135°, B 180°, BE 225°, E 270°, CE 315°).
 */

export const PT_MM = 25.4 / 72;
const FONTES = { sans: "Arimo, 'Liberation Sans', Helvetica, Arial, sans-serif", serif: "Tinos, 'Liberation Serif', 'Times New Roman', serif", mono: "Cousine, 'Liberation Mono', 'Courier New', monospace" };
const ALINHA = { esquerda: "left", centro: "center", direita: "right", justificado: "justify" };
const VERTICAL = { topo: "flex-start", meio: "center", base: "flex-end" };

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Troca {grupo.campo} pelos valores (modo "variáveis": deixa as chaves à vista). */
export function aplicar(texto, valores, mostrarChaves) {
    return String(texto ?? "").replace(/\{([a-z_]+\.[a-z0-9_]+)\}/g, (m, chave) => (mostrarChaves ? m : valores[chave] ?? ""));
}

function textoDo(e, valores, mostrarChaves) {
    if (e.ocultar_vazio && !mostrarChaves) {
        const chaves = e.tipo === "variavel" ? [e.chave] : [...String(e.texto || "").matchAll(/\{([a-z_]+\.[a-z0-9_]+)\}/g)].map((m) => m[1]);
        if (chaves.length && chaves.every((c) => String(valores[c] ?? "").trim() === "")) return "";
    }
    const t = e.tipo === "variavel"
        ? `${aplicar(e.prefixo, valores, mostrarChaves)}${mostrarChaves ? `{${e.chave}}` : valores[e.chave] ?? ""}${aplicar(e.sufixo, valores, mostrarChaves)}`
        : aplicar(e.texto, valores, mostrarChaves);
    return e.maiusculas && !mostrarChaves ? t.toLocaleUpperCase("pt-BR") : t;
}

// Barras ilustrativas a partir do valor (sempre as mesmas para o mesmo texto)
function barrasFalsas(valor, w, h) {
    let semente = 7;
    for (const c of String(valor)) semente = (semente * 31 + c.charCodeAt(0)) % 9973;
    const partes = [];
    let x = 0;
    const modulo = w / 95;
    while (x < w - modulo) {
        semente = (semente * 1103 + 12345) % 65536;
        const larg = modulo * (1 + (semente % 3));
        if (partes.length % 2 === 0) partes.push(`<rect x="${x.toFixed(3)}" y="0" width="${larg.toFixed(3)}" height="${h.toFixed(3)}"/>`);
        else partes.push("");
        x += larg + modulo * (1 + ((semente >> 3) % 2));
    }
    return partes.join("");
}

function matrizFalsa(valor, lado, qr) {
    const n = qr ? 25 : 18;
    const m = lado / n;
    let semente = 11;
    for (const c of String(valor)) semente = (semente * 17 + c.charCodeAt(0)) % 7919;
    const partes = [];
    const finder = (cx, cy) => `<rect x="${cx * m}" y="${cy * m}" width="${7 * m}" height="${7 * m}"/><rect x="${(cx + 1) * m}" y="${(cy + 1) * m}" width="${5 * m}" height="${5 * m}" fill="#fff"/><rect x="${(cx + 2) * m}" y="${(cy + 2) * m}" width="${3 * m}" height="${3 * m}"/>`;
    for (let l = 0; l < n; l++) {
        for (let c = 0; c < n; c++) {
            if (qr && ((l < 8 && c < 8) || (l < 8 && c > n - 9) || (l > n - 9 && c < 8))) continue;
            if (!qr && (c === 0 || l === n - 1)) { partes.push(`<rect x="${c * m}" y="${l * m}" width="${m}" height="${m}"/>`); continue; }
            if (!qr && (l === 0 || c === n - 1)) { if ((l + c) % 2 === 0) partes.push(`<rect x="${c * m}" y="${l * m}" width="${m}" height="${m}"/>`); continue; }
            semente = (semente * 1103 + 12345) % 65536;
            if (semente % 2) partes.push(`<rect x="${c * m}" y="${l * m}" width="${m + 0.01}" height="${m + 0.01}"/>`);
        }
    }
    if (qr) partes.push(finder(0, 0), finder(n - 7, 0), finder(0, n - 7));
    return partes.join("");
}

const ANGULOS_SETA = { C: 0, CD: 45, D: 90, BD: 135, B: 180, BE: 225, E: 270, CE: 315 };
const TEXTOS_SETA = { CIMA: "C", BAIXO: "B", DIREITA: "D", ESQUERDA: "E", "CIMA E DIREITA": "CD", "CIMA E ESQUERDA": "CE", "BAIXO E DIREITA": "BD", "BAIXO E ESQUERDA": "BE" };
const PONTOS_SETA = [[0, -0.5], [0.38, -0.08], [0.14, -0.08], [0.14, 0.5], [-0.14, 0.5], [-0.14, -0.08], [-0.38, -0.08]];

function direcaoSeta(valor) {
    const t = String(valor ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    return ANGULOS_SETA[t] !== undefined ? t : TEXTOS_SETA[t] || "";
}

/** Conteúdo do elemento numa caixa w × h (mm) com a origem no canto da caixa (sem a rotação). */
function conteudo(e, valores, w, h, mostrarChaves) {
    if (e.tipo === "texto" || e.tipo === "variavel") {
        const texto = textoDo(e, valores, mostrarChaves);
        const tamanho = (Number(e.tamanho) || 10) * PT_MM;
        const escala = (Number(e.escala) || 100) / 100;
        const cortar = e.ajuste === "cortar";
        const linhas = Number(e.linhas_max) > 0 ? Number(e.linhas_max) : 0;
        const estilo = [
            `font-family:${FONTES[e.fonte] || FONTES.sans}`, `font-size:${tamanho.toFixed(3)}px`, "line-height:1.15",
            `font-weight:${e.negrito ? 700 : 400}`, `font-style:${e.italico ? "italic" : "normal"}`, `color:${e.cor || "#000"}`,
            `text-align:${ALINHA[e.alinhamento] || "left"}`, "white-space:" + (cortar ? "nowrap" : "pre-wrap"), "overflow-wrap:anywhere",
            cortar ? "overflow:hidden;text-overflow:ellipsis" : "",
            linhas && !cortar ? `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${linhas};overflow:hidden` : "",
            `width:${(w / escala).toFixed(3)}px`, escala !== 1 ? `transform:scaleX(${escala});transform-origin:0 0` : "",
        ].filter(Boolean).join(";");
        return `<foreignObject x="0" y="0" width="${w}" height="${h}" overflow="hidden">
            <div xmlns="http://www.w3.org/1999/xhtml" class="et-caixa-texto" data-ajuste="${escapar(e.ajuste || "quebrar")}" data-tamanho="${tamanho}"
                style="width:${w}px;height:${h}px;display:flex;flex-direction:column;justify-content:${VERTICAL[e.vertical] || "flex-start"};overflow:hidden">
                <div class="et-texto" style="${estilo}">${escapar(texto)}</div>
            </div></foreignObject>`;
    }
    if (e.tipo === "barras") {
        const valor = aplicar(e.valor, valores, false) || "0000000000";
        const altTexto = e.mostrar_texto !== false ? (Number(e.tamanho_texto) || 8) * PT_MM * 1.15 : 0;
        const altBarras = Math.max(h - altTexto, h * 0.3);
        const legenda = mostrarChaves ? e.valor : valor;
        return `<g fill="#000">${barrasFalsas(valor, w, altBarras)}</g>${altTexto ? `<text x="${w / 2}" y="${altBarras + altTexto * 0.8}" font-size="${((Number(e.tamanho_texto) || 8) * PT_MM).toFixed(3)}" text-anchor="middle" font-family="${FONTES.sans}">${escapar(legenda)}</text>` : ""}`;
    }
    if (e.tipo === "qrcode" || e.tipo === "datamatrix") {
        const lado = Math.min(w, h);
        return `<g transform="translate(${(w - lado) / 2} ${(h - lado) / 2})" fill="#000">${matrizFalsa(aplicar(e.valor, valores, false), lado, e.tipo === "qrcode")}</g>`;
    }
    if (e.tipo === "imagem") {
        if (e.origem === "arquivo" && e.dados) return `<image href="${escapar(e.dados)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="${e.ajuste === "preencher" ? "none" : "xMidYMid meet"}"/>`;
        const fs = Math.min(3, h / 3);
        return `<rect x="0" y="0" width="${w}" height="${h}" fill="#f1f3f5" stroke="#adb5bd" stroke-width="0.2" stroke-dasharray="1 0.6"/>
            <text x="${w / 2}" y="${h / 2 + fs / 3}" font-size="${fs}" text-anchor="middle" fill="#6c757d" font-family="${FONTES.sans}">${e.origem === "arquivo" ? "Imagem" : "Logo da empresa"}</text>`;
    }
    if (e.tipo === "seta") {
        // No modo "variáveis" (sem valores), a seta do endereço aparece para cima
        const direcao = direcaoSeta(aplicar(e.valor, valores, false)) || (mostrarChaves ? "C" : "");
        if (!direcao) return "";
        const angulo = ANGULOS_SETA[direcao];
        const lado = Math.min(w, h) * (angulo % 90 ? 0.8 : 1);
        const pontos = PONTOS_SETA.map(([x, y]) => `${(x * lado).toFixed(3)},${(y * lado).toFixed(3)}`).join(" ");
        return `<g transform="translate(${w / 2} ${h / 2}) rotate(${angulo})"><polygon points="${pontos}" fill="${e.cor || "#000"}"/></g>`;
    }
    if (e.tipo === "retangulo") {
        const r = Number(e.raio) || 0;
        const esp = Number(e.espessura) || 0.3;
        return e.preenchido
            ? `<rect x="0" y="0" width="${w}" height="${h}" rx="${r}" fill="${e.cor || "#000"}"/>`
            : `<rect x="${esp / 2}" y="${esp / 2}" width="${Math.max(w - esp, 0)}" height="${Math.max(h - esp, 0)}" rx="${r}" fill="none" stroke="${e.cor || "#000"}" stroke-width="${esp}"/>`;
    }
    return "";
}

/** SVG de um elemento (grupo com a posição); a linha vai de (x, y) a (x + largura, y + altura). */
export function svgElemento(e, valores = {}, { mostrarChaves = false } = {}) {
    if (e.tipo === "linha") {
        return `<line x1="${e.x}" y1="${e.y}" x2="${e.x + (Number(e.largura) || 0)}" y2="${e.y + (Number(e.altura) || 0)}" stroke="${e.cor || "#000"}" stroke-width="${Number(e.espessura) || 0.3}"/>`;
    }
    const W = Number(e.largura) || 1;
    const H = Number(e.altura) || 1;
    const rot = Number(e.rotacao) || 0;
    const deitado = rot === 90 || rot === 270;
    const w = deitado ? H : W;
    const h = deitado ? W : H;
    const transformacao = `translate(${e.x + W / 2} ${e.y + H / 2})${rot ? ` rotate(${rot})` : ""} translate(${-w / 2} ${-h / 2})`;
    return `<g transform="${transformacao}">${conteudo(e, valores, w, h, mostrarChaves)}</g>`;
}

/** Ajusta os textos "reduzir" (diminui a fonte até caber, mínimo 4 pt) depois que o SVG está na página. */
export function ajustarTextos(raiz) {
    raiz.querySelectorAll('.et-caixa-texto[data-ajuste="reduzir"]').forEach((caixa) => {
        const texto = caixa.querySelector(".et-texto");
        let tamanho = Number(caixa.dataset.tamanho);
        const minimo = 4 * PT_MM;
        texto.style.fontSize = `${tamanho}px`;
        let voltas = 0;
        while (tamanho > minimo && (texto.scrollHeight > caixa.clientHeight + 0.05 || texto.scrollWidth > texto.clientWidth + 0.05) && voltas++ < 80) {
            tamanho = Math.max(minimo, tamanho - 0.5 * PT_MM);
            texto.style.fontSize = `${tamanho}px`;
        }
    });
}

/** SVG completo de uma etiqueta (miniatura), com o fundo branco e a borda. */
export function svgEtiqueta(midia, layout, valores = {}, { classe = "", mostrarChaves = false } = {}) {
    const W = midia.etiqueta.largura;
    const H = midia.etiqueta.altura;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${classe}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Etiqueta de ${W} × ${H} mm">
        <rect x="0" y="0" width="${W}" height="${H}" fill="#fff" stroke="#ced4da" stroke-width="${Math.max(W, H) / 300}"/>
        <defs><clipPath id="clip-et-${classe || "m"}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
        <g clip-path="url(#clip-et-${classe || "m"})">${((layout && layout.elementos) || []).map((e) => svgElemento(e, valores, { mostrarChaves })).join("")}</g>
    </svg>`;
}

/** Valores de exemplo do catálogo da origem (GET /etiquetas/catalogo/:origem). */
export function exemplosDoCatalogo(catalogo) {
    const valores = { "volume.numero": "1", "volume.total": "3", "volume.texto": "1/3", "geral.copia": "1" };
    for (const g of (catalogo && catalogo.grupos) || []) for (const v of g.variaveis) if (v.exemplo !== undefined && !(v.chave in valores && v.chave.startsWith("volume."))) valores[v.chave] = v.exemplo;
    return valores;
}
