import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { avisarErroEtiquetas } from "../../../helpers/etiquetas.js";
import { svgElemento, svgEtiqueta, ajustarTextos, exemplosDoCatalogo, escapar } from "../utils/desenho.js";
import { copiarModelo, previaModelo, calibracaoModelo } from "../utils/acoes.js";
import { exportarConfiguracao } from "../utils/transferencia.js";

/*
 * Editor do modelo de etiqueta (criar, editar e visualizar num módulo só). A etiqueta é um SVG com o viewBox em mm;
 * arrastar e redimensionar com o interact.js (carregado pelo controller). O layout gravado segue o formato da API
 * (api/docs/etiquetas/02_fase1_api.md, seção 4); a fidelidade final é conferida em "Pré-visualizar PDF".
 */

const base = () => window.base_url || "";
const num = (v, padrao = 0) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Number(v) : padrao);
const arred = (v, casas = 2) => Math.round(v * 10 ** casas) / 10 ** casas;
const mm = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const NOMES = { texto: "Texto", variavel: "Variável", barras: "Código de barras", qrcode: "QR Code", datamatrix: "DataMatrix", imagem: "Imagem", linha: "Linha", retangulo: "Retângulo", seta: "Seta" };
const ICONES = { texto: "fa-font", variavel: "fa-code", barras: "fa-barcode", qrcode: "fa-qrcode", datamatrix: "fa-th", imagem: "fa-image", linha: "fa-minus", retangulo: "fa-square", seta: "fa-location-arrow" };
const UNIDADE_AJUDA = {
    DOCUMENTO: "Uma etiqueta por pedido, nota ou endereço do estoque, vezes as cópias.",
    VOLUME: "Uma por volume (1/3, 2/3…). Sem volumes no documento, a quantidade é informada na geração.",
    ITEM: "Uma por item do documento, vezes as cópias de cada item.",
    QUANTIDADE: "Uma por unidade da quantidade do item (12 peças = 12 etiquetas).",
};

const estado = {
    modo: "create", leitura: false, sistema: false,
    modelo: null, gabaritos: [], catalogos: {}, valores: {},
    selecionado: null, zoom: 4, grade: true, passo: 0.5, exemplo: true,
    desfazer: [], refazer: [], alterado: false, campoAtivo: null,
};

/* ------------------------------------------------------------------ dados */

function midiaAtual() {
    return estado.modelo.midia;
}

function elementos() {
    return estado.modelo.layout.elementos;
}

function elemento(id) {
    return elementos().find((e) => e.id === id) || null;
}

function novoId(tipo) {
    const usados = new Set(elementos().map((e) => e.id));
    let n = 1;
    while (usados.has(`${tipo}${n}`)) n++;
    return `${tipo}${n}`;
}

let temporizadorHistorico = null;
let historicoPendente = false;

function marcarAlterado() {
    estado.alterado = true;
}

function guardarHistorico() {
    historicoPendente = false;
    estado.desfazer.push(JSON.stringify(estado.modelo.layout));
    if (estado.desfazer.length > 80) estado.desfazer.shift();
    estado.refazer = [];
    marcarAlterado();
}

// Mudanças digitadas no painel: um passo de "desfazer" por pausa na digitação
function guardarHistoricoAdiado() {
    if (!historicoPendente) { guardarHistorico(); historicoPendente = true; }
    clearTimeout(temporizadorHistorico);
    temporizadorHistorico = setTimeout(() => (historicoPendente = false), 700);
}

function voltarHistorico(de, para) {
    if (!de.length) return;
    para.push(JSON.stringify(estado.modelo.layout));
    estado.modelo.layout = JSON.parse(de.pop());
    if (estado.selecionado && !elemento(estado.selecionado)) estado.selecionado = null;
    marcarAlterado();
    desenharTudo();
}

/* ------------------------------------------------------------------ catálogos */

async function catalogo(origem) {
    if (!estado.catalogos[origem]) {
        const r = await api_requisicao("GET", `/etiquetas/catalogo/${origem}`);
        estado.catalogos[origem] = r.ok ? r.dados : { grupos: [], unidades: [] };
    }
    return estado.catalogos[origem];
}

function variavelDef(chave) {
    for (const g of (estado.catalogos[estado.modelo.origem] || {}).grupos || []) {
        const v = g.variaveis.find((x) => x.chave === chave);
        if (v) return v;
    }
    return null;
}

/* ------------------------------------------------------------------ desenho */

const editavel = () => !estado.leitura && !estado.sistema;

function reguas() {
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const z = estado.zoom;
    const marcas = (total, horizontal) => {
        const partes = [];
        const passoTexto = z < 3 ? 20 : z < 6 ? 10 : 5;
        for (let i = 0; i <= Math.floor(total); i++) {
            const p = 24 + i * z;
            const tam = i % 10 === 0 ? 10 : i % 5 === 0 ? 6 : 3;
            if (z < 2.5 && i % 5) continue;
            partes.push(horizontal ? `<line x1="${p}" y1="22" x2="${p}" y2="${22 - tam}" stroke="#94a3b8" stroke-width="1"/>` : `<line x1="22" y1="${p}" x2="${22 - tam}" y2="${p}" stroke="#94a3b8" stroke-width="1"/>`);
            if (i % passoTexto === 0) partes.push(horizontal ? `<text x="${p + 2}" y="9" font-size="9" fill="#475569">${i}</text>` : `<text x="2" y="${p + 9}" font-size="9" fill="#475569">${i}</text>`);
        }
        return partes.join("");
    };
    const larg = W * z + 48;
    const alt = H * z + 48;
    $("#ee_regua_h").html(`<svg width="${larg}" height="22" aria-hidden="true">${marcas(W, true)}</svg>`);
    $("#ee_regua_v").html(`<svg width="22" height="${alt}" aria-hidden="true">${marcas(H, false)}</svg>`);
}

function caixaDoElemento(e) {
    if (e.tipo !== "linha") return { x: e.x, y: e.y, w: Math.max(num(e.largura), 0.5), h: Math.max(num(e.altura), 0.5) };
    const x1 = e.x; const y1 = e.y; const x2 = e.x + num(e.largura); const y2 = e.y + num(e.altura);
    const folga = 1;
    return { x: Math.min(x1, x2) - (x1 === x2 ? folga : 0), y: Math.min(y1, y2) - (y1 === y2 ? folga : 0), w: Math.max(Math.abs(x2 - x1), x1 === x2 ? folga * 2 : 0.5), h: Math.max(Math.abs(y2 - y1), y1 === y2 ? folga * 2 : 0.5) };
}

