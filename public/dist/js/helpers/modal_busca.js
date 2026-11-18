import { api_get } from "./api/get.js";

/*
 * Modal de busca padrão do projeto: abre direto no campo de busca, mostra os resultados em cartões
 * com as informações que ajudam a escolher o registro e ocupa a tela inteira no celular.
 *
 * abrirBusca({
 *   titulo: "Selecionar banco",
 *   endpoint: "/banco/",
 *   params: { ativo: "S" },                  // objeto ou função que devolve os parâmetros extras
 *   placeholder: "Nome ou código",
 *   ordem: { campo: "nome", ordem: "asc" },  // ordenação sem texto digitado
 *   ordemBusca: { campo: "nome", ordem: "asc" }, // opcional: ordenação enquanto busca (padrão: a mesma de "ordem")
 *   item: (r) => ({ codigo, titulo, subtitulo, detalhes: [{ icone: "fa-map-marker-alt", texto }], selo: { texto, cor } }),
 *   aoSelecionar: (registro) => { ... },
 *   aoLimpar: () => { ... },                 // opcional: mostra "Remover seleção" quando o campo já tem valor
 *   temValor: () => !!$("#campo").val(),     // opcional, junto com aoLimpar
 *   filtros: [{                              // opcional: botões de filtro abaixo da busca (o valor vai nos parâmetros)
 *     nome: "ativo", rotulo: "Situação", padrao: "S",
 *     opcoes: [{ valor: "", texto: "Todos" }, { valor: "S", texto: "Ativos" }, { valor: "N", texto: "Inativos" }],
 *   }],
 *   abas: [{                                 // opcional: buscar em mais de uma lista no mesmo modal (botões acima dos
 *     rotulo: "Contas a receber",            // filtros); cada aba troca endpoint, params, placeholder, item,
 *     endpoint: "/titulos", params, placeholder, item, aoSelecionar, ordem, ordemBusca, // aoSelecionar e ordem da config
 *   }],
 *   abaInicial: 0,                           // opcional: índice da aba aberta primeiro
 *   multiplo: {                              // opcional (também por aba): marcar vários registros e confirmar juntos;
 *     resumo: (marcados) => "html",          // texto do rodapé (ex.: soma dos marcados)
 *     rotulo: "Usar os marcados",            // texto do botão
 *     aoConfirmar: (marcados) => true,       // devolve false (ou promessa de false) para manter o modal aberto
 *   },                                       // com um só marcado, o botão também vale (escolha única)
 * })
 */

