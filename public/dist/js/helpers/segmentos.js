/*
 * Seletor segmentado (.tn-segmentos, visual em dist/css/telas_nova.css) para filtros curtos: situação, sim/não ou
 * poucos valores (até ~4 opções curtas). Não troca o filtro: o <select> continua na página (escondido) e é ele que os
 * scripts da tela leem e gravam; os botões só o espelham.
 *
 * Uso na view (carregado por templates/admin_template.php em todas as páginas, sem import):
 *   <div class="form-group">
 *       <label for="filtro_ativo">Situação</label>
 *       <select id="filtro_ativo" class="form-control" data-segmentos>
 *           <option value="S" selected>Ativos</option>
 *           <option value="N">Inativos</option>
 *           <option value="">Todos</option>
 *       </select>
 *   </div>
 * - o texto de cada botão é o da opção, ou data-rotulo="..." na <option> para um texto mais curto;
 * - o .form-group ganha a classe filtro-segmentos (largura automática na barra; linha inteira no celular);
 * - o clique grava o select e dispara "change" (o mesmo evento que a tela já escuta);
 * - quando o JS da tela grava o select sem evento ($("#x").val("S"), select.value = "S", filtros restaurados,
 *   "Limpar"), os botões acompanham sozinhos.
 * Selects criados depois do carregamento: iniciarSegmentos(container) deste módulo, ou window.iniciarSegmentos(container).
 */

const SELETOR = "select[data-segmentos]";
const ligados = new WeakMap();

function sincronizar(select) {
    const grupo = ligados.get(select);
    if (!grupo) return;
    grupo.querySelectorAll(".tn-segmento").forEach((botao) => {
        botao.setAttribute("aria-pressed", botao.dataset.valor === select.value ? "true" : "false");
        botao.disabled = select.disabled;
    });
}

function sincronizarTodos() {
    document.querySelectorAll(SELETOR).forEach(sincronizar);
}

// Gravações sem evento: select.value = "..." (propriedade) e $(select).val("...") (jQuery marca as <option>)
function acompanharGravacoes(select) {
    const descritor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    if (descritor && descritor.set) {
        Object.defineProperty(select, "value", {
            configurable: true,
            get() { return descritor.get.call(this); },
            set(valor) { descritor.set.call(this, valor); sincronizar(this); },
        });
    }
}

let jqueryLigado = false;
function acompanharJquery() {
    const $ = window.jQuery;
    if (jqueryLigado || !$ || !$.valHooks || !$.valHooks.select) return;
    jqueryLigado = true;
    const original = $.valHooks.select.set;
    $.valHooks.select.set = function (elem, value) {
        const retorno = original.call(this, elem, value);
        if (ligados.has(elem)) setTimeout(() => sincronizar(elem));
        return retorno;
    };
    // Garantia extra: depois de cada desenho de grid (filtros restaurados antes da primeira busca)
    $(document).on("preXhr.dt draw.dt", sincronizarTodos);
}

function ligar(select) {
    if (ligados.has(select)) return;

    const grupo = document.createElement("div");
    grupo.className = "tn-segmentos";
    grupo.setAttribute("role", "group");

    const label = select.id ? document.querySelector(`label[for="${CSS.escape(select.id)}"]`) : null;
    if (label) {
        // O rótulo deixa de apontar para o select escondido e passa a nomear o grupo
        const rotulo = document.createElement("span");
        rotulo.className = "tn-rotulo";
        rotulo.id = label.id || `rotulo_${select.id}`;
        rotulo.innerHTML = label.innerHTML;
        label.replaceWith(rotulo);
        grupo.setAttribute("aria-labelledby", rotulo.id);
    } else if (select.getAttribute("aria-label")) {
        grupo.setAttribute("aria-label", select.getAttribute("aria-label"));
    }

    Array.from(select.options).forEach((opcao) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "tn-segmento";
        botao.dataset.valor = opcao.value;
        botao.textContent = opcao.dataset.rotulo || opcao.textContent.trim();
        if (opcao.title) botao.title = opcao.title;
        botao.addEventListener("click", () => {
            if (select.value === opcao.value) return;
            select.value = opcao.value;
            // Evento nativo: também chega aos .on("change") do jQuery
            select.dispatchEvent(new Event("change", { bubbles: true }));
        });
        grupo.appendChild(botao);
    });

    // Setas ← → entre os botões, como num grupo de opções
    grupo.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const botoes = Array.from(grupo.querySelectorAll(".tn-segmento"));
        const atual = botoes.indexOf(document.activeElement);
        if (atual < 0) return;
        const proximo = botoes[(atual + (e.key === "ArrowRight" ? 1 : -1) + botoes.length) % botoes.length];
        proximo.focus();
        proximo.click();
        e.preventDefault();
    });

    select.classList.add("sr-only");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    select.before(grupo);
    const formGroup = select.closest(".form-group");
    if (formGroup) formGroup.classList.add("filtro-segmentos");

    ligados.set(select, grupo);
    acompanharGravacoes(select);
    select.addEventListener("change", () => sincronizar(select));
    sincronizar(select);
}

export function iniciarSegmentos(raiz = document) {
    acompanharJquery();
    raiz.querySelectorAll(SELETOR).forEach(ligar);
}

/** Atualiza os botões de todos os seletores (normalmente não é preciso chamar). */
export function sincronizarSegmentos() {
    sincronizarTodos();
}

window.iniciarSegmentos = iniciarSegmentos;

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => iniciarSegmentos());
} else {
    iniciarSegmentos();
}