function htmlElemento(e) {
    const c = caixaDoElemento(e);
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const fora = e.x < -0.01 || e.y < -0.01 || (e.tipo !== "linha" && (e.x + num(e.largura) > W + 0.01 || e.y + num(e.altura) > H + 0.01));
    const esp = 1.5 / estado.zoom;
    return `${svgElemento(e, estado.valores, { mostrarChaves: !estado.exemplo })}
        <rect class="ee-alvo${fora ? " ee-fora" : ""}" data-id="${escapar(e.id)}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" stroke-width="${esp}" vector-effect="non-scaling-stroke"/>`;
}

function desenharElemento(id) {
    const e = elemento(id);
    const $g = $(`#ee_svg g.ee-el[data-id="${CSS.escape(id)}"]`);
    if (!e || !$g.length) return desenharTudo();
    $g.html(htmlElemento(e));
    ajustarTextos($g[0]);
}

function desenharEtiqueta() {
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const z = estado.zoom;
    const grade = estado.grade && z >= 2 ? `
        <defs>
            <pattern id="ee_grade_1" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="#e2e8f0" stroke-width="${0.6 / z}"/></pattern>
            <pattern id="ee_grade_5" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#ee_grade_1)"/><path d="M 5 0 L 0 0 0 5" fill="none" stroke="#cbd5e1" stroke-width="${1 / z}"/></pattern>
        </defs>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#ee_grade_5)" pointer-events="none"/>` : "";
    $("#ee_palco").toggleClass("leitura", !editavel()).html(`
        <svg id="ee_svg" xmlns="http://www.w3.org/2000/svg" width="${W * z}" height="${H * z}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Etiqueta de ${mm(W)} × ${mm(H)} mm">
            <rect x="0" y="0" width="${W}" height="${H}" fill="#fff" class="ee-fundo"/>
            ${grade}
            <defs><clipPath id="ee_recorte"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
            <g id="ee_elementos">${elementos().map((e) => `<g class="ee-el${e.id === estado.selecionado ? " selecionado" : ""}" data-id="${escapar(e.id)}">${htmlElemento(e)}</g>`).join("")}</g>
        </svg>`);
    ajustarTextos($("#ee_svg")[0]);
}

function desenharTudo() {
    desenharEtiqueta();
    reguas();
    desenharPropriedades();
    $("#ee_zoom_texto").text(`${Math.round(estado.zoom / 3.78 * 100)}%`);
    $(".ee-pequena-etiqueta").html(svgEtiqueta(midiaAtual(), estado.modelo.layout, estado.valores, { classe: "ee-mini" }));
    setTimeout(() => document.querySelectorAll(".ee-pequena-etiqueta svg").forEach(ajustarTextos), 30);
}

function ajustarZoom() {
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const area = $("#ee_area");
    const largura = (area.width() || 600) - 22 - 48;
    const altura = Math.max(Math.min(window.innerHeight * 0.72, 760) - 22 - 48, 300);
    estado.zoom = Math.max(1, Math.min(20, Math.min(largura / W, altura / H)));
}

/* ------------------------------------------------------------------ seleção e propriedades */

function selecionar(id) {
    estado.selecionado = id;
    $("#ee_svg g.ee-el").removeClass("selecionado");
    if (id) $(`#ee_svg g.ee-el[data-id="${CSS.escape(id)}"]`).addClass("selecionado");
    desenharPropriedades();
}