const POR_PAGINA = 20;
let estado = null;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function criarModal() {
    if (document.getElementById("modal-busca-padrao")) return;

    document.body.insertAdjacentHTML(
        "beforeend",
        `<div class="modal fade modal-busca" id="modal-busca-padrao" tabindex="-1" role="dialog" aria-labelledby="modal_busca_titulo" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="modal_busca_titulo">Selecionar</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-busca-campo">
                        <div class="modal-busca-input">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="modal_busca_texto" class="form-control" autocomplete="off" autocorrect="off" spellcheck="false"
                                enterkeyhint="search" aria-label="Buscar" aria-controls="modal_busca_lista">
                            <button type="button" id="modal_busca_limpar_texto" class="btn btn-link" aria-label="Limpar busca" hidden><i class="fas fa-times-circle"></i></button>
                        </div>
                        <div id="modal_busca_filtros" class="modal-busca-filtros" hidden></div>
                        <small id="modal_busca_info" class="text-muted" aria-live="polite"></small>
                    </div>
                    <div class="modal-body p-0">
                        <ul id="modal_busca_lista" class="modal-busca-lista" role="listbox"></ul>
                        <div class="text-center p-3">
                            <button type="button" id="modal_busca_mais" class="btn btn-outline-secondary btn-sm" hidden>Carregar mais</button>
                        </div>
                    </div>
                    <div class="modal-footer justify-content-between" id="modal_busca_rodape" hidden>
                        <button type="button" id="modal_busca_remover" class="btn btn-outline-danger btn-sm"><i class="fas fa-times mr-1"></i> Remover seleção</button>
                        <div id="modal_busca_multiplo" class="d-flex flex-wrap align-items-center ml-auto" style="gap:.5rem" hidden>
                            <span id="modal_busca_resumo" class="small" aria-live="polite"></span>
                            <button type="button" id="modal_busca_confirmar" class="btn btn-primary btn-sm" disabled>Usar os marcados</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>`
    );

    const $modal = $("#modal-busca-padrao");
    const $input = $("#modal_busca_texto");
    let temporizador = null;

    $input.on("input", () => {
        $("#modal_busca_limpar_texto").prop("hidden", $input.val() === "");
        clearTimeout(temporizador);
        temporizador = setTimeout(() => carregar(true), 300);
    });

    $input.on("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); marcarAtivo(estado.indiceAtivo + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); marcarAtivo(estado.indiceAtivo - 1); }
        else if (e.key === "Enter") { e.preventDefault(); if (estado.indiceAtivo >= 0) selecionar(estado.indiceAtivo); }
    });

    $("#modal_busca_limpar_texto").on("click", () => $input.val("").trigger("input").trigger("focus"));
    $("#modal_busca_lista").on("click", ".modal-busca-item", function () { selecionar(parseInt($(this).data("indice"), 10)); });
    $("#modal_busca_mais").on("click", () => carregar(false));
    $("#modal_busca_filtros").on("click", "button[data-aba]", function () {
        usarAba(parseInt($(this).data("aba"), 10));
        $(this).siblings().removeClass("active").attr("aria-pressed", "false");
        $(this).addClass("active").attr("aria-pressed", "true");
        carregar(true);
        $input.trigger("focus");
    });
    $("#modal_busca_filtros").on("click", "button[data-filtro]", function () {
        const $botao = $(this);
        estado.filtros[$botao.data("filtro")] = String($botao.data("valor") ?? "");
        $botao.siblings().removeClass("active").attr("aria-pressed", "false");
        $botao.addClass("active").attr("aria-pressed", "true");
        carregar(true);
        $input.trigger("focus");
    });
    $("#modal_busca_confirmar").on("click", confirmarMarcados);
    $("#modal_busca_remover").on("click", () => {
        const config = estado.config;
        $modal.modal("hide");
        if (config.aoLimpar) config.aoLimpar();
    });
    $modal.on("shown.bs.modal", () => $input.trigger("focus"));
}

function renderizar(registro, indice) {
    const item = estado.config.item(registro) || {};
    const detalhes = (item.detalhes || [])
        .filter((d) => d && d.texto !== undefined && d.texto !== null && String(d.texto).trim() !== "")
        .map((d) => `<span>${d.icone ? `<i class="fas ${d.icone}" aria-hidden="true"></i>` : ""}${escapar(d.texto)}</span>`)
        .join("");
    const selo = item.selo ? `<span class="badge badge-${item.selo.cor || "secondary"}">${escapar(item.selo.texto)}</span>` : "";
    const marcado = estado.config.multiplo && estado.marcados.has(chaveDe(registro));
    const caixa = estado.config.multiplo
        ? `<span class="modal-busca-marca mr-2" aria-hidden="true"><i class="${marcado ? "fas fa-check-square text-primary" : "far fa-square text-muted"}" style="font-size:1.25rem"></i></span>` : "";

    return `
        <li class="modal-busca-item${marcado ? " marcado" : ""}" role="option" id="modal_busca_opcao_${indice}" data-indice="${indice}" aria-selected="false"${estado.config.multiplo ? ` aria-checked="${marcado}"` : ""}>
            ${caixa}<div class="modal-busca-dados">
                <div class="modal-busca-titulo">${escapar(item.titulo)}</div>
                ${item.subtitulo ? `<div class="modal-busca-subtitulo">${escapar(item.subtitulo)}</div>` : ""}
                ${detalhes ? `<div class="modal-busca-detalhes">${detalhes}</div>` : ""}
            </div>
            <div class="modal-busca-lateral">
                ${item.codigo !== undefined && item.codigo !== null && item.codigo !== "" ? `<span class="modal-busca-codigo">Cód. ${escapar(item.codigo)}</span>` : ""}
                ${selo}
            </div>
        </li>`;
}

function marcarAtivo(indice) {
    const $itens = $("#modal_busca_lista").children(".modal-busca-item");
    if ($itens.length === 0) return;
    estado.indiceAtivo = Math.max(0, Math.min(indice, $itens.length - 1));
    $itens.removeClass("ativo").attr("aria-selected", "false");
    const $atual = $itens.eq(estado.indiceAtivo).addClass("ativo").attr("aria-selected", "true");
    $("#modal_busca_texto").attr("aria-activedescendant", $atual.attr("id"));
    $atual[0].scrollIntoView({ block: "nearest" });
}

