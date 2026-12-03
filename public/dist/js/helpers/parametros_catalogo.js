/*
 * Parâmetros do desktop exibidos por assunto (catálogo da API em GET /parametros_sistema): usado em
 * Parâmetros > Parâmetros do sistema (os "para todas as empresas") e em Empresas > Parâmetros da empresa,
 * aba Regras das telas (os "por empresa"). Um card por assunto, cada parâmetro com o nome, a explicação e o campo.
 *
 *   const editor = criarEditorParametros({ container, nivel: "sistema" | "empresa", busca })
 *   editor.carregar(assuntos, valores)   desenha os cards com os valores gravados
 *   editor.mudancas()                    { CHAVE: valor } só do que o usuário mudou
 *   editor.desfazer()                    volta aos valores gravados
 */

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Opções de uma lista que dependem de outro parâmetro (catálogo `opcoesPor: { campo, valores: { X: {...} } }`, ex.: a
// liberação da comissão conforme "Comissão gerada por"); sem valor do outro, as opções gerais
function opcoesDe(c, valores) {
    if (!c.opcoesPor) return c.opcoes;
    return (c.opcoesPor.valores || {})[String((valores || {})[c.opcoesPor.campo] ?? "")] || c.opcoes;
}

// Listas de vários valores: tipo → texto quando nada está escolhido
const MULTIPLOS = { status_lista: "Todos os status", transacoes_ranque: "Todas as transações de venda" };

// Ordena os valores de uma lista múltipla: números (status) ou "empresa-transação"
const ordenarMultiplo = (v) => [...v].sort((a, b) => {
    const [a1, a2] = String(a).split("-").map(Number);
    const [b1, b2] = String(b).split("-").map(Number);
    return a1 - b1 || (a2 || 0) - (b2 || 0);
});

function controle(nivel, c, valor, valores) {
    const id = `${nivel}_${c.chave}`;
    const attrs = `id="${id}" data-chave="${c.chave}"${c.opcoesPor ? ` data-depende="${escapar(c.opcoesPor.campo)}"` : ""}`;
    if (c.tipo === "sn") {
        return `<div class="custom-control custom-switch mt-1">
            <input type="checkbox" class="custom-control-input campo-parametro" ${attrs} ${valor === "S" ? "checked" : ""}>
            <label class="custom-control-label" for="${id}">${valor === "S" ? "Sim" : "Não"}</label>
        </div>`;
    }
    // "transacao": transações da empresa vindas da API em `opcoes` (0 = em branco); sem `opcoes`, campo numérico
    // "etiqueta_modelo": modelos de etiqueta de faturamento vindos da API em `opcoes` (0 = o modelo padrão)
    const comLista = ["transacao", "etiqueta_modelo"].includes(c.tipo) && c.opcoes;
    // "status_lista": vários status (códigos separados por vírgula; vazio = todos), opções vindas da API
    // "transacoes_ranque": várias transações "empresa-transação" (vazio = todas as de venda), opções vindas da API
    if (MULTIPLOS[c.tipo]) {
        const escolhidos = String(valor ?? "").split(",").filter(Boolean);
        return `<select multiple class="form-control campo-parametro campo-parametro-multiplo" ${attrs} aria-label="${escapar(c.rotulo)}" data-placeholder="${escapar(MULTIPLOS[c.tipo])}">
            ${Object.entries(c.opcoes || {}).map(([v, t]) => `<option value="${escapar(v)}" ${escolhidos.includes(String(v)) ? "selected" : ""}>${escapar(t)}</option>`).join("")}
        </select>`;
    }
    if (c.tipo === "lista" || comLista) {
        const atual = comLista && (valor === null || valor === undefined || valor === "") ? "0" : valor;
        return `<select class="form-control campo-parametro" ${attrs} aria-label="${escapar(c.rotulo)}">
            ${Object.entries(opcoesDe(c, valores)).map(([v, t]) => `<option value="${escapar(v)}" ${String(v) === String(atual) ? "selected" : ""}>${escapar(t)}</option>`).join("")}
        </select>`;
    }
    if (c.tipo === "texto") {
        // Textos longos (ex.: mensagem padrão das cotações) em caixa de várias linhas
        if ((c.max || 255) > 255) {
            return `<textarea class="form-control campo-parametro" ${attrs} rows="3" maxlength="${c.max}" aria-label="${escapar(c.rotulo)}">${escapar(valor)}</textarea>`;
        }
        return `<input type="text" class="form-control campo-parametro" ${attrs} maxlength="${c.max || 255}" value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">`;
    }
    if (c.tipo === "data") {
        return `<input type="date" class="form-control campo-parametro" ${attrs} value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">`;
    }
    // moeda (R$) e percentual (%) aceitam duas casas
    const decimal = c.tipo === "moeda" || c.tipo === "percentual";
    const passo = decimal ? 'step="0.01" inputmode="decimal"' : 'step="1" inputmode="numeric"';
    return `<div class="input-group">
        ${c.tipo === "moeda" ? '<div class="input-group-prepend"><span class="input-group-text">R$</span></div>' : ""}
        <input type="number" class="form-control campo-parametro" ${attrs} min="${c.min}" max="${c.max}" ${passo} value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">
        ${c.tipo === "percentual" ? '<div class="input-group-append"><span class="input-group-text">%</span></div>' : ""}
    </div>`;
}

export function criarEditorParametros({ container, nivel, busca = null, vazio = null }) {
    const $c = $(container);
    let original = {};
    let atual = {};
    let assuntos = [];

    function desenhar() {
        $c.html(assuntos.map((a) => `
            <div class="card bloco-parametros">
                <div class="card-header"><h2 class="card-title"><i class="fas ${escapar(a.icone || "fa-cog")} mr-2 text-muted"></i>${escapar(a.rotulo)}</h2></div>
                <div class="card-body pb-1">${(a[nivel] || []).map((c) => `
                    <div class="parametro row py-2 border-top" data-busca="${escapar(`${c.rotulo} ${c.ajuda} ${c.chave} ${a.rotulo}`.toLowerCase())}">
                        <div class="col-12 col-md-7">
                            <label class="font-weight-bold mb-0" for="${nivel}_${c.chave}">${escapar(c.rotulo)}</label>
                            <div class="ajuda mb-0">${escapar(c.ajuda)}</div>
                        </div>
                        <div class="col-12 col-md-5 mt-1 mt-md-0">${controle(nivel, c, atual[c.chave], atual)}</div>
                    </div>`).join("")}
                </div>
            </div>`).join("") || '<p class="text-muted">Nenhum parâmetro neste nível.</p>');
        if ($.fn.select2) $c.find(".campo-parametro-multiplo").each(function () { $(this).select2({ theme: "bootstrap4", width: "100%", placeholder: $(this).data("placeholder"), allowClear: true }); });
        filtrar();
    }

    function filtrar() {
        const termo = busca ? String($(busca).val() || "").trim().toLowerCase() : "";
        let visiveis = 0;
        $c.find(".parametro").each(function () {
            const ok = !termo || String($(this).data("busca")).includes(termo);
            $(this).toggle(ok);
            if (ok) visiveis++;
        });
        $c.find(".bloco-parametros").each(function () {
            $(this).toggle(!termo || $(this).find(".parametro:visible").length > 0);
        });
        if (vazio) $(vazio).toggleClass("d-none", !termo || visiveis > 0);
    }

    $c.on("change input", ".campo-parametro", function () {
        const chave = $(this).data("chave");
        const v = $(this).val();
        // Lista de vários valores (status, transações): códigos em ordem, separados por vírgula
        atual[chave] = this.type === "checkbox" ? (this.checked ? "S" : "N")
            : Array.isArray(v) ? ordenarMultiplo(v).join(",") : v;
        if (this.type === "checkbox") $(this).next("label").text(this.checked ? "Sim" : "Não");
        // Mesmo parâmetro em mais de um assunto: os outros campos acompanham
        $c.find(`.campo-parametro[data-chave="${chave}"]`).not(this).each(function () {
            if (this.type === "checkbox") { this.checked = atual[chave] === "S"; $(this).next("label").text(this.checked ? "Sim" : "Não"); } else if (!this.multiple) $(this).val(atual[chave]);
        });
        // Listas que dependem deste parâmetro trocam as opções (valor que deixou de existir vai para a primeira opção)
        $c.find(`.campo-parametro[data-depende="${chave}"]`).each(function () {
            const dep = $(this).data("chave");
            const def = assuntos.flatMap((a) => a[nivel] || []).find((x) => x.chave === dep);
            if (!def) return;
            const opcoes = opcoesDe(def, atual);
            if (!Object.prototype.hasOwnProperty.call(opcoes, String(atual[dep] ?? ""))) atual[dep] = Object.keys(opcoes)[0];
            $(this).html(Object.entries(opcoes).map(([v, t]) => `<option value="${escapar(v)}" ${String(v) === String(atual[dep]) ? "selected" : ""}>${escapar(t)}</option>`).join(""));
        });
    });
    if (busca) $(busca).on("input", filtrar);

    return {
        carregar(lista, valores) {
            assuntos = lista || [];
            original = { ...(valores || {}) };
            atual = { ...original };
            desenhar();
        },
        // null e vazio são o mesmo valor (ex.: data em branco gravada como NULL)
        mudancas: () => Object.fromEntries(Object.entries(atual).filter(([k, v]) => String(v ?? "") !== String(original[k] ?? ""))),
        alterado() { return Object.keys(this.mudancas()).length > 0; },
        desfazer() { atual = { ...original }; desenhar(); },
    };
}
