import { api_get } from "../../../helpers/api/get.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { SITUACOES, seloSituacao, urlDe, colunaNumero, colunaProduto, colunaQuantidade, colunaDataEsperada, colunaAcoes } from "./listagem.js";

/*
 * Compras > Solicitações de compra, visão "Por grupo": as solicitações dos filtros da tela somadas pelo grupo do produto
 * (produtos do cadastro e sem cadastro; "Produtos sem grupo" quando não têm) ou do serviço, com as contagens por situação
 * (GET /solicitacoes_compra/?agrupar=grupo). Cada grupo expande para as solicitações dele (grupo=P:12 / S:3), 50 por vez.
 */

const POR_VEZ = 50;
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** Parâmetros da API a partir dos filtros da tela (os mesmos da grid). */
function paramsDe(filtros) {
    const p = { situacao: filtros.situacao || "todas" };
    ["texto", "tipo", "filial", "solicitante", "em_cotacao", "urgente", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (filtros[k]) p[k] = filtros[k]; });
    return p;
}

function seloContagem(sc, qtd) {
    if (!qtd) return "";
    const [nome, cor] = SITUACOES[sc];
    return `<span class="badge badge-${cor} mr-1" title="${escapar(nome)}">${escapar(nome)} ${qtd.toLocaleString("pt-BR")}</span>`;
}

/** Urgentes aguardando ou em compra. */
const seloUrgentes = (qtd) => (qtd ? `<span class="badge badge-danger mr-1" title="Aguardando ou em compra com a data esperada antes do prazo normal de compra">${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "urgente" : "urgentes"}</span>` : "");

function desenharGrupo(g) {
    const sub = [
        `${g.solicitacoes.toLocaleString("pt-BR")} ${g.solicitacoes === 1 ? "solicitação" : "solicitações"}`,
        `${g.itens.toLocaleString("pt-BR")} ${g.tipo === "servico" ? (g.itens === 1 ? "serviço" : "serviços") : (g.itens === 1 ? "produto" : "produtos")}`,
        g.mais_antiga ? `mais antiga de ${dataBr(g.mais_antiga)}` : "",
    ].filter(Boolean).join(" · ");
    const selos = ["W", "C", "A", "R"].map((sc) => seloContagem(sc, g.situacoes[sc])).join("")
        + seloUrgentes(g.urgentes)
        + (g.vencidas ? `<span class="badge badge-danger" title="Aguardando ou em compra com a data esperada vencida"><i class="fas fa-exclamation-circle mr-1"></i>${g.vencidas} vencida(s)</span>` : "");
    return `<div class="sg-grupo" data-chave="${escapar(g.chave)}" data-total="${g.solicitacoes}">
        <button type="button" class="sg-cabecalho" aria-expanded="false">
            <i class="fas fa-chevron-right sg-seta" aria-hidden="true"></i>
            <span class="sg-nome">
                <span class="grid-titulo">${escapar(g.nome)}${g.tipo === "servico" ? ' <span class="badge badge-info ml-1">Serviço</span>' : ""}</span>
                <span class="grid-subtitulo d-block">${sub}</span>
            </span>
            <span class="sg-selos">${selos}</span>
        </button>
        <div class="sg-itens d-none"></div>
    </div>`;
}

function desenharItens(lista) {
    return lista.map((o) => `<tr data-url="${escapar(urlDe(o))}">
        <td>${colunaNumero(o)}</td>
        <td class="grid-quebra">${colunaProduto(o)}</td>
        <td class="text-right">${colunaQuantidade(o)}</td>
        <td>${escapar(o.solicitante_nome || "")}</td>
        <td class="grid-quebra">${seloSituacao(o)}</td>
        <td>${colunaDataEsperada(o)}</td>
        <td class="text-right">${colunaAcoes(o)}</td>
    </tr>`).join("");
}

/** Totalizador acima dos grupos: quantos grupos estão na tela, as solicitações e a soma por situação. */
function desenharTotalizador(lista) {
    const soma = (f) => lista.reduce((t, g) => t + f(g), 0);
    const grupos = lista.length;
    const solicitacoes = soma((g) => g.solicitacoes);
    const situacoes = ["W", "C", "A", "R"].map((sc) => seloContagem(sc, soma((g) => g.situacoes[sc] || 0))).join("");
    const vencidas = soma((g) => g.vencidas || 0);
    return `<div class="sg-totalizador" aria-live="polite">
        <span class="sg-total"><strong>${grupos.toLocaleString("pt-BR")}</strong> ${grupos === 1 ? "grupo" : "grupos"}
            <span class="grid-subtitulo">· ${solicitacoes.toLocaleString("pt-BR")} ${solicitacoes === 1 ? "solicitação" : "solicitações"}</span></span>
        <span class="sg-selos">${situacoes}${seloUrgentes(soma((g) => g.urgentes || 0))}${vencidas ? `<span class="badge badge-danger"><i class="fas fa-exclamation-circle mr-1"></i>${vencidas} vencida(s)</span>` : ""}</span>
        <span class="sg-acoes">
            <button type="button" class="btn btn-link btn-sm sg-expandir-todos">Expandir todos</button>
            <button type="button" class="btn btn-link btn-sm sg-recolher-todos">Recolher todos</button>
        </span>
    </div>`;
}

