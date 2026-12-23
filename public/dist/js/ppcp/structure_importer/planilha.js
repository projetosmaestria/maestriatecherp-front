/*
 * Importador de estruturas: leitura da planilha da engenharia (SheetJS, global XLSX), sem consultar a API.
 *
 * lerPlanilha(arquivo) -> { linhas, abaOperacoes } com as linhas no formato de POST /prod_engenharia/importar. Quem
 * confere produtos, unidades, células e recursos é a API (services/ppcp/importacao_estrutura.js).
 *
 * 1ª aba: POS., QTD., BLANQUE (mm²), MATERIAL, DESCRIÇÃO, CÓDIGO, COR, FACES, AS(M²), MARCA, PESO e ETAPA 1..n.
 * 2ª aba (opcional): posição, sequência, operação, tempo em horas e recurso.
 */
const texto = (v) => String(v ?? "").trim();
const cabecalho = (v) => texto(v).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/²/g, "2").replace(/\s+/g, " ");
const chave = (v) => cabecalho(v).replace(/^\d+\s*-\s*/, "");
export const codigoValido = (v) => /^\d+(\.\d+)*$/.test(v);
const decimal = (v) => { const t = texto(v); return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0; };
const seis = (n) => Math.round(n * 1e6) / 1e6;

const COLUNAS = {
    pos: (c) => c === "POS." || c === "POS" || c === "POSICAO", qtd: (c) => ["QTD.", "QTD", "QUANTIDADE"].includes(c), blanque: (c) => c === "BLANQUE",
    material: (c) => c === "MATERIAL", descricao: (c) => c === "DESCRICAO", codigo: (c) => c === "CODIGO", peso: (c) => c.startsWith("PESO"),
    cor: (c) => c === "COR", faces: (c) => c === "FACES", as_m2: (c) => /^AS ?\(M2\)$/.test(c), marca: (c) => c === "MARCA",
};

/** Cor "TIN-05 - Azul": código (sem zeros à esquerda quando é só número) e descrição. */
function lerCor(valor) {
    const partes = /^(\S+)\s+-\s+(.*)$/s.exec(valor) || /^([0-9a-zA-Z]+)\s*-\s*(.*)$/s.exec(valor);
    let codigo = partes ? partes[1] : (/^\d+$/.test(valor) ? valor : "");
    if (/^\d+$/.test(codigo)) codigo = String(parseInt(codigo, 10));
    return { codigo, descricao: partes ? partes[2].trim() : (codigo ? `Cor ${codigo}` : valor) };
}

/** Linhas da 1ª aba (matriz de células) -> itens da estrutura. */
export function lerEstrutura(matriz) {
    const indice = matriz.slice(0, 15).findIndex((l) => l.some((c) => COLUNAS.pos(cabecalho(c)) || ["MATERIAL", "DESCRICAO"].includes(cabecalho(c))));
    if (indice < 0) throw new Error("Não encontrei o cabeçalho da planilha. A 1ª aba precisa das colunas POS., QTD., MATERIAL, DESCRIÇÃO e CÓDIGO nas primeiras 15 linhas.");
    const colunas = {};
    const etapas = [];
    matriz[indice].forEach((celula, i) => {
        const c = cabecalho(celula);
        const nome = Object.keys(COLUNAS).find((k) => COLUNAS[k](c));
        if (nome && colunas[nome] === undefined) colunas[nome] = i;
        else if (c.includes("ETAPA")) etapas.push(i);
    });
    const faltam = [["pos", "POS."], ["qtd", "QTD."], ["descricao", "DESCRIÇÃO"]].filter(([k]) => colunas[k] === undefined).map(([, n]) => n);
    if (faltam.length) throw new Error(`Faltam colunas na 1ª aba: ${faltam.join(", ")}. Baixe a planilha modelo para conferir o formato.`);

    const linhas = [];
    const invalidas = [];
    matriz.slice(indice + 1).forEach((l, n) => {
        const v = (nome) => (colunas[nome] === undefined ? "" : texto(l[colunas[nome]]));
        const code = v("pos");
        if (!code) { if (v("descricao") || v("material")) invalidas.push(indice + 2 + n); return; }
        if (!codigoValido(code)) { invalidas.push(indice + 2 + n); return; }
        // Unidade: MATERIAL com BLANQUE é área (mm² -> m²); só MATERIAL é comprimento em mm; sem MATERIAL é unidade
        const material = v("material");
        const area = decimal(v("blanque"));
        linhas.push({
            code, name: v("descricao"), codigo: v("codigo"), codigo_sax: "", material, marca: v("marca"), peso: v("peso"),
            unit: material ? (area > 0 ? "M2" : "MM") : "UN", qty: material && area > 0 ? String(seis(area / 1000000)) : v("qtd"),
            operacoes: etapas.map((i) => texto(l[i])).filter(Boolean).map((name) => ({ name })),
            cor: v("cor"), area_cor: seis(decimal(v("faces")) * decimal(v("as_m2"))),
        });
    });
    return { linhas: incluirCores(linhas), invalidas };
}

