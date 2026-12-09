/*
 * Editor visual dos modelos de documentos (Jodit 4.18.12, licença MIT, carregado pelo controller por CDN).
 *
 * Três áreas (Documento, Cabeçalho e Rodapé), cada uma num editor com a barra reduzida ao que o Dompdf reproduz:
 * desfazer/refazer, negrito, itálico, sublinhado, tamanho e cor da fonte, alinhamento, listas, tabela, imagem
 * (embutida, data URI), quebra de página e os botões do Maestria ERP: Condição, Repetir linha e Bordas da tabela.
 * Sem modo código (só para o supervisor, para corrigir algo importado).
 *
 * No editor a variável é uma etiqueta travada <span class="doc-var" data-var="cliente.nome">Cliente › Nome</span>;
 * gravada como {{cliente.nome}} (paraModelo / doModelo fazem a troca). A logomarca é uma imagem de exemplo com
 * data-var="empresa.logo". Marcadores do desktop sem tradução ficam em <span class="doc-revisar"> (amarelo).
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LOGO_EXEMPLO = "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60" width="160" height="60"><text x="80" y="35" font-family="Arial" font-size="13" text-anchor="middle" fill="#1e1d3f">Logomarca</text></svg>`);
const VARIAVEL = /\{\{\s*([a-z_]+\.[a-z0-9_]+)\s*(?:\|\s*([a-z_]+)\s*)?\}\}/g;
export const AREAS = ["conteudo", "cabecalho", "rodape"];
const OPERADORES = {
    preenchido: "tem valor", vazio: "está vazio", igual: "é igual a", diferente: "é diferente de", maior: "é maior que", menor: "é menor que",
};

let catalogo = { variaveis: {}, grupos: [], listas: [] };
const editores = {};
let areaAtiva = "conteudo";
let aoMudar = () => {};

export function definirCatalogo(c) {
    const variaveis = {};
    for (const g of c.grupos || []) for (const v of g.itens) variaveis[v.chave] = { ...v, grupo: g.grupo, lista: g.lista };
    catalogo = { ...c, variaveis };
}

const rotuloDa = (chave, formato) => {
    const v = catalogo.variaveis[chave];
    const base = v ? `${v.grupo} › ${v.rotulo}` : `${chave} (não existe neste tipo)`;
    return formato ? `${base} (${formato.replace(/_/g, " ")})` : base;
};

export function etiqueta(chave, formato) {
    const valor = formato ? `${chave}|${formato}` : chave;
    const desconhecida = !catalogo.variaveis[chave] ? " doc-var-erro" : "";
    return `<span class="doc-var${desconhecida}" contenteditable="false" data-var="${escapar(valor)}">${escapar(rotuloDa(chave, formato))}</span>`;
}

/** HTML gravado ({{...}}) → HTML do editor (etiquetas). */
// <template>: o conteúdo é inerte (as imagens com src="{{...}}" não são buscadas no servidor)
function inerte(html) {
    const t = document.createElement("template");
    t.innerHTML = String(html || "");
    return t.content;
}
const htmlDe = (frag) => { const d = frag.ownerDocument.createElement("div"); d.appendChild(frag); return d.innerHTML; };

