import { api_get } from "../../../helpers/api/get.js";
import { escapar, botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { lembrar, obter, itensMenu } from "./acoes.js";

/*
 * Visão "Kanban" de Operações/Apontamentos (o quadro já existente na web, mantido pela decisão 5): GET /operacoes/painel
 * devolve as últimas 500 operações das ordens que o usuário pode ver, já com a coluna calculada (programado, em atraso,
 * em andamento, finalizado). Os filtros da tela que fazem sentido no quadro (busca, situação, célula, código da
 * produção, projeto, pedido e período pela data programada) são aplicados aqui. Como no quadro anterior: marcar
 * cartões (um a um ou a coluna inteira) e apontar em lote, "Desmarcar todas", engenharia do produto direto pelo cartão,
 * cronômetro dos cartões em andamento/atraso, relógio e o resumo por situação; e agora também o menu "Mais ações"
 * no cartão, a prévia no clique (↑/↓ percorre os cartões) e o agrupamento dos cartões por célula, etapa ou pedido.
 */

const COLUNAS = [
    ["PROGRAMADO", "Programado"],
    ["ATRASADO", "Em atraso"],
    ["EM_ANDAMENTO", "Em andamento"],
    ["FINALIZADO", "Finalizado"],
];
const LIMITE_COLUNA = 100;

let operacoes = [];
const selecionados = new Set();
let ativo = null;

const pad = (n) => String(n).padStart(2, "0");
function relogio(ms) {
    const s = Math.floor(Math.abs(ms) / 1000);
    const dias = Math.floor(s / 86400);
    const texto = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    return dias ? `${dias}d ${texto}` : texto;
}
const dataHora = (v) => {
    const d = v ? new Date(v) : null;
    return d && !isNaN(d) ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "";
};

/** Situação do apontamento (vocabulário da lista) a partir do status do quadro. */
export function situacaoDoCartao(o) {
    if (o.status === "FINALIZADO") return "FINALIZADO";
    if (o.pausada) return "PAUSADA";
    if (o.status === "EM_ANDAMENTO" || o.status === "ATRASADO") return "EM ANDAMENTO";
    return "NAO INICIADA";
}

const SITUACAO_FILTRO = { nao_iniciada: "NAO INICIADA", em_andamento: "EM ANDAMENTO", pausada: "PAUSADA", finalizada: "FINALIZADO" };
const AGRUPAR = {
    celula: (o) => o.cellName || "Sem célula",
    etapa: (o) => o.name || "Sem descrição",
    pedido: (o) => (o.cod_interno && o.cod_interno !== "-" ? `Pedido ${o.cod_interno}` : o.pedido && o.pedido !== "-" ? `Pedido ${o.pedido}` : "Sem pedido"),
};

// Dia (aaaa-mm-dd, hora local) da data programada da operação
const dia = (v) => {
    const d = v ? new Date(v) : null;
    return d && !isNaN(d) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "";
};

function filtrar(f) {
    const texto = String(f.texto || "").trim().toLowerCase();
    const codProducao = String(f.cod_producao || "").trim().toLowerCase();
    const pedido = String(f.pedido || "").trim().toLowerCase();
    const situacao = SITUACAO_FILTRO[f.situacao] || "";
    return operacoes.filter((o) => {
        if (f.celula && String(o.cellId) !== String(f.celula)) return false;
        if (situacao && situacaoDoCartao(o) !== situacao) return false;
        if (codProducao && ![o.ordemProducao, o.cod_producao, o.producao].some((v) => String(v || "").toLowerCase().includes(codProducao))) return false;
        if (f.projeto && String(o.idProjeto || "") !== String(f.projeto)) return false;
        if (pedido && ![o.pedido, o.cod_interno, o.id_interna].some((v) => String(v || "").toLowerCase().includes(pedido))) return false;
        if (f.data_inicial || f.data_final) {
            const d = dia(o.dataProgramada);
            if (!d || (f.data_inicial && d < f.data_inicial) || (f.data_final && d > f.data_final)) return false;
        }
        if (texto && ![o.name, o.ordemProducao, o.producao, o.cod_barras, o.pedido, o.cod_interno, o.projeto, o.cellName, o.maquinaNome, o.recurso, o.worker]
            .some((v) => String(v || "").toLowerCase().includes(texto))) return false;
        return true;
    });
}

function tempo(o) {
    const atrasado = o.status === "ATRASADO";
    if (o.status === "FINALIZADO") {
        const ms = o.endTime && o.startTime ? new Date(o.endTime) - new Date(o.startTime) : 0;
        return { texto: relogio(Math.max(0, ms || 0)), inicio: "", rotulo: "Duração" };
    }
    const desde = atrasado ? (o.atrasadoDesde || o.dataFim) : o.startTime;
    if (!desde || o.status === "PROGRAMADO") return { texto: "", inicio: "", rotulo: "" };
    return { texto: relogio(Date.now() - new Date(desde).getTime()), inicio: desde, rotulo: atrasado ? "Atraso" : "Em execução" };
}

function cartao(o) {
    const t = tempo(o);
    const id = String(o.id);
    const inicioAtrasado = o.status === "PROGRAMADO" && o.programadoAtrasado;
    const pedido = o.cod_interno && o.cod_interno !== "-" ? o.cod_interno : o.pedido;
    const registro = obter(id) || { id };
    return `
        <article class="op-cartao${selecionados.has(id) ? " selecionado" : ""}${ativo === id ? " ativo" : ""}${inicioAtrasado ? " inicio-atrasado" : ""}" data-id="${escapar(id)}" role="listitem" tabindex="0">
            <div class="op-cartao-topo">
                <input type="checkbox" class="op-cartao-marcar" data-id="${escapar(id)}" ${selecionados.has(id) ? "checked" : ""} aria-label="Marcar ${escapar(o.name)}">
                <span class="badge badge-light border grid-numero" title="Ordem ${escapar(o.producao || "")}">${escapar(o.ordemProducao)}</span>
                ${o.pausada ? '<span class="badge badge-warning">Pausada</span>' : ""}
                ${inicioAtrasado ? '<span class="badge badge-light border border-warning" title="O início previsto já passou">Início atrasado</span>' : ""}
                <span class="op-prioridade" title="Prioridade (ordem no roteiro)">#${escapar(o.priority)}</span>
            </div>
            <div class="op-cartao-nome">${escapar(o.name)}</div>
            <div class="op-cartao-meta">${[pedido && pedido !== "-" ? `Pedido ${escapar(pedido)}` : "", o.projeto && !["-", "SEM PROJETO"].includes(String(o.projeto).toUpperCase()) ? escapar(o.projeto) : "", o.cellName ? escapar(o.cellName) : "", o.maquinaNome ? escapar(o.maquinaNome) : ""].filter(Boolean).join(" · ")}</div>
            <div class="op-cartao-meta">${o.dataInicio ? `Início ${dataHora(o.dataInicio)}` : ""}${o.dataFim ? ` · ${o.status === "FINALIZADO" ? "Fim" : "Fim previsto"} ${dataHora(o.dataFim)}` : ""}</div>
            ${t.texto ? `<div class="op-cartao-tempo${o.status === "ATRASADO" ? " atrasado" : ""}"${t.inicio ? ` data-desde="${escapar(t.inicio)}"` : ""}>${t.rotulo}: <span>${t.texto}</span></div>` : ""}
            <div class="op-cartao-rodape">
                <span class="op-cartao-meta"><i class="fas fa-user fa-fw"></i>${escapar(o.worker || "")}</span>
                <div class="btn-group op-cartao-acoes">
                    <button type="button" class="btn btn-sm btn-light border" data-acao-operacao="engenharia" data-codigo="${escapar(id)}" title="Engenharia do produto, com o estoque por setor, transferência e substituição"><i class="fas fa-sitemap"></i><span class="sr-only">Engenharia do produto</span></button>
                    ${botaoMaisAcoes(itensMenu(registro))}
                </div>
            </div>
        </article>`;
}

function cartoes(itens, agrupar) {
    const lista = itens.slice(0, LIMITE_COLUNA);
    if (!AGRUPAR[agrupar]) return lista.map(cartao).join("");
    const grupos = new Map();
    lista.forEach((o) => { const g = AGRUPAR[agrupar](o); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(o); });
    return [...grupos.entries()].map(([nome, ops]) => `<div class="op-kanban-grupo"><span>${escapar(nome)}</span><span>${ops.length}</span></div>${ops.map(cartao).join("")}`).join("");
}

export function desenharKanban(filtros) {
    const lista = filtrar(filtros);
    const agrupar = $("#kanban_agrupar").val() || "";
    const cont = (k) => lista.filter((o) => o.status === k).length;
    $("#kanban_resumo").html(`
        <span class="badge badge-light border">${lista.length.toLocaleString("pt-BR")} operaç${lista.length === 1 ? "ão" : "ões"}</span>
        ${COLUNAS.map(([k, t]) => `<span class="badge badge-light border">${t}: ${cont(k)}</span>`).join("")}
        <span class="badge badge-light border">Pausadas: ${lista.filter((o) => o.pausada && o.status !== "FINALIZADO").length}</span>`);
    // Menus "Mais ações" que ficaram no body (abertos fora do quadro) somem com o redesenho
    $("body > .op-menu-flutuante").remove();
    $("#kanban").html(COLUNAS.map(([chave, titulo]) => {
        let itens = lista.filter((o) => o.status === chave);
        if (chave === "PROGRAMADO") {
            itens = itens.sort((a, b) => (b.programadoAtrasado - a.programadoAtrasado) || ((a.priority || 0) - (b.priority || 0)));
        }
        const visiveis = itens.slice(0, LIMITE_COLUNA);
        const todos = visiveis.length && visiveis.every((o) => selecionados.has(String(o.id)));
        return `
            <section class="op-kanban-col" data-coluna="${chave}" aria-label="${titulo}">
                <header>
                    <label class="mb-0 d-flex align-items-center op-gap" title="Marcar todos os cartões da coluna">
                        <input type="checkbox" class="op-col-marcar" data-coluna="${chave}" ${todos ? "checked" : ""} ${visiveis.length ? "" : "disabled"} aria-label="Marcar todos de ${titulo}">
                        <span>${titulo}</span>
                    </label>
                    <span class="badge badge-light border">${itens.length}</span>
                </header>
                <div class="op-kanban-corpo">
                    ${itens.length ? cartoes(itens, agrupar) : '<div class="op-kanban-vazio">Nenhuma operação</div>'}
                    ${itens.length > LIMITE_COLUNA ? `<div class="op-kanban-vazio">E mais ${itens.length - LIMITE_COLUNA} operações: use os filtros para refinar.</div>` : ""}
                </div>
            </section>`;
    }).join(""));
    return lista.length;
}

const registroDo = (o) => ({
    id: o.id, cod_barras: o.cod_barras, producao: o.producao, cod_producao: o.cod_producao, operacao: o.name, prioridade: o.priority,
    situacao: situacaoDoCartao(o), recurso: o.recurso || o.maquinaNome || "", maquina_id: o.maquinaId || null,
});

/** Recarrega as operações do quadro (sem perder a seleção) e redesenha. */
export async function carregarKanban(filtros) {
    const r = await api_get("/operacoes/painel", {});
    if (!r || typeof r !== "object" || !r.success) {
        toastr["error"]("Não foi possível carregar o quadro das operações. Tente novamente.");
        return desenharKanban(filtros);
    }
    operacoes = Array.isArray(r.data) ? r.data : [];
    const ids = new Set(operacoes.map((o) => String(o.id)));
    [...selecionados].forEach((id) => { if (!ids.has(id)) selecionados.delete(id); });
    operacoes.forEach((o) => lembrar(registroDo(o)));
    return desenharKanban(filtros);
}

/** Operações marcadas no quadro, no formato do apontamento em lote. */
export function marcadasKanban() {
    return operacoes.filter((o) => selecionados.has(String(o.id))).map(registroDo);
}
export const limparMarcadasKanban = () => selecionados.clear();
export const quantidadeMarcadasKanban = () => selecionados.size;

/** Cartões na ordem da tela (coluna a coluna), para ↑/↓ com a prévia aberta. */
export function proximoCartao(atual, passo) {
    const ids = $("#kanban .op-cartao").map((i, el) => String($(el).data("id"))).get();
    if (!ids.length) return null;
    const i = ids.indexOf(String(atual));
    const j = i < 0 ? 0 : i + passo;
    return j >= 0 && j < ids.length ? ids[j] : null;
}

export function destacarCartao(id) {
    ativo = id === null || id === undefined ? null : String(id);
    $("#kanban .op-cartao").removeClass("ativo");
    if (ativo === null) return;
    const $c = $(`#kanban .op-cartao[data-id="${CSS.escape(ativo)}"]`).addClass("ativo");
    if ($c.length) $c[0].scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Eventos do quadro: marcar cartões, clique/Enter abre a prévia; relógio e cronômetro dos cartões. */
export function ligarKanban({ aoMarcar, abrirPrevia, aoAgrupar }) {
    $("#kanban").on("change", ".op-cartao-marcar", function () {
        const id = String($(this).data("id"));
        if (this.checked) selecionados.add(id); else selecionados.delete(id);
        $(this).closest(".op-cartao").toggleClass("selecionado", this.checked);
        const $col = $(this).closest(".op-kanban-col");
        $col.find(".op-col-marcar").prop("checked", $col.find(".op-cartao-marcar").toArray().every((c) => c.checked));
        aoMarcar();
    });
    $("#kanban").on("change", ".op-col-marcar", function () {
        const marcar = this.checked;
        $(this).closest(".op-kanban-col").find(".op-cartao-marcar").each(function () {
            const id = String($(this).data("id"));
            if (marcar) selecionados.add(id); else selecionados.delete(id);
            $(this).prop("checked", marcar).closest(".op-cartao").toggleClass("selecionado", marcar);
        });
        aoMarcar();
    });
    $("#btnKanbanDesmarcar").on("click", () => {
        selecionados.clear();
        $("#kanban .op-cartao-marcar, #kanban .op-col-marcar").prop("checked", false);
        $("#kanban .op-cartao").removeClass("selecionado");
        aoMarcar();
    });
    $("#kanban_agrupar").on("change", aoAgrupar);
    $("#kanban").on("click keydown", ".op-cartao", function (e) {
        if (e.type === "keydown" && e.key !== "Enter") return;
        if ($(e.target).closest("input, a, button, .dropdown-menu").length) return;
        if (e.type === "keydown") e.stopPropagation();
        destacarCartao($(this).data("id"));
        abrirPrevia(ativo);
    });
    // O menu "Mais ações" do cartão abre por cima do quadro (a coluna rola e cortaria o menu)
    $("#kanban").on("show.bs.dropdown", ".op-cartao-acoes", function () {
        const $menu = $(this).children(".dropdown-menu");
        if ($menu.length) $menu.addClass("op-menu-flutuante").data("origem", this).appendTo("body");
    });
    $(document).on("hidden.bs.dropdown", (e) => {
        const $menu = $("body > .op-menu-flutuante").filter((i, m) => $(m).data("origem") === e.target);
        if ($menu.length && document.body.contains(e.target)) $menu.appendTo(e.target); else $menu.remove();
    });
    setInterval(() => {
        if (!$("#visao_kanban").is(":visible")) return;
        const agora = Date.now();
        $("#kanban_relogio").text(new Date(agora).toLocaleTimeString("pt-BR"));
        document.querySelectorAll("#kanban .op-cartao-tempo[data-desde] span").forEach((el) => {
            const desde = new Date(el.parentElement.getAttribute("data-desde")).getTime();
            if (!isNaN(desde)) el.textContent = relogio(agora - desde);
        });
    }, 1000);
}
