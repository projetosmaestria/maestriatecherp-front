// O SAX desktop grava a cor no formato TColor do Delphi: inteiro BGR (0x00BBGGRR).
// O <input type="color"> e o CSS usam #RRGGBB; converta sempre por aqui para as cores não trocarem de canal.

function corParaHex(cor) {
    const valor = Number(cor) || 0;
    const r = valor & 0xff;
    const g = (valor >> 8) & 0xff;
    const b = (valor >> 16) & 0xff;
    return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
}

function hexParaCor(hex) {
    const limpo = String(hex || "").replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(limpo)) return 0;
    const r = parseInt(limpo.slice(0, 2), 16);
    const g = parseInt(limpo.slice(2, 4), 16);
    const b = parseInt(limpo.slice(4, 6), 16);
    return (b << 16) | (g << 8) | r;
}

// Texto legível sobre a cor de fundo (preto em cores claras, branco nas escuras)
function corDoTexto(hex) {
    const limpo = String(hex || "").replace("#", "");
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(limpo.slice(i, i + 2), 16) || 0);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111827" : "#ffffff";
}

export { corParaHex, hexParaCor, corDoTexto };
