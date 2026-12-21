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

// Valores em R$ e %: na tela no formato brasileiro com duas casas ("78,50", "1.234,56"); a API recebe o número com
// ponto ("78.5"), como antes
const formatarDecimal = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? ""
    : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// Texto digitado → número com duas casas (null se vazio ou inválido). Aceita "78,5", "1.234,56", "78.50" e "1.234"
// (ponto seguido de três dígitos, sem vírgula, é separador de milhar)
function lerDecimal(texto) {
    let t = String(texto ?? "").replace(/[R$%\s]/g, "");
    if (!t) return null;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if ((t.match(/\./g) || []).length > 1 || /^-?\d{1,3}\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
    const n = Number(t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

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
    // "crm_vinculo": cadastro do CRM (status, estratégia, evento, fase) vindo da API em `opcoes` (0 = em branco)
    // "serie", "status", "tipo_recebimento" e "ped_vinculo": opções vindas da API em `opcoes` (0 = nenhum/em branco)
    const comLista = ["transacao", "serie", "etiqueta_modelo", "crm_vinculo", "status", "tipo_recebimento", "ped_vinculo"].includes(c.tipo) && c.opcoes;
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
        // Segredo (ex.: chave do Google Maps): a API manda só a máscara com os 4 últimos caracteres; sem mexer, a máscara
        // volta e a API mantém o gravado
        if (c.segredo) {
            return `<input type="text" class="form-control campo-parametro" ${attrs} maxlength="${c.max || 255}" value="${escapar(valor)}" autocomplete="off" spellcheck="false" placeholder="Não configurada" aria-label="${escapar(c.rotulo)}">`;
        }
        return `<input type="text" class="form-control campo-parametro" ${attrs} maxlength="${c.max || 255}" value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">`;
    }
    if (c.tipo === "data") {
        return `<input type="date" class="form-control campo-parametro" ${attrs} value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">`;
    }
    // moeda (R$) e percentual (%): texto no formato brasileiro com duas casas (o campo numérico do navegador mostrava
    // "78.5"); os limites do catálogo são aplicados ao sair do campo
    const decimal = c.tipo === "moeda" || c.tipo === "percentual";
    const campo = decimal
        ? `<input type="text" class="form-control campo-parametro campo-decimal text-right" ${attrs} inputmode="decimal" data-min="${escapar(c.min ?? "")}" data-max="${escapar(c.max ?? "")}" value="${escapar(formatarDecimal(valor))}" placeholder="0,00" aria-label="${escapar(c.rotulo)}">`
        : `<input type="number" class="form-control campo-parametro" ${attrs} min="${c.min}" max="${c.max}" step="1" inputmode="numeric" value="${escapar(valor)}" aria-label="${escapar(c.rotulo)}">`;
    return `<div class="input-group">
        ${c.tipo === "moeda" ? '<div class="input-group-prepend"><span class="input-group-text">R$</span></div>' : ""}
        ${campo}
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

    $c.on("change input", ".campo-parametro", function (e) {
        const chave = $(this).data("chave");
        const v = $(this).val();
        if ($(this).hasClass("campo-decimal")) {
            let n = lerDecimal(v);
            // Ao sair do campo: limites do catálogo e o valor arrumado no formato brasileiro
            if (e.type === "change" && n !== null) {
                const min = $(this).data("min");
                const max = $(this).data("max");
                if (min !== "" && min !== undefined && n < Number(min)) n = Number(min);
                if (max !== "" && max !== undefined && n > Number(max)) n = Number(max);
            }
            // O mesmo número do gravado (ex.: "78,50" e 78.5) não conta como alteração
            const gravado = original[chave];
            atual[chave] = n === null ? "" : (gravado !== null && gravado !== undefined && gravado !== "" && Number(gravado) === n ? gravado : String(n));
            if (e.type === "change") $(this).val(formatarDecimal(atual[chave]));
        } else {
            // Lista de vários valores (status, transações): códigos em ordem, separados por vírgula
            atual[chave] = this.type === "checkbox" ? (this.checked ? "S" : "N")
                : Array.isArray(v) ? ordenarMultiplo(v).join(",") : v;
        }
        if (this.type === "checkbox") $(this).next("label").text(this.checked ? "Sim" : "Não");
        // Mesmo parâmetro em mais de um assunto: os outros campos acompanham
        $c.find(`.campo-parametro[data-chave="${chave}"]`).not(this).each(function () {
            if (this.type === "checkbox") { this.checked = atual[chave] === "S"; $(this).next("label").text(this.checked ? "Sim" : "Não"); } else if ($(this).hasClass("campo-decimal")) $(this).val(formatarDecimal(atual[chave])); else if (!this.multiple) $(this).val(atual[chave]);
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