export function doModelo(html) {
    const div = inerte(html);
    div.querySelectorAll("img").forEach((img) => {
        const src = img.getAttribute("src") || "";
        const m = src.match(/^\{\{\s*([a-z_]+\.[a-z0-9_]+)\s*\}\}$/);
        if (m) {
            img.setAttribute("data-var", m[1]);
            img.setAttribute("src", LOGO_EXEMPLO);
            img.classList.add("doc-var-img");
            // Modelos anteriores traziam max-height:60px inline, que impedia aumentar a altura ao arrastar no editor
            if (img.style.maxHeight) {
                if (!img.style.height) img.style.height = img.style.maxHeight;
                img.style.removeProperty("max-height");
            }
        }
    });
    const textos = [];
    const caminhar = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
    while (caminhar.nextNode()) if (/\{\{/.test(caminhar.currentNode.nodeValue)) textos.push(caminhar.currentNode);
    for (const no of textos) {
        const html = escapar(no.nodeValue).replace(VARIAVEL, (x, chave, formato) => etiqueta(chave, formato));
        const tmp = document.createElement("span");
        tmp.innerHTML = html;
        no.replaceWith(...tmp.childNodes);
    }
    div.querySelectorAll(".doc-revisar").forEach((s) => s.setAttribute("contenteditable", "false"));
    return htmlDe(div);
}

/** HTML do editor → HTML gravado ({{...}}); a API limpa de novo. */
export function paraModelo(html) {
    const div = inerte(html);
    div.querySelectorAll("span.doc-var[data-var]").forEach((s) => s.replaceWith(document.createTextNode(`{{${s.getAttribute("data-var")}}}`)));
    div.querySelectorAll("img").forEach((img) => {
        const chave = img.getAttribute("data-var") || (img.getAttribute("src") === LOGO_EXEMPLO ? "empresa.logo" : "");
        if (!chave) return;
        img.setAttribute("src", `{{${chave}}}`);
        img.removeAttribute("data-var");
        img.classList.remove("doc-var-img");
    });
    div.querySelectorAll("[contenteditable], [data-se-texto], [data-repetir-texto]").forEach((e) => ["contenteditable", "data-se-texto", "data-repetir-texto"].forEach((a) => e.removeAttribute(a)));
    const vazio = !div.textContent.trim() && !div.querySelector("img, table, hr");
    return vazio ? "" : htmlDe(div);
}

// ------------------------------------------------------------------------------------------------ seleção

function elementoAtual(editor) {
    let no = editor.s.current();
    if (!no) return null;
    if (no.nodeType === 3) no = no.parentElement;
    return no && editor.editor.contains(no) ? no : null;
}

function avisar(texto, tipo = "info") { if (window.toastr) toastr[tipo](texto); }

function mudou(editor) {
    editor.synchronizeValues();
    editor.e.fire("change");
    aoMudar();
}

// ------------------------------------------------------------------------------------------- botões extras

async function condicao(editor) {
    const el = elementoAtual(editor);
    if (!el) return avisar("Clique no parágrafo ou na linha da tabela que deve aparecer só em alguns casos.");
    const linha = el.closest("tr");
    const bloco = el.closest("p, li, h1, h2, h3, h4, div:not(.jodit-wysiwyg)");
    const alvos = [];
    if (bloco && editor.editor.contains(bloco) && bloco !== editor.editor) alvos.push(["bloco", bloco, "Este parágrafo"]);
    if (linha) alvos.push(["linha", linha, "Esta linha da tabela"]);
    if (linha) { const tabela = linha.closest("table"); if (tabela) alvos.push(["tabela", tabela, "A tabela inteira"]); }
    if (!alvos.length) return avisar("Clique dentro de um parágrafo ou de uma tabela.");
    const atual = alvos.map((a) => a[1]).find((e) => e.hasAttribute("data-se"));
    // Todas as repetições em volta (o item do check-list fica dentro do check-list)
    const escopos = repeticoesEmVolta(el).map((chave) => (catalogo.listas || []).find((l) => l.chave === chave)?.escopo);
    const opcoesVar = (catalogo.grupos || []).filter((g) => g.grupo !== "Página" && (!g.lista || escopos.includes(catalogo.listas.find((l) => l.chave === g.lista)?.escopo)))
        .map((g) => `<optgroup label="${escapar(g.grupo)}">${g.itens.filter((v) => v.tipo !== "imagem").map((v) => `<option value="${escapar(v.chave)}">${escapar(v.rotulo)}</option>`).join("")}</optgroup>`).join("");
    const r = await Swal.fire({
        title: "Mostrar só se…",
        html: `<div class="text-left md-dialogo">
            <label class="small font-weight-bold" for="cond_alvo">Aplicar a</label>
            <select id="cond_alvo" class="form-control mb-2">${alvos.map(([k, , t]) => `<option value="${k}">${t}</option>`).join("")}</select>
            <label class="small font-weight-bold" for="cond_var">Variável</label>
            <select id="cond_var" class="form-control mb-2">${opcoesVar}</select>
            <label class="small font-weight-bold" for="cond_op">Condição</label>
            <select id="cond_op" class="form-control mb-2">${Object.entries(OPERADORES).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
            <div id="cond_valor_grupo"><label class="small font-weight-bold" for="cond_valor">Valor</label>
            <input id="cond_valor" class="form-control" maxlength="200" placeholder="Ex.: 0, PR, 15/11/2026"></div>
            <p class="small text-muted mt-2 mb-0">Números com vírgula (1500,00) e datas como dd/mm/aaaa. "Tem valor" esconde também o que estiver zerado.</p></div>`,
        showCancelButton: true, showDenyButton: !!atual, denyButtonText: "Tirar a condição", confirmButtonText: "Aplicar", cancelButtonText: "Voltar",
        didOpen: () => {
            const alternar = () => $("#cond_valor_grupo").toggle(!["preenchido", "vazio"].includes($("#cond_op").val()));
            if (atual) {
                $("#cond_var").val(atual.getAttribute("data-se"));
                $("#cond_op").val(atual.getAttribute("data-se-op") || "preenchido");
                $("#cond_valor").val(atual.getAttribute("data-se-valor") || "");
            }
            $("#cond_op").on("change", alternar);
            alternar();
        },
        preConfirm: () => {
            const op = $("#cond_op").val();
            const valor = String($("#cond_valor").val() || "").trim();
            if (!["preenchido", "vazio"].includes(op) && !valor) { Swal.showValidationMessage("Informe o valor para comparar."); return false; }
            return { alvo: $("#cond_alvo").val(), variavel: $("#cond_var").val(), op, valor };
        },
    });
    if (r.isDenied && atual) {
        ["data-se", "data-se-op", "data-se-valor", "data-se-texto"].forEach((a) => atual.removeAttribute(a));
        return mudou(editor);
    }
    if (!r.isConfirmed) return;
    const alvo = alvos.find((a) => a[0] === r.value.alvo)[1];
    alvos.forEach(([, e]) => e !== alvo && e.hasAttribute("data-se") && e === atual && ["data-se", "data-se-op", "data-se-valor", "data-se-texto"].forEach((a) => e.removeAttribute(a)));
    alvo.setAttribute("data-se", r.value.variavel);
    alvo.setAttribute("data-se-op", r.value.op);
    if (["preenchido", "vazio"].includes(r.value.op)) alvo.removeAttribute("data-se-valor"); else alvo.setAttribute("data-se-valor", r.value.valor);
    marcarCondicoes(editor.editor);
    mudou(editor);
}

/** Texto da condição para o editor mostrar (atributo só de tela, a API descarta). */
export function marcarCondicoes(raiz) {
    raiz.querySelectorAll("[data-se]").forEach((e) => {
        const v = catalogo.variaveis[e.getAttribute("data-se")];
        const op = e.getAttribute("data-se-op") || "preenchido";
        const valor = e.getAttribute("data-se-valor");
        e.setAttribute("data-se-texto", `Só se ${v ? `${v.grupo} › ${v.rotulo}` : e.getAttribute("data-se")} ${OPERADORES[op] || op}${valor && !["preenchido", "vazio"].includes(op) ? ` ${valor}` : ""}`);
    });
    raiz.querySelectorAll("[data-repetir]").forEach((e) => {
        const l = (catalogo.listas || []).find((x) => x.chave === e.getAttribute("data-repetir"));
        e.setAttribute("data-repetir-texto", `Repete para cada ${l ? l.rotulo.toLowerCase() : e.getAttribute("data-repetir")}`);
    });
}

/** Listas das repetições em volta do elemento (a mais próxima primeiro). */
function repeticoesEmVolta(el) {
    const listas = [];
    for (let no = el && el.closest("[data-repetir]"); no; no = no.parentElement && no.parentElement.closest("[data-repetir]")) listas.push(no.getAttribute("data-repetir"));
    return listas;
}

/**
 * Lista com "pai" (item do check-list dentro do check-list): a linha (ou o parágrafo) de cima vira a linha do pai e as
 * duas passam a se repetir juntas para cada registro do pai, como »»[CHEC] + »»[ITEN] no desktop.
 */
function agruparNoPai(alvo, pai) {
    const anterior = alvo.previousElementSibling && !alvo.previousElementSibling.hasAttribute("data-repetir") ? alvo.previousElementSibling : null;
    const doc = alvo.ownerDocument;
    if (alvo.tagName === "TR") {
        const secao = alvo.parentElement;
        const grupo = doc.createElement("tbody");
        grupo.setAttribute("data-repetir", pai);
        if (/^(TBODY|THEAD|TFOOT)$/.test(secao.tagName)) {
            // Divide a seção: as linhas de baixo vão para uma seção nova depois do grupo
            const depois = [];
            for (let no = alvo.nextElementSibling; no; no = no.nextElementSibling) depois.push(no);
            secao.after(grupo);
            if (depois.length) { const resto = doc.createElement("tbody"); depois.forEach((no) => resto.appendChild(no)); grupo.after(resto); }
        } else (anterior || alvo).before(grupo);
        if (anterior) grupo.appendChild(anterior);
        grupo.appendChild(alvo);
        if (/^(TBODY|THEAD|TFOOT)$/.test(secao.tagName) && !secao.children.length) secao.remove();
        return;
    }
    const grupo = doc.createElement("div");
    grupo.setAttribute("data-repetir", pai);
    (anterior || alvo).before(grupo);
    if (anterior) grupo.appendChild(anterior);
    grupo.appendChild(alvo);
}

async function repetir(editor) {
    const el = elementoAtual(editor);
    const alvo = el && (el.closest("tr") || el.closest("p, li, div:not(.jodit-wysiwyg)"));
    if (!alvo || alvo === editor.editor) return avisar("Clique na linha da tabela que deve se repetir para cada item, serviço ou parcela.");
    const atual = alvo.getAttribute("data-repetir") || "";
    const r = await Swal.fire({
        title: alvo.tagName === "TR" ? "Repetir esta linha da tabela" : "Repetir este parágrafo",
        html: `<div class="text-left"><label class="small font-weight-bold" for="rep_lista">Para cada</label>
            <select id="rep_lista" class="form-control">${(catalogo.listas || []).map((l) => {
                const pai = l.pai && (catalogo.listas || []).find((x) => x.chave === l.pai);
                return `<option value="${l.chave}"${l.chave === atual ? " selected" : ""}>${escapar(l.rotulo)}${pai ? ` (dentro de cada ${escapar(pai.rotulo.toLowerCase())})` : ""}</option>`;
            }).join("")}</select>
            <p class="small text-muted mt-2 mb-0">Dentro da linha, use as variáveis do grupo correspondente (Itens, Serviços, Parcelas...). Sem registros, a linha some.
            Item do check-list: a linha de cima vira a linha do check-list e as duas se repetem juntas, com uma linha para cada item marcado.</p></div>`,
        showCancelButton: true, showDenyButton: !!atual, denyButtonText: "Não repetir", confirmButtonText: "Aplicar", cancelButtonText: "Voltar",
        preConfirm: () => $("#rep_lista").val(),
    });
    if (r.isDenied) { alvo.removeAttribute("data-repetir"); alvo.removeAttribute("data-repetir-texto"); return mudou(editor); }
    if (!r.isConfirmed) return;
    const lista = (catalogo.listas || []).find((l) => l.chave === r.value) || {};
    const acima = alvo.parentElement ? repeticoesEmVolta(alvo.parentElement) : [];
    if (lista.pai) {
        if (acima.length && (acima.length > 1 || acima[0] !== lista.pai)) return avisar("Esta linha já está dentro de outra repetição.", "warning");
        if (!acima.length) agruparNoPai(alvo, lista.pai);
    } else if (acima.length) return avisar("Esta linha já está dentro de outra repetição.", "warning");
    alvo.setAttribute("data-repetir", r.value);
    marcarCondicoes(editor.editor);
    mudou(editor);
}

function bordas(editor) {
    const el = elementoAtual(editor);
    const tabela = el && el.closest("table");
    if (!tabela) return avisar("Clique dentro da tabela.");
    tabela.classList.toggle("doc-sem-borda");
    avisar(tabela.classList.contains("doc-sem-borda") ? "Tabela sem bordas." : "Tabela com bordas.");
    mudou(editor);
}

function quebra(editor) {
    editor.s.insertHTML('<hr class="doc-quebra"><p><br></p>');
    mudou(editor);
}

// ------------------------------------------------------------------------------------------------ criação

const botao = (name, tooltip, icone, exec) => ({
    name, tooltip, exec, text: "",
    iconURL: `data:image/svg+xml;base64,${btoa(icone)}`,
});
const svg = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#1e1d3f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONES = {
    condicao: svg('<path d="M4 6h10M4 12h7M4 18h10"/><path d="M17 9l4 3-4 3"/>'),
    repetir: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
    bordas: svg('<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
    quebra: svg('<path d="M6 3v6h12V3"/><path d="M6 21v-6h12v6"/><path d="M3 12h3M9 12h2M13 12h2M18 12h3"/>'),
};

export function criarEditores({ somenteLeitura, supervisor, aoAlterar, alturas = { conteudo: 640, cabecalho: 220, rodape: 160 } }) {
    aoMudar = aoAlterar || (() => {});
    const extras = [
        botao("condicao", "Mostrar só se… (condição no parágrafo ou na linha)", ICONES.condicao, condicao),
        botao("repetir", "Repetir esta linha para cada item, serviço ou parcela", ICONES.repetir, repetir),
        botao("bordas", "Tabela com ou sem bordas", ICONES.bordas, bordas),
        botao("quebra", "Quebra de página", ICONES.quebra, quebra),
    ];
    const botoes = ["undo", "redo", "|", "bold", "italic", "underline", "|", "fontsize", "brush", "|", "align", "|", "ul", "ol", "|", "table", "image", "|",
        ...extras, ...(supervisor ? ["|", "source"] : [])];
    for (const area of AREAS) {
        editores[area] = Jodit.make(`#editor_${area}`, {
            language: "pt_br",
            readonly: !!somenteLeitura,
            toolbar: !somenteLeitura,
            toolbarAdaptive: false,
            toolbarSticky: true,
            buttons: botoes,
            height: alturas[area],
            minHeight: 120,
            showCharsCounter: false, showWordsCounter: false, showXPathInStatusbar: false, showPlaceholder: false,
            statusbar: false,
            askBeforePasteHTML: false, askBeforePasteFromWord: false, defaultActionOnPaste: "insert_clear_html",
            uploader: { insertImageAsBase64URI: true, imagesExtensions: ["jpg", "png", "jpeg", "gif"] },
            filebrowser: { ajax: { url: "" } },
            image: { editSrc: false, editLink: false, useImageEditor: false, openOnDblClick: false },
            resizer: { useAspectRatio: false, min_width: 20, min_height: 20 },
            link: { followOnDblClick: false },
            disablePlugins: ["about", "print", "preview", "speech-recognize", "ai-assistant", "spellcheck", "file", "video", "iframe", "media", "powered-by-jodit", "stat", "xpath"],
            spellcheck: true,
            defaultMode: 1,
            style: { fontFamily: '"DejaVu Sans", Verdana, Arial, sans-serif' },
            cleanHTML: { removeEmptyElements: false, fillEmptyParagraph: true, denyTags: "script,style,iframe,object,embed" },
            events: { change: () => aoMudar() },
        });
        editores[area].editor.addEventListener("click", (e) => {
            // Clique na etiqueta seleciona a variável inteira (para apagar ou trocar)
            const v = e.target.closest(".doc-var, .doc-revisar");
            if (v && !somenteLeitura) { const r = document.createRange(); r.selectNode(v); editores[area].s.selectRange(r); }
        });
    }
    return {
        editores,
        mostrar(area) {
            areaAtiva = area;
            $(".md-editor").addClass("d-none").filter(`[data-area="${area}"]`).removeClass("d-none");
        },
        ativa: () => areaAtiva,
        definir(area, html) {
            editores[area].value = doModelo(html);
            marcarCondicoes(editores[area].editor);
        },
        ler: (area) => paraModelo(editores[area].value),
        inserirVariavel(chave) {
            const ed = editores[areaAtiva];
            const v = catalogo.variaveis[chave];
            if (!v) return;
            if (v.tipo === "imagem") ed.s.insertHTML(`<img src="${LOGO_EXEMPLO}" data-var="${escapar(chave)}" class="doc-var-img" alt="${escapar(v.rotulo)}" style="height:60px">`);
            else {
                if (v.lista) {
                    const el = elementoAtual(ed);
                    if (!repeticoesEmVolta(el).includes(v.lista)) avisar(`"${v.rotulo}" só é trocado dentro de uma linha marcada com "Repetir para cada ${(catalogo.listas.find((l) => l.chave === v.lista) || {}).rotulo || ""}". Use o botão de repetir na linha da tabela.`, "warning");
                }
                ed.s.insertHTML(`${etiqueta(chave)}&nbsp;`);
            }
            mudou(ed);
        },
        inserirBloco(html) {
            const ed = editores[areaAtiva];
            ed.s.insertHTML(doModelo(html));
            marcarCondicoes(ed.editor);
            mudou(ed);
        },
        focar() { editores[areaAtiva].s.focus(); },
        largura(paisagem, margens) {
            // Folha A4 na tela: 210 × 297 mm (96 dpi: 1 mm ≈ 3,78 px), com as margens da página
            const mm = 3.78;
            $("#folha").css({ "--md-largura": `${Math.round((paisagem ? 297 : 210) * mm)}px`, "--md-esq": `${Math.round(margens.esquerda * mm)}px`, "--md-dir": `${Math.round(margens.direita * mm)}px` });
        },
    };
}