async function carregar(reiniciar) {
    const { config } = estado;
    const termo = $("#modal_busca_texto").val().trim();
    const requisicao = ++estado.ultimaRequisicao;
    const $lista = $("#modal_busca_lista");
    const $mais = $("#modal_busca_mais");

    if (reiniciar) {
        estado.registros = [];
        estado.indiceAtivo = -1;
        $lista.html('<li class="modal-busca-status"><span class="spinner-border spinner-border-sm text-primary mr-2" role="status"></span>Buscando...</li>');
        $mais.prop("hidden", true);
    } else {
        $mais.prop("disabled", true).text("Carregando...");
    }

    const extras = typeof config.params === "function" ? config.params() : config.params || {};
    let resposta = null;
    try {
        resposta = await api_get(config.endpoint, {
            offset: estado.registros.length,
            limit: POR_PAGINA,
            texto: termo,
            ...((termo && config.ordemBusca) || config.ordem ? { ordem: JSON.stringify([(termo && config.ordemBusca) || config.ordem]) } : {}),
            ...extras,
            ...Object.fromEntries(Object.entries(estado.filtros).filter(([, v]) => v !== "")),
        });
    } catch (e) {
        resposta = null;
    }

    if (requisicao !== estado.ultimaRequisicao) return;
    $mais.prop("disabled", false).text("Carregar mais");

    const lista = Array.isArray(resposta) ? resposta : resposta && Array.isArray(resposta.data) ? resposta.data : null;
    if (!lista) {
        $lista.html('<li class="modal-busca-status text-danger">Não foi possível buscar agora. Verifique a conexão e tente de novo.</li>');
        $("#modal_busca_info").text("");
        return;
    }

    const inicio = estado.registros.length;
    estado.registros = estado.registros.concat(lista);
    estado.total = resposta && resposta.total !== undefined ? parseInt(resposta.total, 10) || 0 : estado.registros.length;

    if (estado.registros.length === 0) {
        $lista.html(
            `<li class="modal-busca-status">Nenhum resultado${termo ? ` para "<strong>${escapar(termo)}</strong>"` : ""}.` +
            `${config.placeholder ? `<br><small>Busque por ${escapar(config.placeholder.toLowerCase())}.</small>` : ""}</li>`
        );
    } else if (reiniciar) {
        $lista.html(estado.registros.map(renderizar).join(""));
    } else {
        $lista.append(lista.map((r, i) => renderizar(r, inicio + i)).join(""));
    }

    const qtd = estado.total.toLocaleString("pt-BR");
    $("#modal_busca_info").text(
        termo
            ? `${qtd} ${estado.total === 1 ? "resultado" : "resultados"} para "${termo}"`
            : `${qtd} ${estado.total === 1 ? "registro" : "registros"}${config.ordemBusca ? " · mais recentes primeiro" : ""}`
    );
    $mais.prop("hidden", estado.registros.length >= estado.total || lista.length < POR_PAGINA);
    if (reiniciar && estado.registros.length > 0) marcarAtivo(0);
}

/** Aba escolhida (config.abas): a configuração passa a ser a base com o que a aba troca. */
function usarAba(indice) {
    const abas = estado.base.abas || [];
    estado.aba = Math.max(0, Math.min(indice || 0, abas.length - 1));
    estado.config = { ...estado.base, ...(abas[estado.aba] || {}) };
    estado.marcados = new Map();
    $("#modal_busca_texto").attr("placeholder", estado.config.placeholder || "Buscar");
    atualizarMultiplo();
}

/** Botões das abas (config.abas), com a aba atual marcada. */
function htmlAbas(abas) {
    if (!abas || abas.length < 2) return "";
    return `
        <div class="modal-busca-filtro">
            <span class="modal-busca-filtro-rotulo">Buscar em</span>
            <div class="btn-group btn-group-sm" role="group" aria-label="Buscar em">
                ${abas.map((a, i) => `<button type="button" class="btn btn-outline-secondary${i === estado.aba ? " active" : ""}" aria-pressed="${i === estado.aba}" data-aba="${i}">${escapar(a.rotulo)}</button>`).join("")}
            </div>
        </div>`;
}