/** A cor da linha vira um componente em m² (faces × área) na posição seguinte à dos componentes dela. */
function incluirCores(linhas) {
    const saida = [...linhas];
    for (const l of linhas) {
        if (!l.cor) continue;
        const prefixo = `${l.code}.`;
        const usados = saida.filter((x) => x.code.startsWith(prefixo)).map((x) => Number(x.code.slice(prefixo.length).split(".")[0]));
        const cor = lerCor(l.cor);
        saida.push({
            code: `${prefixo}${Math.max(0, ...usados) + 1}`, name: cor.descricao, codigo: cor.codigo, codigo_sax: cor.codigo, material: "", marca: l.marca, peso: "0",
            unit: "M2", qty: String(l.area_cor || 1), operacoes: [], is_cor: true, codigo_cor_original: cor.codigo,
        });
    }
    const partes = (c) => c.split(".").map(Number);
    return saida.map(({ cor, area_cor, ...l }) => l).sort((a, b) => {
        const [x, y] = [partes(a.code), partes(b.code)];
        for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (x[i] !== y[i]) return x[i] - y[i];
        return x.length - y.length;
    });
}

/**
 * Operações da 2ª aba: completam com tempo e recurso a ETAPA de mesmo nome; as que não estão na 1ª aba entram depois.
 * Devolve as posições da 2ª aba que não existem na estrutura.
 */
export function juntarOperacoes(linhas, matriz) {
    const semLinha = new Set();
    const porCode = new Map(linhas.map((l) => [l.code, l]));
    const lidas = matriz.map((l) => ({ code: texto(l[0]), seq: decimal(l[1]), name: texto(l[2]), tempo: texto(l[3]), recurso: texto(l[4]) }))
        .filter((o) => codigoValido(o.code) && o.name).sort((a, b) => a.seq - b.seq);
    for (const o of lidas) {
        const linha = porCode.get(o.code);
        if (!linha) { semLinha.add(o.code); continue; }
        const mesma = linha.operacoes.find((x) => chave(x.name) === chave(o.name) && x.tempo === undefined);
        if (mesma) Object.assign(mesma, { tempo: o.tempo, recurso: o.recurso });
        else linha.operacoes.push({ name: o.name, tempo: o.tempo, recurso: o.recurso });
    }
    return [...semLinha];
}

/** Célula de hora do Excel chega como fração do dia: usa o texto mostrado ("00:30"); as demais usam o valor. */
function matrizDaAba(aba) {
    const valores = window.XLSX.utils.sheet_to_json(aba, { header: 1, defval: "", blankrows: true });
    const formatados = window.XLSX.utils.sheet_to_json(aba, { header: 1, defval: "", blankrows: true, raw: false });
    return valores.map((l, i) => l.map((v, j) => (typeof v === "number" && /^\d{1,3}:\d{2}(:\d{2})?$/.test(texto((formatados[i] || [])[j])) ? formatados[i][j] : v)));
}

export async function lerPlanilha(arquivo) {
    if (!window.XLSX) throw new Error("O leitor de planilhas não carregou. Confira a internet e recarregue a página.");
    let pasta;
    try {
        pasta = window.XLSX.read(new Uint8Array(await arquivo.arrayBuffer()), { type: "array" });
    } catch {
        throw new Error("Não foi possível abrir o arquivo. Envie uma planilha do Excel (XLSX ou XLS) sem senha.");
    }
    const { linhas, invalidas } = lerEstrutura(matrizDaAba(pasta.Sheets[pasta.SheetNames[0]]));
    if (!linhas.length) throw new Error("A 1ª aba não tem nenhuma linha com a posição (POS.) no formato 1, 1.1, 1.1.2.");
    const semLinha = pasta.SheetNames.length > 1 ? juntarOperacoes(linhas, matrizDaAba(pasta.Sheets[pasta.SheetNames[1]])) : [];
    const avisos = [];
    if (invalidas.length) avisos.push(`Linhas da 1ª aba ignoradas, por estarem sem posição válida: ${invalidas.slice(0, 20).join(", ")}${invalidas.length > 20 ? "..." : ""}`);
    if (semLinha.length) avisos.push(`Operações da 2ª aba ignoradas, porque a posição não está na estrutura: ${semLinha.join(", ")}`);
    return { linhas, avisos };
}