/**
 * Cria a visão por grupo no container. getFiltros: os filtros atuais da tela; aoCarregar(totalSolicitacoes, totalGrupos).
 * Devolve { recarregar }.
 */
export function criarVisaoGrupos({ container, getFiltros, aoCarregar }) {
    const $c = $(container);
    let geracao = 0;

    async function carregarItens($g, offset = 0) {
        const $itens = $g.find(".sg-itens");
        if (!offset) $itens.html('<div class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i>Carregando...</div>');
        const r = await api_get("/solicitacoes_compra/", { ...paramsDe(getFiltros()), grupo: $g.data("chave"), limit: POR_VEZ, offset, ordem: JSON.stringify([{ campo: "produto", ordem: "asc" }]) }).catch(() => null);
        const lista = r && Array.isArray(r.data) ? r.data : null;
        if (!lista) {
            $itens.html('<div class="text-danger py-3 px-3">Não foi possível carregar as solicitações do grupo.</div>');
            return;
        }
        if (!offset) {
            $itens.html(`<div class="table-responsive"><table class="table grid-padrao sg-tabela mb-0">
                <thead><tr><th>Nº / data</th><th>Item</th><th class="text-right">Quantidade</th><th>Solicitante</th><th>Situação</th><th>Data esperada</th><th></th></tr></thead>
                <tbody></tbody></table></div><div class="sg-mais"></div>`);
        }
        $itens.find("tbody").append(desenharItens(lista));
        const mostradas = $itens.find("tbody tr").length;
        const total = Number(r.total) || mostradas;
        $itens.find(".sg-mais").html(mostradas < total
            ? `<button type="button" class="btn btn-link btn-sm sg-carregar-mais" data-offset="${mostradas}">Mostrar mais (${mostradas.toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")})</button>`
            : "");
    }

    async function recarregar() {
        const minha = ++geracao;
        const abertos = new Set($c.find(".sg-grupo.aberto").map((i, g) => String($(g).data("chave"))).get());
        $c.html('<div class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i>Carregando os grupos...</div>');
        const r = await api_get("/solicitacoes_compra/", { ...paramsDe(getFiltros()), agrupar: "grupo" }).catch(() => null);
        if (minha !== geracao) return;
        if (!r || !Array.isArray(r.data)) {
            $c.html('<div class="text-danger py-4 text-center">Não foi possível carregar os grupos agora.</div>');
            return;
        }
        if (aoCarregar) aoCarregar(Number(r.solicitacoes) || 0, r.data.length);
        if (!r.data.length) {
            $c.html('<div class="text-muted py-4 text-center">Nenhuma solicitação com os filtros aplicados.</div>');
            return;
        }
        $c.html(`${desenharTotalizador(r.data)}<div class="sg-lista">${r.data.map(desenharGrupo).join("")}</div>`);
        // Reabre os grupos que estavam abertos antes de recarregar
        $c.find(".sg-grupo").each((i, g) => { if (abertos.has(String($(g).data("chave")))) alternar($(g)); });
    }

    function alternar($g) {
        const abrir = !$g.hasClass("aberto");
        $g.toggleClass("aberto", abrir);
        $g.find(".sg-cabecalho").attr("aria-expanded", abrir ? "true" : "false");
        $g.find(".sg-itens").toggleClass("d-none", !abrir);
        if (abrir) carregarItens($g);
    }

    $c.on("click", ".sg-cabecalho", function () { alternar($(this).closest(".sg-grupo")); });
    $c.on("click", ".sg-expandir-todos", () => $c.find(".sg-grupo:not(.aberto)").each((i, g) => alternar($(g))));
    $c.on("click", ".sg-recolher-todos", () => $c.find(".sg-grupo.aberto").each((i, g) => alternar($(g))));
    $c.on("click", ".sg-carregar-mais", function () { carregarItens($(this).closest(".sg-grupo"), Number($(this).data("offset")) || 0); });
    // Clique na linha abre a solicitação (os botões e links da linha seguem o próprio destino)
    $c.on("click", ".sg-tabela tbody tr", function (e) {
        if ($(e.target).closest("a, button, .dropdown-menu").length) return;
        location.href = $(this).data("url");
    });

    return { recarregar };
}