/** Grupos de botões dos filtros (config.filtros), já com a opção padrão marcada. */
function renderizarFiltros(filtros) {
    filtros.forEach((f) => { estado.filtros[f.nome] = String(f.padrao ?? ""); });
    const abas = htmlAbas(estado.base.abas);
    $("#modal_busca_filtros").prop("hidden", filtros.length === 0 && !abas).html(abas + filtros.map((f) => `
        <div class="modal-busca-filtro">
            ${f.rotulo ? `<span class="modal-busca-filtro-rotulo">${escapar(f.rotulo)}</span>` : ""}
            <div class="btn-group btn-group-sm" role="group" aria-label="${escapar(f.rotulo || f.nome)}">
                ${f.opcoes.map((o) => {
                    const ativo = String(o.valor ?? "") === estado.filtros[f.nome];
                    return `<button type="button" class="btn btn-outline-secondary${ativo ? " active" : ""}" aria-pressed="${ativo}" data-filtro="${escapar(f.nome)}" data-valor="${escapar(o.valor ?? "")}">${escapar(o.texto)}</button>`;
                }).join("")}
            </div>
        </div>`).join(""));
}

/** Chave do registro para a seleção múltipla (o código que o cartão mostra). */
function chaveDe(registro) {
    const item = estado.config.item(registro) || {};
    return String(item.codigo ?? JSON.stringify(registro));
}

/** Rodapé da seleção múltipla: resumo dos marcados e o botão de confirmar. */
function atualizarMultiplo() {
    const m = estado.config.multiplo;
    $("#modal_busca_multiplo").prop("hidden", !m);
    const remover = !!(estado.base.aoLimpar && estado.base.temValor && estado.base.temValor());
    $("#modal_busca_remover").prop("hidden", !remover);
    $("#modal_busca_rodape").prop("hidden", !m && !remover);
    if (!m) return;
    const marcados = [...estado.marcados.values()];
    $("#modal_busca_resumo").html(m.resumo ? m.resumo(marcados) : `${marcados.length} marcado(s)`);
    $("#modal_busca_confirmar").text(m.rotulo || "Usar os marcados").prop("disabled", !marcados.length);
}

async function confirmarMarcados() {
    const m = estado.config.multiplo;
    const marcados = [...estado.marcados.values()];
    if (!m || !marcados.length) return;
    const $botao = $("#modal_busca_confirmar").prop("disabled", true);
    let fechar = true;
    // A ação pode abrir outra janela com campos (ex.: SweetAlert com a revisão da diferença) por cima deste modal: o
    // Bootstrap devolve o foco ao modal a cada clique (enforceFocus) e os campos não aceitam digitação. Solta o foco
    // enquanto a ação roda e prende de novo se o modal continuar aberto.
    $(document).off("focusin.bs.modal");
    try { fechar = (await m.aoConfirmar(marcados)) !== false; } finally {
        $botao.prop("disabled", false);
        const modal = $("#modal-busca-padrao").data("bs.modal");
        if (!fechar && modal && modal._isShown && typeof modal._enforceFocus === "function") modal._enforceFocus();
    }
    if (fechar) $("#modal-busca-padrao").modal("hide");
}

function selecionar(indice) {
    const registro = estado.registros[indice];
    if (!registro) return;
    if (estado.config.multiplo) {
        const chave = chaveDe(registro);
        if (estado.marcados.has(chave)) estado.marcados.delete(chave); else estado.marcados.set(chave, registro);
        $(`#modal_busca_opcao_${indice}`).replaceWith(renderizar(registro, indice));
        marcarAtivo(indice);
        atualizarMultiplo();
        return;
    }
    $("#modal-busca-padrao").modal("hide");
    estado.config.aoSelecionar(registro);
}

export function abrirBusca(config) {
    criarModal();
    estado = { base: config, config, aba: 0, registros: [], total: 0, indiceAtivo: -1, ultimaRequisicao: 0, filtros: {}, marcados: new Map() };
    $("#modal_busca_texto").val("");
    usarAba(config.abas ? config.abaInicial || 0 : 0);
    renderizarFiltros(config.filtros || []);

    $("#modal_busca_titulo").text(config.titulo || "Selecionar");
    $("#modal_busca_limpar_texto").prop("hidden", true);
    atualizarMultiplo();

    $("#modal-busca-padrao").modal("show");
    carregar(true);
}

export { escapar };