const campo = (rotulo, html, classe = "") => `<div class="form-group ${classe}"><label>${rotulo}</label>${html}</div>`;
const entrada = (prop, valor, extra = "") => `<input type="number" class="form-control" data-prop="${prop}" value="${escapar(valor)}" step="0.1" ${extra}>`;
const caixa = (prop, rotulo, marcado) => `<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="ee_p_${prop}" data-prop="${prop}" ${marcado ? "checked" : ""}><label class="custom-control-label" for="ee_p_${prop}">${rotulo}</label></div>`;
const opcoes = (prop, lista, atual) => `<select class="form-control" data-prop="${prop}">${lista.map(([v, t]) => `<option value="${escapar(v)}" ${String(v) === String(atual) ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;

function propriedadesTexto(e) {
    return `
        ${e.tipo === "texto"
            ? campo("Texto (variáveis entre chaves, ex.: {pedido.numero})", `<textarea class="form-control" rows="3" data-prop="texto" data-insere="1">${escapar(e.texto)}</textarea>`)
            : `${campo("Variável", `<select class="form-control" data-prop="chave">${((estado.catalogos[estado.modelo.origem] || {}).grupos || []).map((g) => `<optgroup label="${escapar(g.grupo)}">${g.variaveis.map((v) => `<option value="${escapar(v.chave)}" ${v.chave === e.chave ? "selected" : ""}>${escapar(v.rotulo)}</option>`).join("")}</optgroup>`).join("")}</select>`)}
               <div class="ee-linha">${campo("Antes", `<input type="text" class="form-control" data-prop="prefixo" data-insere="1" value="${escapar(e.prefixo)}">`)}${campo("Depois", `<input type="text" class="form-control" data-prop="sufixo" data-insere="1" value="${escapar(e.sufixo)}">`)}</div>`}
        <div class="ee-linha">
            ${campo("Fonte", opcoes("fonte", [["sans", "Sem serifa (Helvetica)"], ["serif", "Com serifa (Times)"], ["mono", "Monoespaçada (Courier)"]], e.fonte))}
            ${campo("Tamanho (pt)", entrada("tamanho", e.tamanho, 'min="4" max="200" step="0.5"'))}
        </div>
        <div class="d-flex flex-wrap mb-2" style="gap:.75rem">${caixa("negrito", "Negrito", e.negrito)}${caixa("italico", "Itálico", e.italico)}${caixa("maiusculas", "Maiúsculas", e.maiusculas)}</div>
        <div class="ee-linha">
            ${campo("Alinhamento", opcoes("alinhamento", [["esquerda", "Esquerda"], ["centro", "Centro"], ["direita", "Direita"], ["justificado", "Justificado"]], e.alinhamento))}
            ${campo("Vertical", opcoes("vertical", [["topo", "Topo"], ["meio", "Meio"], ["base", "Base"]], e.vertical))}
        </div>
        <div class="ee-linha">
            ${campo("Texto grande", opcoes("ajuste", [["quebrar", "Quebrar linhas"], ["reduzir", "Reduzir a fonte"], ["cortar", "Cortar (uma linha…)"]], e.ajuste))}
            ${campo("Máx. de linhas", entrada("linhas_max", e.linhas_max || "", 'min="0" max="50" step="1" placeholder="sem limite"'))}
        </div>
        <div class="ee-linha">
            ${campo("Condensar (%)", entrada("escala", e.escala ?? 100, 'min="50" max="100" step="5"'))}
            ${campo("Cor", `<input type="color" class="form-control" data-prop="cor" value="${escapar(e.cor || "#000000")}">`)}
        </div>
        ${caixa("ocultar_vazio", "Ocultar se as variáveis estiverem vazias", e.ocultar_vazio)}
        <div class="ajuda mb-2">Ex.: "Local: {item.local}" não sai quando o produto não tem local.</div>`;
}

function propriedadesDoTipo(e) {
    if (e.tipo === "texto" || e.tipo === "variavel") return propriedadesTexto(e);
    if (e.tipo === "barras") {
        return `${campo("Simbologia", opcoes("simbologia", [["code128", "Code 128 (texto e números)"], ["ean13", "EAN-13"], ["ean8", "EAN-8"], ["code39", "Code 39"], ["itf14", "ITF-14"], ["interleaved2of5", "2 de 5 intercalado"]], e.simbologia))}
            ${campo("Valor", `<input type="text" class="form-control" data-prop="valor" data-insere="1" value="${escapar(e.valor)}">`)}
            <div class="ee-linha">${caixa("mostrar_texto", "Mostrar o número", e.mostrar_texto !== false)}${campo("Tamanho do número (pt)", entrada("tamanho_texto", e.tamanho_texto ?? 8, 'min="4" max="30" step="0.5"'))}</div>
            <div class="ajuda mb-2">EAN com dígito errado não vira barra: a prévia avisa.</div>`;
    }
    if (e.tipo === "qrcode" || e.tipo === "datamatrix") {
        return `${campo("Conteúdo", `<textarea class="form-control" rows="2" data-prop="valor" data-insere="1">${escapar(e.valor)}</textarea>`)}
            ${e.tipo === "qrcode" ? campo("Correção de erros", opcoes("correcao", [["L", "Baixa (L)"], ["M", "Média (M)"], ["Q", "Alta (Q)"], ["H", "Máxima (H)"]], e.correcao || "M")) : ""}`;
    }
    if (e.tipo === "imagem") {
        return `${campo("Imagem", opcoes("origem", [["logo_empresa", "Logo da empresa do documento"], ["arquivo", "Imagem enviada (PNG ou JPG)"]], e.origem))}
            ${e.origem === "arquivo" ? campo("Arquivo (até 300 KB)", `<input type="file" class="form-control-file" accept="image/png,image/jpeg" id="ee_arquivo_imagem">`) : '<div class="ajuda mb-2">Logo do cadastro da empresa (a da NF-e, se houver).</div>'}
            ${campo("Encaixe", opcoes("ajuste", [["conter", "Caber inteira"], ["preencher", "Preencher (pode distorcer)"]], e.ajuste))}`;
    }
    if (e.tipo === "linha") {
        return `<div class="ee-linha">${campo("Espessura (mm)", entrada("espessura", e.espessura ?? 0.3, 'min="0.05" max="20" step="0.05"'))}${campo("Cor", `<input type="color" class="form-control" data-prop="cor" value="${escapar(e.cor || "#000000")}">`)}</div>`;
    }
    if (e.tipo === "retangulo") {
        return `<div class="ee-linha">${campo("Borda (mm)", entrada("espessura", e.espessura ?? 0.3, 'min="0.05" max="20" step="0.05"'))}${campo("Cantos (mm)", entrada("raio", e.raio ?? 0, 'min="0" max="50" step="0.5"'))}</div>
            <div class="ee-linha">${caixa("preenchido", "Preenchido", e.preenchido)}${campo("Cor", `<input type="color" class="form-control" data-prop="cor" value="${escapar(e.cor || "#000000")}">`)}</div>
            <div class="ajuda mb-2">Preenchido de preto + texto branco por cima = faixa invertida.</div>`;
    }
    if (e.tipo === "seta") {
        const direcoes = [["{endereco.seta_codigo}", "A do endereço (variável Seta)"], ["C", "Para cima"], ["CD", "Cima e direita"], ["D", "Para a direita"], ["BD", "Baixo e direita"], ["B", "Para baixo"], ["BE", "Baixo e esquerda"], ["E", "Para a esquerda"], ["CE", "Cima e esquerda"]];
        if (!direcoes.some(([v]) => v === e.valor)) direcoes.unshift([e.valor, e.valor]);
        return `${campo("Direção", opcoes("valor", direcoes, e.valor))}
            ${campo("Cor", `<input type="color" class="form-control" data-prop="cor" value="${escapar(e.cor || "#000000")}">`)}
            <div class="ajuda mb-2">Com "a do endereço", cada etiqueta sai com a seta gravada no cadastro do endereço; endereço sem seta fica sem o desenho. Na diagonal a seta fica um pouco menor para caber inteira.</div>`;
    }
    return "";
}

function listaElementos() {
    const lista = elementos().slice().reverse().map((e) => {
        const resumo = e.tipo === "texto" ? e.texto : e.tipo === "variavel" ? `{${e.chave}}` : e.valor || "";
        return `<button type="button" data-selecionar="${escapar(e.id)}"><i class="fas ${ICONES[e.tipo]} fa-fw text-muted"></i><span>${escapar(NOMES[e.tipo])}</span><small>${escapar(String(resumo).slice(0, 40))}</small></button>`;
    }).join("");
    return `<div class="ee-titulo-painel">Elementos (${elementos().length})</div>
        ${elementos().length ? `<div class="ee-elementos-lista">${lista}</div>` : '<p class="ajuda">Nenhum elemento. Use a barra acima para acrescentar texto, variáveis, códigos e formas.</p>'}
        <div class="ajuda mt-2">Clique num elemento da etiqueta ou da lista para ver as propriedades. O de cima na lista fica por cima na etiqueta.</div>`;
}

function desenharPropriedades() {
    $("#ee_desfazer").prop("disabled", !estado.desfazer.length);
    $("#ee_refazer").prop("disabled", !estado.refazer.length);
    const e = estado.selecionado && elemento(estado.selecionado);
    const $p = $("#ee_propriedades");
    if (!e) { $p.html(listaElementos()); return; }
    const linha = e.tipo === "linha";
    $p.html(`
        <div class="d-flex align-items-center justify-content-between mb-2">
            <div class="ee-titulo-painel mb-0"><i class="fas ${ICONES[e.tipo]} mr-1"></i>${escapar(NOMES[e.tipo])} <span class="text-muted">· ${escapar(e.id)}</span></div>
            <button type="button" class="btn btn-sm btn-light border" data-selecionar="" title="Voltar à lista"><i class="fas fa-list"></i></button>
        </div>
        <div class="ee-linha4">
            ${campo("X", entrada("x", arred(e.x)))}${campo("Y", entrada("y", arred(e.y)))}
            ${campo(linha ? "Δ X" : "Largura", entrada("largura", arred(e.largura), linha ? "" : 'min="0.5"'))}${campo(linha ? "Δ Y" : "Altura", entrada("altura", arred(e.altura), linha ? "" : 'min="0.5"'))}
        </div>
        ${linha ? "" : campo("Rotação", opcoes("rotacao", [[0, "0°"], [90, "90° (de baixo para cima)"], [180, "180°"], [270, "270° (de cima para baixo)"]], e.rotacao || 0))}
        ${propriedadesDoTipo(e)}
        <div class="d-flex flex-wrap mt-2 ee-somente-edicao" style="gap:.35rem">
            <button type="button" class="btn btn-sm btn-light border" id="ee_frente" title="Trazer para a frente"><i class="fas fa-arrow-up"></i></button>
            <button type="button" class="btn btn-sm btn-light border" id="ee_tras" title="Enviar para trás"><i class="fas fa-arrow-down"></i></button>
            <button type="button" class="btn btn-sm btn-light border" id="ee_duplicar" title="Duplicar (Ctrl+D)"><i class="fas fa-clone mr-1"></i>Duplicar</button>
            <button type="button" class="btn btn-sm btn-outline-danger" id="ee_excluir" title="Excluir (Delete)"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>
        </div>`);
    if (!editavel()) $p.find("input, select, textarea, button:not([data-selecionar])").prop("disabled", true);
}

function lerPropriedade($c) {
    const prop = $c.data("prop");
    if ($c.is(":checkbox")) return [prop, $c.is(":checked")];
    if ($c.attr("type") === "number" || prop === "rotacao") {
        const v = $c.val();
        if (prop === "linhas_max") return [prop, v === "" ? 0 : Math.max(parseInt(v, 10) || 0, 0)];
        return [prop, v === "" ? null : Number(v)];
    }
    return [prop, $c.val()];
}

/* ------------------------------------------------------------------ variáveis */

function desenharVariaveis() {
    const cat = estado.catalogos[estado.modelo.origem] || { grupos: [] };
    const busca = String($("#ee_busca_variavel").val() || "").trim().toLowerCase();
    const porItem = ["ITEM", "QUANTIDADE"].includes(estado.modelo.unidade);
    const html = cat.grupos.map((g) => {
        const vars = g.variaveis.filter((v) => !busca || `${v.rotulo} ${v.chave}`.toLowerCase().includes(busca));
        if (!vars.length) return "";
        return `<div class="ee-grupo-var"><button type="button" data-toggle="collapse" data-target="#ee_g_${escapar(g.grupo.replace(/\W/g, "_"))}" aria-expanded="${busca ? "true" : "false"}">${escapar(g.grupo)} <small class="text-muted">(${vars.length})</small></button>
            <div class="collapse ${busca ? "show" : ""}" id="ee_g_${escapar(g.grupo.replace(/\W/g, "_"))}">${vars.map((v) => {
                const item = v.nivel === "item" && !porItem;
                const titulo = v.bloqueado ? v.mensagem : item ? "Variável do item: só vale em modelos com uma etiqueta por item ou por quantidade" : `Exemplo: ${v.exemplo ?? ""}`;
                return `<button type="button" class="ee-var${v.bloqueado || item ? " bloqueada" : ""}" data-variavel="${escapar(v.chave)}" title="${escapar(titulo)}">
                    ${v.bloqueado ? '<i class="fas fa-lock mr-1"></i>' : ""}${escapar(v.rotulo)}${item ? ' <span class="badge badge-light border">por item</span>' : ""}<small>{${escapar(v.chave)}}</small></button>`;
            }).join("")}</div></div>`;
    }).join("");
    $("#ee_lista_variaveis").html(html || '<p class="ajuda">Nenhuma variável encontrada.</p>');
}

function inserirVariavel(chave) {
    const def = variavelDef(chave);
    if (def && def.bloqueado) {
        Swal.fire({ icon: "info", title: "Variável restrita", html: def.mensagem, confirmButtonColor: "#375265" });
        // a variável pode ser usada: sai em branco para quem não tem a permissão
    }
    if (!editavel()) return;
    const c = estado.campoAtivo;
    const e = estado.selecionado && elemento(estado.selecionado);
    if (c && e && document.body.contains(c) && $(c).data("insere")) {
        const inicio = c.selectionStart ?? c.value.length;
        const fim = c.selectionEnd ?? c.value.length;
        c.value = `${c.value.slice(0, inicio)}{${chave}}${c.value.slice(fim)}`;
        c.selectionStart = c.selectionEnd = inicio + chave.length + 2;
        $(c).trigger("input");
        c.focus();
        return;
    }
    acrescentar("variavel", { chave });
}

/* ------------------------------------------------------------------ elementos */

function padraoDo(tipo, extra = {}) {
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const primeiro = (((estado.catalogos[estado.modelo.origem] || {}).grupos || [])[0] || { variaveis: [{ chave: "pedido.numero" }] }).variaveis[0].chave;
    const lw = (v) => Math.min(v, Math.max(W - 4, 5));
    const lh = (v) => Math.min(v, Math.max(H - 4, 3));
    const comum = { x: 2, y: 2, rotacao: 0 };
    const texto = { fonte: "sans", tamanho: 10, negrito: false, italico: false, alinhamento: "esquerda", vertical: "topo", ajuste: "quebrar", linhas_max: 0, maiusculas: false, ocultar_vazio: false, cor: "#000000", escala: 100 };
    const modelos = {
        texto: { ...comum, largura: lw(40), altura: lh(6), texto: "Texto", ...texto },
        variavel: { ...comum, largura: lw(40), altura: lh(6), chave: primeiro, prefixo: "", sufixo: "", ...texto },
        barras: { ...comum, largura: lw(50), altura: lh(15), simbologia: "code128", valor: `{${primeiro}}`, mostrar_texto: true, tamanho_texto: 8 },
        qrcode: { ...comum, largura: lw(20), altura: lh(20), valor: `{${primeiro}}`, correcao: "M" },
        datamatrix: { ...comum, largura: lw(15), altura: lh(15), valor: `{${primeiro}}` },
        imagem: { ...comum, largura: lw(25), altura: lh(12), origem: "logo_empresa", ajuste: "conter" },
        linha: { ...comum, largura: lw(40), altura: 0, espessura: 0.3, cor: "#000000" },
        retangulo: { ...comum, largura: lw(30), altura: lh(15), espessura: 0.3, preenchido: false, raio: 0, cor: "#000000" },
        seta: { ...comum, largura: lw(12), altura: lh(12), valor: estado.modelo.origem === "ENDERECO" ? "{endereco.seta_codigo}" : "C", cor: "#000000" },
    };
    return { id: novoId(tipo), tipo, ...modelos[tipo], ...extra };
}

function acrescentar(tipo, extra = {}) {
    if (!editavel()) return;
    if (elementos().length >= 200) return toastr["warning"]("O modelo aceita até 200 elementos.");
    guardarHistorico();
    const e = padraoDo(tipo, extra);
    // Não empilha exatamente em cima do anterior
    while (elementos().some((o) => o.x === e.x && o.y === e.y) && e.y < midiaAtual().etiqueta.altura - 4) e.y += 3;
    elementos().push(e);
    estado.selecionado = e.id;
    desenharTudo();
}

function moverSelecionado(dx, dy) {
    const e = estado.selecionado && elemento(estado.selecionado);
    if (!e || !editavel()) return;
    guardarHistoricoAdiado();
    e.x = arred(e.x + dx);
    e.y = arred(e.y + dy);
    desenharElemento(e.id);
    $("#ee_propriedades [data-prop=x]").val(e.x);
    $("#ee_propriedades [data-prop=y]").val(e.y);
}

function excluirSelecionado() {
    if (!estado.selecionado || !editavel()) return;
    guardarHistorico();
    estado.modelo.layout.elementos = elementos().filter((e) => e.id !== estado.selecionado);
    estado.selecionado = null;
    desenharTudo();
}

function duplicarSelecionado() {
    const e = estado.selecionado && elemento(estado.selecionado);
    if (!e || !editavel()) return;
    guardarHistorico();
    const copia = { ...JSON.parse(JSON.stringify(e)), id: novoId(e.tipo), x: arred(e.x + 2), y: arred(e.y + 2) };
    elementos().push(copia);
    estado.selecionado = copia.id;
    desenharTudo();
}

function camada(frente) {
    const lista = elementos();
    const i = lista.findIndex((e) => e.id === estado.selecionado);
    const j = frente ? i + 1 : i - 1;
    if (i < 0 || j < 0 || j >= lista.length) return;
    guardarHistorico();
    [lista[i], lista[j]] = [lista[j], lista[i]];
    desenharTudo();
}

/* ------------------------------------------------------------------ arrastar e redimensionar */

const ima = (v) => (estado.passo > 0 ? Math.round(v / estado.passo) * estado.passo : v);

function ligarInteracao() {
    if (typeof interact === "undefined") {
        $("#ee_rodape").text("O editor não carregou o componente de arrastar (sem internet?). Use os campos X, Y, largura e altura do painel.");
        return;
    }
    let inicio = null;
    interact("#ee_palco .ee-alvo")
        .styleCursor(false)
        .draggable({
            listeners: {
                start(ev) {
                    if (!editavel()) return;
                    const e = elemento(ev.target.dataset.id);
                    selecionar(e.id);
                    inicio = { x: e.x, y: e.y, dx: 0, dy: 0 };
                    guardarHistorico();
                },
                move(ev) {
                    if (!editavel() || !inicio) return;
                    const e = elemento(ev.target.dataset.id);
                    inicio.dx += ev.dx / estado.zoom;
                    inicio.dy += ev.dy / estado.zoom;
                    e.x = arred(ima(inicio.x + inicio.dx));
                    e.y = arred(ima(inicio.y + inicio.dy));
                    desenharElemento(e.id);
                },
                end() { inicio = null; desenharPropriedades(); },
            },
        })
        .resizable({
            edges: { left: true, right: true, bottom: true, top: true },
            margin: 6,
            listeners: {
                start(ev) {
                    if (!editavel()) return;
                    const e = elemento(ev.target.dataset.id);
                    selecionar(e.id);
                    inicio = { x: e.x, y: e.y, w: num(e.largura), h: num(e.altura), dl: 0, dt: 0, dw: 0, dh: 0 };
                    guardarHistorico();
                },
                move(ev) {
                    if (!editavel() || !inicio) return;
                    const e = elemento(ev.target.dataset.id);
                    const z = estado.zoom;
                    inicio.dl += ev.deltaRect.left / z;
                    inicio.dt += ev.deltaRect.top / z;
                    inicio.dw += ev.deltaRect.width / z;
                    inicio.dh += ev.deltaRect.height / z;
                    if (e.tipo === "linha") {
                        // Linha: horizontal muda só o comprimento em X; vertical, em Y
                        if (inicio.h === 0) { e.x = arred(ima(inicio.x + inicio.dl)); e.largura = arred(Math.max(ima(inicio.w + inicio.dw), 0.5)); }
                        else if (inicio.w === 0) { e.y = arred(ima(inicio.y + inicio.dt)); e.altura = arred(Math.max(ima(inicio.h + inicio.dh), 0.5)); }
                    } else {
                        e.x = arred(ima(inicio.x + inicio.dl));
                        e.y = arred(ima(inicio.y + inicio.dt));
                        e.largura = arred(Math.max(ima(inicio.w + inicio.dw), 0.5));
                        e.altura = arred(Math.max(ima(inicio.h + inicio.dh), 0.5));
                    }
                    desenharElemento(e.id);
                },
                end() { inicio = null; desenharPropriedades(); },
            },
        })
        .on("tap", (ev) => selecionar(ev.currentTarget.dataset.id));
}

/* ------------------------------------------------------------------ mídia */

function gabaritoDef(chave) {
    return estado.gabaritos.find((g) => g.chave === chave) || null;
}

function preencherGabaritos() {
    const grupos = [];
    estado.gabaritos.forEach((g) => { if (!grupos.includes(g.grupo)) grupos.push(g.grupo); });
    $("#gabarito").html(grupos.map((grupo) => `<optgroup label="${escapar(grupo)}">${estado.gabaritos.filter((g) => g.grupo === grupo)
        .map((g) => `<option value="${escapar(g.chave)}">${escapar(g.nome)}${g.conferir ? " (conferir medidas)" : ""}</option>`).join("")}</optgroup>`).join("")
        + '<option value="">Personalizado (informar as medidas)</option>');
}

function mostrarMidia() {
    const m = midiaAtual();
    const g = gabaritoDef(estado.modelo.gabarito);
    $("#gabarito").val(estado.modelo.gabarito || "");
    $("#midia_personalizada").toggleClass("d-none", !!estado.modelo.gabarito);
    $("#ajuda_gabarito").text(g && g.observacao ? g.observacao : estado.modelo.gabarito ? "" : "Informe as medidas da etiqueta e do papel abaixo.");
    $("#aviso_conferir").toggleClass("d-none", !(g && g.conferir)).html(g && g.conferir ? `<i class="fas fa-ruler-combined mr-1"></i>Medidas do fabricante a <b>conferir com a folha física</b> antes de imprimir em quantidade: imprima a folha de calibração numa folha comum e sobreponha à folha de etiquetas.` : "");
    $("#m_tipo").val(m.tipo);
    $("#m_et_l").val(m.etiqueta.largura); $("#m_et_a").val(m.etiqueta.altura);
    $("#m_col").val(m.colunas); $("#m_lin").val(m.linhas);
    $("#m_pa_l").val(m.papel ? m.papel.largura : ""); $("#m_pa_a").val(m.papel ? m.papel.altura : "");
    $("#m_mg_s").val(m.margem.superior); $("#m_mg_e").val(m.margem.esquerda);
    $("#m_es_h").val(m.espaco.horizontal); $("#m_es_v").val(m.espaco.vertical);
    $(".m-folha").toggleClass("d-none", m.tipo !== "folha");
    $("#resumo_midia").text(`${m.tipo === "rolo" ? "Rolo" : "Folha"}: etiqueta ${mm(m.etiqueta.largura)} × ${mm(m.etiqueta.altura)} mm`
        + `${m.colunas * m.linhas > 1 ? ` · ${m.colunas} coluna(s) × ${m.linhas} linha(s) = ${m.colunas * m.linhas} por página` : " · uma etiqueta por página"}`
        + `${m.papel ? ` · página de ${mm(m.papel.largura)} × ${mm(m.papel.altura)} mm` : ""}.`);
}

function lerMidiaPersonalizada() {
    const tipo = $("#m_tipo").val();
    const et = { largura: num($("#m_et_l").val(), 50), altura: num($("#m_et_a").val(), 30) };
    const colunas = Math.max(parseInt($("#m_col").val(), 10) || 1, 1);
    const linhas = tipo === "rolo" ? 1 : Math.max(parseInt($("#m_lin").val(), 10) || 1, 1);
    const margem = { superior: num($("#m_mg_s").val()), esquerda: num($("#m_mg_e").val()) };
    const espaco = { horizontal: num($("#m_es_h").val()), vertical: tipo === "rolo" ? 0 : num($("#m_es_v").val()) };
    const papel = tipo === "rolo"
        ? { largura: arred(margem.esquerda * 2 + colunas * et.largura + (colunas - 1) * espaco.horizontal), altura: arred(margem.superior * 2 + et.altura) }
        : { largura: num($("#m_pa_l").val(), 210), altura: num($("#m_pa_a").val(), 297) };
    return { tipo, papel, etiqueta: et, colunas, linhas, margem, espaco };
}

/* ------------------------------------------------------------------ formulário */

function preencherUnidades() {
    const cat = estado.catalogos[estado.modelo.origem] || { unidades: [] };
    const atual = estado.modelo.unidade;
    $("#unidade").html(cat.unidades.map((u) => `<option value="${escapar(u.chave)}">${escapar(u.rotulo)}</option>`).join(""));
    if (cat.unidades.some((u) => u.chave === atual)) $("#unidade").val(atual);
    estado.modelo.unidade = $("#unidade").val();
    atualizarUnidade();
}

function atualizarUnidade() {
    $("#ajuda_unidade").text(UNIDADE_AJUDA[estado.modelo.unidade] || "");
    const porItem = estado.modelo.unidade === "ITEM";
    $("#grupo_volumes_produto").toggleClass("d-none", !porItem);
    if (!porItem) $("#volumes_produto").prop("checked", false);
}

function preencherFormulario(m) {
    $("#nome").val(m.nome || "");
    $("#descricao").val(m.descricao || "");
    $("#origem").val(m.origem);
    $("#filial").val(m.filial ? String(m.filial) : "");
    $("#padrao").prop("checked", m.padrao === "S");
    $("#ativo").prop("checked", m.ativo !== "N");
    $("#volumes_produto").prop("checked", m.volumes_produto === "S");
    $("#ajuste_x").val(m.ajuste_x || 0);
    $("#ajuste_y").val(m.ajuste_y || 0);
    if (m.id) {
        const selos = [m.sistema === "S" ? "modelo pronto do sistema" : "", m.padrao === "S" ? "padrão" : "", m.ativo === "N" ? "inativo" : "", m.emissoes ? `${m.emissoes} emissão(ões)` : "nunca usado"].filter(Boolean);
        $("#subtitulo_modelo").text(`${m.nome} · ${selos.join(" · ")}`);
    }
}

function dadosParaGravar() {
    const m = estado.modelo;
    const comum = {
        filial: $("#filial").val() ? Number($("#filial").val()) : null,
        padrao: $("#padrao").is(":checked") ? "S" : "N",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()),
    };
    if (estado.sistema) return comum;
    return {
        ...comum,
        nome: $("#nome").val().trim(), descricao: $("#descricao").val().trim(),
        origem: m.origem, unidade: m.unidade, gabarito: m.gabarito || null, midia: m.midia, layout: m.layout,
        volumes_produto: $("#volumes_produto").is(":checked") ? "S" : "N",
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!estado.sistema && !$("#nome").val().trim()) { pendentes.push(["Nome", "#nome"]); }
    if ($("#padrao").is(":checked") && !$("#ativo").is(":checked")) pendentes.push(["Um modelo inativo não pode ser o padrão", "#padrao"]);
    ["#ajuste_x", "#ajuste_y"].forEach((s) => { const v = num($(s).val()); if (v < -20 || v > 20) pendentes.push([`Ajuste ${s.slice(-1).toUpperCase()}: entre -20 e 20 mm`, s]); });
    if (!pendentes.length) return true;
    pendentes.forEach(([, s]) => $(s).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map(([t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#375265" })
        .then(() => $(pendentes[0][1]).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const { largura: W, altura: H } = midiaAtual().etiqueta;
    const fora = estado.sistema ? [] : elementos().filter((e) => e.tipo !== "linha" && (e.x < 0 || e.y < 0 || e.x + num(e.largura) > W + 0.01 || e.y + num(e.altura) > H + 0.01));
    if (fora.length) {
        const ok = await Swal.fire({ icon: "question", title: "Elementos fora da etiqueta", text: `${fora.length} elemento(s) passam da borda da etiqueta e saem cortados (${fora.map((e) => e.id).join(", ")}). Salvar assim mesmo?`, showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const id = $("#id").val();
    const r = estado.modo === "edit" ? await api_requisicao("PUT", `/etiquetas/modelos/${id}`, dadosParaGravar()) : await api_requisicao("POST", "/etiquetas/modelos", dadosParaGravar());
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return r.status === 422 ? avisarErroEtiquetas(r, "Não foi possível salvar o modelo") : avisarErroApi(r, "Não foi possível salvar o modelo");
    estado.alterado = false;
    toastr["success"](estado.modo === "edit" ? "Modelo atualizado." : "Modelo cadastrado.", "Sucesso");
    setTimeout(() => (location.href = `${base()}/param/label_models/view/${r.dados.id}`), 600);
}

/* ------------------------------------------------------------------ prévia */

function corpoPrevia(extra = {}) {
    const m = estado.modelo;
    if (estado.sistema || estado.leitura) return { modelo_id: m.id, ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()), ...extra };
    return { nome: $("#nome").val().trim() || "Prévia", origem: m.origem, unidade: m.unidade, gabarito: m.gabarito || undefined, midia: m.midia, layout: m.layout, ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()), volumes_produto: $("#volumes_produto").is(":checked") ? "S" : "N", ...extra };
}

// Prévia com um registro real: o que pedir e o nome dele no título, por origem
const REGISTRO_PREVIA = {
    PEDIDO: ["Número do pedido", "pedido"],
    FATURAMENTO: ["Código da nota (o código interno que aparece em Faturamentos > Ver)", "nota"],
    ENDERECO: ["Código do endereço (coluna Cód. em Compras > Estoque > Endereços)", "endereço"],
    CLIENTE: ["Código do cliente (endereço principal)", "cliente"],
    PRODUTO: ["Código do produto (tabela de preços padrão)", "produto"],
    GRADE: ["Código da grade", "grade"],
    SERIE_LOTE: ["Código interno da série/lote", "série/lote"],
    VEICULO: ["Código do veículo", "veículo"],
    ORDEM_SERVICO: ["Número da ordem de serviço", "ordem de serviço"],
    RECEBIMENTO: ["Código do título a receber", "título"],
    ENTRADA: ["Código da entrada (o que aparece na etiqueta e na escolha das entradas da operação)", "entrada"],
    APONTAMENTO: ["Código do apontamento (o que aparece na escolha dos apontamentos da operação)", "apontamento"],
    ORDEM_PRODUCAO: ["Número da ordem de produção", "ordem de produção"],
};

async function previaDocumento() {
    const [rotulo, nome] = REGISTRO_PREVIA[estado.modelo.origem] || REGISTRO_PREVIA.PEDIDO;
    const r = await Swal.fire({ title: "Prévia com um documento real", input: "number", inputLabel: rotulo, inputAttributes: { min: 1 }, showCancelButton: true, confirmButtonText: "Gerar prévia", cancelButtonText: "Cancelar", confirmButtonColor: "#375265", inputValidator: (v) => (!(Number(v) > 0) ? "Informe o código" : undefined) });
    if (!r.isConfirmed) return;
    // Volume: sem volumes no documento, a prévia usa 1
    previaModelo(corpoPrevia({ registro: Number(r.value) }), `Prévia · ${nome} ${r.value}`, midiaAtual());
}

/* ------------------------------------------------------------------ início */

async function carregarModelo(id) {
    const r = await api_requisicao("GET", `/etiquetas/modelos/${encodeURIComponent(id)}`);
    if (!r.ok) {
        await avisarErroApi(r, "Modelo de etiqueta não encontrado");
        location.href = `${base()}/param/label_models`;
        return null;
    }
    return r.dados;
}

function modeloNovo() {
    const g = estado.gabaritos[0];
    return {
        id: null, nome: "", descricao: "", origem: "PEDIDO", unidade: "VOLUME", gabarito: g ? g.chave : null,
        midia: g ? { tipo: g.tipo, papel: g.papel, etiqueta: g.etiqueta, colunas: g.colunas, linhas: g.linhas, margem: g.margem, espaco: g.espaco } : { tipo: "rolo", papel: { largura: 100, altura: 50 }, etiqueta: { largura: 100, altura: 50 }, colunas: 1, linhas: 1, margem: { superior: 0, esquerda: 0 }, espaco: { horizontal: 0, vertical: 0 } },
        layout: { versao: 1, elementos: [] }, ajuste_x: 0, ajuste_y: 0, volumes_produto: "N", filial: null, padrao: "N", ativo: "S", sistema: "N",
    };
}

async function trocarOrigem(origem) {
    estado.modelo.origem = origem;
    await catalogo(origem);
    estado.valores = exemplosDoCatalogo(estado.catalogos[origem]);
    preencherUnidades();
    desenharVariaveis();
    desenharTudo();
}

function ligarEventos() {
    // Variáveis
    $("#ee_busca_variavel").on("input", desenharVariaveis);
    $("#ee_lista_variaveis").on("mousedown", "[data-variavel]", (e) => e.preventDefault()); // mantém o foco no campo de texto
    $("#ee_lista_variaveis").on("click", "[data-variavel]", function () { inserirVariavel($(this).data("variavel")); });

    // Barra
    $("[data-novo]").on("click", function () { acrescentar($(this).data("novo")); });
    $("#ee_desfazer").on("click", () => voltarHistorico(estado.desfazer, estado.refazer));
    $("#ee_refazer").on("click", () => voltarHistorico(estado.refazer, estado.desfazer));
    $("#ee_mais").on("click", () => { estado.zoom = Math.min(estado.zoom * 1.25, 20); desenharTudo(); });
    $("#ee_menos").on("click", () => { estado.zoom = Math.max(estado.zoom / 1.25, 1); desenharTudo(); });
    $("#ee_ajustar").on("click", () => { ajustarZoom(); desenharTudo(); });
    $("#ee_grade").on("change", function () { estado.grade = this.checked; desenharEtiqueta(); });
    $("#ee_passo").on("change", function () { estado.passo = Number(this.value); });
    $("#ee_exemplo").on("change", function () { estado.exemplo = this.checked; desenharEtiqueta(); });

    // Seleção pela lista / fundo
    $("#ee_propriedades").on("click", "[data-selecionar]", function () { selecionar($(this).data("selecionar") || null); });
    $("#ee_palco").on("mousedown", (e) => { if (!$(e.target).closest(".ee-alvo").length) selecionar(null); });

    // Propriedades
    $("#ee_propriedades").on("focusin", "[data-insere]", function () { estado.campoAtivo = this; });
    $("#ee_propriedades").on("input change", "[data-prop]", function (ev) {
        const e = elemento(estado.selecionado);
        if (!e || !editavel()) return;
        const [prop, valor] = lerPropriedade($(this));
        if (valor === null && ["x", "y", "largura", "altura"].includes(prop)) return;
        guardarHistoricoAdiado();
        e[prop] = ["x", "y", "largura", "altura"].includes(prop) ? arred(valor) : valor;
        if (prop === "rotacao") e.rotacao = Number(valor) || 0;
        desenharElemento(e.id);
        // Origem da imagem muda os campos do painel
        if (ev.type === "change" && ["origem"].includes(prop)) desenharPropriedades();
    });
    $("#ee_propriedades").on("change", "#ee_arquivo_imagem", function () {
        const arquivo = this.files && this.files[0];
        const e = elemento(estado.selecionado);
        if (!arquivo || !e) return;
        if (!/^image\/(png|jpeg)$/.test(arquivo.type)) return toastr["warning"]("Use uma imagem PNG ou JPG.");
        if (arquivo.size > 290 * 1024) return toastr["warning"]("Imagem grande demais: até 300 KB (reduza ou use preto e branco).");
        const leitor = new FileReader();
        leitor.onload = () => { guardarHistorico(); e.dados = leitor.result; desenharElemento(e.id); };
        leitor.readAsDataURL(arquivo);
    });
    $("#ee_propriedades").on("click", "#ee_excluir", excluirSelecionado);
    $("#ee_propriedades").on("click", "#ee_duplicar", duplicarSelecionado);
    $("#ee_propriedades").on("click", "#ee_frente", () => camada(true));
    $("#ee_propriedades").on("click", "#ee_tras", () => camada(false));

    // Teclado (fora dos campos)
    $(document).on("keydown", (ev) => {
        if ($(ev.target).closest("input, textarea, select, .modal, .swal2-container").length) return;
        if (!$("#editor_etiqueta").is(":visible")) return;
        const ctrl = ev.ctrlKey || ev.metaKey;
        if (ctrl && ev.key.toLowerCase() === "z") { ev.preventDefault(); return ev.shiftKey ? voltarHistorico(estado.refazer, estado.desfazer) : voltarHistorico(estado.desfazer, estado.refazer); }
        if (ctrl && ev.key.toLowerCase() === "y") { ev.preventDefault(); return voltarHistorico(estado.refazer, estado.desfazer); }
        if (!estado.selecionado) return;
        if (ctrl && ev.key.toLowerCase() === "d") { ev.preventDefault(); return duplicarSelecionado(); }
        if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); return excluirSelecionado(); }
        if (ev.key === "Escape") return selecionar(null);
        const passo = ev.shiftKey ? 1 : 0.1;
        const mov = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
        if (mov) { ev.preventDefault(); moverSelecionado(...mov); }
    });

    // Formulário
    $("#origem").on("change", async function () {
        const usadas = elementos().length;
        if (usadas) {
            const ok = await Swal.fire({ icon: "question", title: "Trocar o tipo de etiqueta?", text: "As variáveis mudam com o tipo: as que não existirem no novo tipo serão apontadas ao salvar.", showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Manter", confirmButtonColor: "#375265" });
            if (!ok.isConfirmed) return $(this).val(estado.modelo.origem);
        }
        marcarAlterado();
        trocarOrigem(this.value);
    });
    $("#unidade").on("change", function () { estado.modelo.unidade = this.value; marcarAlterado(); atualizarUnidade(); desenharVariaveis(); });
    $("#gabarito").on("change", function () {
        guardarHistorico();
        const g = gabaritoDef(this.value);
        estado.modelo.gabarito = g ? g.chave : null;
        if (g) estado.modelo.midia = { tipo: g.tipo, papel: g.papel, etiqueta: g.etiqueta, colunas: g.colunas, linhas: g.linhas, margem: g.margem, espaco: g.espaco };
        mostrarMidia(); ajustarZoom(); desenharTudo();
    });
    $("#midia_personalizada").on("change", "input, select", () => {
        estado.modelo.midia = lerMidiaPersonalizada();
        marcarAlterado(); mostrarMidia(); ajustarZoom(); desenharTudo();
    });
    $("#form-modelo").on("input change", "#nome, #descricao, #filial, #padrao, #ativo, #volumes_produto, #ajuste_x, #ajuste_y", marcarAlterado);

    // Prévia e calibração
    $("#btn_previa, #btn_previa_exemplo").on("click", (e) => { e.preventDefault(); previaModelo(corpoPrevia({ quantidade: 1 }), "Prévia com dados de exemplo", midiaAtual()); });
    $("#btn_previa_folha").on("click", (e) => { e.preventDefault(); const m = midiaAtual(); previaModelo(corpoPrevia({ quantidade: m.colunas * m.linhas }), "Prévia da folha", m); });
    $("#btn_previa_documento").on("click", (e) => { e.preventDefault(); previaDocumento(); });
    $("#btn_calibracao").on("click", () => {
        const m = estado.modelo;
        calibracaoModelo(m.gabarito && !estado.sistema && !estado.leitura ? { gabarito: m.gabarito, ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()) }
            : m.id && (estado.sistema || estado.leitura) ? { modelo_id: m.id, ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()) }
                : { midia: m.midia, ajuste_x: num($("#ajuste_x").val()), ajuste_y: num($("#ajuste_y").val()) }, midiaAtual());
    });
    $("#btn_copiar").on("click", () => { if (!avisoPermissao("copiar") && estado.modelo.id) copiarModelo(estado.modelo); });
    // Exporta a versão gravada do modelo (com alterações não salvas, avisa antes)
    $("#btn_exportar_configuracao").on("click", async () => {
        if (avisoPermissao("exportar") || !estado.modelo.id) return;
        if (estado.alterado && !estado.leitura) {
            const r = await Swal.fire({ icon: "question", title: "Exportar configuração", text: "Há alterações não salvas. O arquivo sai com a versão gravada do modelo. Exportar assim mesmo?", showCancelButton: true, confirmButtonText: "Exportar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265" });
            if (!r.isConfirmed) return;
        }
        exportarConfiguracao({ ids: [estado.modelo.id] });
    });

    $("#btn_salvar").on("click", salvar);
    $(window).on("beforeunload", (e) => {
        if (!estado.alterado || estado.leitura) return undefined;
        e.preventDefault();
        return "";
    });
    let tempoJanela = null;
    $(window).on("resize", () => { clearTimeout(tempoJanela); tempoJanela = setTimeout(() => { if ($("#editor_etiqueta").is(":visible")) { ajustarZoom(); desenharTudo(); } }, 250); });
}

export function iniciarFormulario(modo) {
    $(async function () {
        estado.modo = modo;
        estado.leitura = modo === "view";
        const [rGab, rFiltros] = await Promise.all([api_requisicao("GET", "/etiquetas/gabaritos"), api_requisicao("GET", "/etiquetas/modelos/filtros")]);
        estado.gabaritos = (rGab.ok && rGab.dados.data) || [];
        preencherGabaritos();
        // Empresas liberadas ao usuário (as mesmas do filtro avançado)
        const empresas = ((rFiltros.ok && rFiltros.dados.campos) || []).find((c) => c.campo === "filial");
        ((empresas && empresas.opcoes) || []).filter((o) => Number(o.valor) > 0).forEach((o) => $("#filial").append(`<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`));

        const m = modo === "create" ? modeloNovo() : await carregarModelo($("#id").val());
        if (!m) return;
        estado.modelo = m;
        estado.sistema = m.sistema === "S";
        if (m.filial && !$(`#filial option[value="${m.filial}"]`).length) $("#filial").append(`<option value="${m.filial}">${escapar(`${m.filial} - ${m.filial_nome || ""}`)}</option>`);
        preencherFormulario(m);
        await catalogo(m.origem);
        estado.valores = exemplosDoCatalogo(estado.catalogos[m.origem]);
        preencherUnidades();
        $("#volumes_produto").prop("checked", m.volumes_produto === "S");
        mostrarMidia();
        desenharVariaveis();

        if (estado.sistema) {
            $("#aviso_sistema").removeClass("d-none");
            $("[data-layout]").prop("disabled", true);
        }
        if (!editavel()) $(".ee-somente-edicao").addClass("d-none");
        if (modo !== "create") iniciarHistorico({ tabela: "etiqueta_modelo", registroId: m.id });

        ajustarZoom();
        desenharTudo();
        ligarEventos();
        ligarInteracao();
        if (modo === "create") $("#nome").trigger("focus");
        // As fontes da etiqueta chegam depois: redesenha para os textos "reduzir" medirem com a fonte certa
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => desenharEtiqueta());
    });
}
