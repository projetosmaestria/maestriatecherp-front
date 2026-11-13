import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { desenharPedido, desenharIndicadores, escapar } from "./utils/listagem.js";
import { editarSurvey, editarDataProgramada, mostrarHistorico } from "./utils/datas.js";

/*
 * PPCP > Previsão de carregamento: filtros rápidos (busca, data programada, pedido, cliente, dealer, situação do item,
 * pedidos em aberto ou todos, empresa), filtro avançado, colunas da tabela de itens, indicadores, pedidos agrupados
 * (expandir/recolher), seleção de pedidos para o checklist e a exportação. API: GET /previsao_carregamento.
 * Survey e data programada editáveis na grid, com o histórico simplificado (utils/datas.js).
 */

const CHAVE_FILTROS = "previsao_carregamento_filtros";
const CHAVE_AVANCADO = "previsao_carregamento_filtro_avancado";
const CHAVE_SELECAO = "previsao_carregamento_selecao";
const FILTROS = { data_de: "", data_ate: "", pedido: "", cliente: "", dealer: "", situacao: "", pedidos: "abertos", filial: "", ordem: "pedido|desc" };
const POR_PAGINA = 20;
const MAX_CHECKLIST = 10;

let filtroAvancado = null;
let colunasGrid = null;
let pagina = 0;
let ultimo = { total: 0, indicadores: {}, data: [] };
const abertos = new Set();
let todosAbertos = false;
let selecionados = new Set();
let requisicao = 0;

const lerSessao = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const gravarSessao = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((c) => (f[c] = ($("#filtro_" + c).val() ?? "").toString().trim()));
    return f;
}

/** Parâmetros da API: filtros + ordem + filtro avançado. */
function parametros() {
    const f = lerFiltrosRapidos();
    const [ordem, direcao] = (f.ordem || "pedido|desc").split("|");
    const p = { ...f, ordem, direcao };
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    Object.keys(p).forEach((k) => p[k] === "" && delete p[k]);
    return p;
}

function guardar() {
    gravarSessao(CHAVE_FILTROS, { ...lerFiltrosRapidos(), pagina });
    gravarSessao(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    gravarSessao(CHAVE_SELECAO, [...selecionados]);
}

async function consultar(params) {
    const resposta = await fetch(api_url + "/previsao_carregamento?" + new URLSearchParams(params), { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function descreverFiltros() {
    const f = lerFiltrosRapidos();
    const br = (d) => (d ? d.split("-").reverse().join("/") : "…");
    const partes = [f.pedidos === "todos" ? "todos os pedidos com OP" : "pedidos em aberto com OP"];
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.data_de || f.data_ate) partes.push(`programados de ${br(f.data_de)} a ${br(f.data_ate)}`);
    if (f.pedido) partes.push(`pedido "${f.pedido}"`);
    if (f.cliente) partes.push(`cliente "${f.cliente}"`);
    if (f.dealer) partes.push($("#filtro_dealer option:selected").text());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const n = Number(ultimo.total || 0);
    const itens = Number((ultimo.indicadores || {}).itens || 0);
    $("#resumo_filtros").text(`${n.toLocaleString("pt-BR")} ${n === 1 ? "pedido" : "pedidos"} · ${itens.toLocaleString("pt-BR")} ${itens === 1 ? "item" : "itens"} · ${partes.join(" · ")}`);
}

function atualizarSelecao() {
    const qtd = selecionados.size;
    $("#btnChecklistSelecionados").html(`<i class="fas fa-clipboard-check mr-1"></i> Checklist${qtd ? ` (${qtd})` : ""}`);
    $("#exportar_cabecalho").text(qtd ? (qtd === 1 ? "Itens do pedido marcado" : `Itens dos ${qtd} pedidos marcados`) : "Itens com os filtros aplicados");
    const daPagina = ultimo.data.map((p) => p.pedido);
    const marcadosNaPagina = daPagina.filter((p) => selecionados.has(p)).length;
    $("#marcar_pagina").prop("checked", daPagina.length > 0 && marcadosNaPagina === daPagina.length).prop("indeterminate", marcadosNaPagina > 0 && marcadosNaPagina < daPagina.length);
}

function desenharPaginacao() {
    const total = Number(ultimo.total || 0);
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    if (total <= POR_PAGINA) { $("#paginacao").html(""); return; }
    const de = pagina * POR_PAGINA + 1;
    const ate = Math.min(total, (pagina + 1) * POR_PAGINA);
    $("#paginacao").html(`
        <span class="text-muted small">Pedidos ${de} a ${ate} de ${total.toLocaleString("pt-BR")}</span>
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-outline-secondary" data-pagina="${pagina - 1}"${pagina === 0 ? " disabled" : ""}><i class="fas fa-chevron-left mr-1"></i> Anterior</button>
            <span class="btn btn-sm btn-light border disabled">${pagina + 1} / ${paginas}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary" data-pagina="${pagina + 1}"${pagina >= paginas - 1 ? " disabled" : ""}>Próxima <i class="fas fa-chevron-right ml-1"></i></button>
        </div>`);
}

function desenhar() {
    const colunas = colunasEscolhidas(colunasGrid);
    $("#indicadores").html(desenharIndicadores(ultimo.indicadores || {}, $("#filtro_situacao").val()));
    if (!ultimo.data.length) {
        $("#lista_pedidos").html('<div class="text-center text-muted py-5"><i class="fas fa-truck-loading fa-2x mb-2 d-block"></i>Nenhum pedido com ordem de produção para os filtros informados.</div>');
    } else {
        $("#lista_pedidos").html(ultimo.data.map((p) => desenharPedido(p, { colunas, aberto: todosAbertos || abertos.has(p.pedido), marcado: selecionados.has(p.pedido) })).join(""));
    }
    desenharPaginacao();
    descreverFiltros();
    atualizarSelecao();
}

async function carregar({ manterPagina = false } = {}) {
    if (!manterPagina) pagina = 0;
    guardar();
    const minha = ++requisicao;
    $("#lista_pedidos").css("opacity", 0.55);
    const r = await consultar({ ...parametros(), limit: POR_PAGINA, offset: pagina * POR_PAGINA });
    if (minha !== requisicao) return;
    $("#lista_pedidos").css("opacity", 1);
    if (!r.ok) {
        if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Filtro avançado inválido", html: escapar(r.mensagem) });
        } else if (r.status === 403) {
            Swal.fire({ icon: "warning", title: "Acesso Negado", html: r.mensagem });
        } else {
            $("#lista_pedidos").html('<div class="alert alert-danger mb-0">Não foi possível carregar a previsão de carregamento. Tente novamente.</div>');
        }
        return;
    }
    ultimo = r.dados;
    // A página guardada pode não existir mais (filtros mudaram em outra aba): volta para a primeira
    if (!ultimo.data.length && pagina > 0) return carregar();
    desenhar();
}

async function carregarListas(salvos) {
    const r = await fetch(api_url + "/previsao_carregamento/filtros", { headers }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const opcao = (o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`;
    if (r && Array.isArray(r.dealers)) $("#filtro_dealer").append(r.dealers.map(opcao).join(""));
    if (r && Array.isArray(r.empresas) && r.empresas.length > 1) {
        $("#filtro_filial").append(r.empresas.map(opcao).join("")).closest(".form-group").removeClass("d-none");
    }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(FILTROS).forEach(([c, padrao]) => {
        $("#filtro_" + c).val(salvos[c] ?? padrao);
        if ($("#filtro_" + c).val() === null) $("#filtro_" + c).val(padrao);
    });
    pagina = Math.max(0, Number(salvos.pagina) || 0);
}

/** Abre o checklist (PDF) dos pedidos em outra aba. */
function abrirChecklist(pedidos) {
    const aviso = avisoPermissao("checklist");
    if (aviso) return; // o clique no botão com data-sem-permissao já mostra o "Acesso Negado"
    if (!pedidos.length) {
        Swal.fire({ icon: "info", title: "Marque os pedidos", text: "Marque a caixa dos pedidos que vão no checklist (até 10) ou use o botão Checklist de um pedido." });
        return;
    }
    if (pedidos.length > MAX_CHECKLIST) {
        Swal.fire({ icon: "warning", title: "Muitos pedidos marcados", text: `O checklist é gerado para até ${MAX_CHECKLIST} pedidos por vez. Você marcou ${pedidos.length}: desmarque alguns.` });
        return;
    }
    window.open(`${window.base_url || ""}/ppcp/loading_forecast/checklist?pedidos=${pedidos.join(",")}`, "_blank");
}

$(async function () {
    filtroAvancado = criarFiltroAvancado({
        tela: "previsao_carregamento",
        catalogo: "/previsao_carregamento/filtros",
        nomeSingular: "pedido",
        nomePlural: "pedidos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => consultar({ ...parametros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r.ok && r.dados ? Number(r.dados.total) : null)),
        aoAplicar: () => carregar(),
    });

    selecionados = new Set((lerSessao(CHAVE_SELECAO) || []).map(Number).filter(Boolean));
    let estadoColunas;
    [, , estadoColunas] = await Promise.all([
        carregarListas(lerSessao(CHAVE_FILTROS)),
        filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)),
        carregarColunasGrid("previsao_carregamento"),
    ]);
    colunasGrid = estadoColunas;
    await carregar({ manterPagina: true });

    // Filtros: texto com espera; listas e datas na hora
    let temporizador = null;
    $("#filtro_texto, #filtro_pedido, #filtro_cliente").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => carregar(), 350);
    });
    $("#filtro_texto, #filtro_pedido, #filtro_cliente").on("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); clearTimeout(temporizador); carregar(); }
    });
    ["data_de", "data_ate", "dealer", "situacao", "pedidos", "filial", "ordem"].forEach((c) => $("#filtro_" + c).on("change", () => carregar()));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([c, padrao]) => $("#filtro_" + c).val(padrao));
        selecionados.clear();
        carregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "previsao_carregamento", estado: colunasGrid, aoAplicar: desenhar }));

    // Indicador: clique filtra pela situação (de novo, tira o filtro)
    $("#indicadores").on("click", "button[data-situacao]", function () {
        const s = $(this).data("situacao");
        $("#filtro_situacao").val($("#filtro_situacao").val() === s ? "" : s);
        carregar();
    });

    // Abrir/fechar o pedido: clique no cabeçalho ou Enter/Espaço (a caixa e o botão do checklist não abrem)
    const alternar = ($pedido) => {
        const codigo = Number($pedido.data("pedido"));
        const abrir = !$pedido.hasClass("aberto");
        $pedido.toggleClass("aberto", abrir).find(".pc-cab").attr("aria-expanded", abrir ? "true" : "false");
        if (abrir) abertos.add(codigo); else { abertos.delete(codigo); todosAbertos = false; }
    };
    $("#lista_pedidos").on("click", ".pc-cab", function (e) {
        if ($(e.target).closest(".custom-control, .pc-checklist, .pc-editar-survey, .pc-historico").length) return;
        alternar($(this).closest(".pc-pedido"));
    });
    $("#lista_pedidos").on("keydown", ".pc-cab", function (e) {
        if (e.target !== this || !["Enter", " "].includes(e.key)) return;
        e.preventDefault();
        alternar($(this).closest(".pc-pedido"));
    });
    // Edição direta: survey (cabeçalho) e data programada (item); depois de gravar, recarrega a página atual da lista
    // (situação, atraso e indicadores dependem das datas), mantendo os pedidos abertos e a posição
    const pedidoDe = (el) => ultimo.data.find((p) => p.pedido === Number($(el).closest(".pc-pedido").data("pedido")));
    const itemDe = (el, pedido) => pedido && pedido.itens[Number($(el).closest("tr").data("item"))];
    const recarregar = async (gravou) => { if (gravou) await carregar({ manterPagina: true }); };
    $("#lista_pedidos").on("click", ".pc-editar-survey", async function (e) {
        e.stopPropagation();
        const pedido = pedidoDe(this);
        if (pedido) recarregar(await editarSurvey(pedido));
    });
    $("#lista_pedidos").on("click", ".pc-editar-programada", async function () {
        const pedido = pedidoDe(this);
        const item = itemDe(this, pedido);
        if (item) recarregar(await editarDataProgramada(pedido, item));
    });
    $("#lista_pedidos").on("click", ".pc-historico", function (e) {
        e.stopPropagation();
        const pedido = pedidoDe(this);
        if (!pedido) return;
        if ($(this).data("campo") === "survey") {
            mostrarHistorico({ campo: "survey", pedido: pedido.pedido, titulo: `Histórico do survey · pedido ${pedido.pedido_numero}` });
            return;
        }
        const item = itemDe(this, pedido);
        if (item) mostrarHistorico({ campo: "programada", pedido: pedido.pedido, produto: item.produto, titulo: `Histórico da data programada · item ${item.sequencia}` });
    });

    $("#btnExpandirTodos").on("click", () => { todosAbertos = true; desenhar(); });
    $("#btnRecolherTodos").on("click", () => { todosAbertos = false; abertos.clear(); desenhar(); });

    // Seleção de pedidos (vale entre as páginas)
    $("#lista_pedidos").on("change", ".pc-marcar", function () {
        const codigo = Number(this.value);
        if (this.checked) selecionados.add(codigo); else selecionados.delete(codigo);
        guardar();
        atualizarSelecao();
    });
    $("#marcar_pagina").on("change", function () {
        ultimo.data.forEach((p) => (this.checked ? selecionados.add(p.pedido) : selecionados.delete(p.pedido)));
        $("#lista_pedidos .pc-marcar").prop("checked", this.checked);
        guardar();
        atualizarSelecao();
    });

    $("#paginacao").on("click", "button[data-pagina]", function () {
        pagina = Math.max(0, Number($(this).data("pagina")) || 0);
        carregar({ manterPagina: true });
        document.getElementById("lista_pedidos").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Checklist: de um pedido (botão do cabeçalho) ou dos marcados
    $("#lista_pedidos").on("click", ".pc-checklist", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirChecklist([Number($(this).data("pedido"))]);
    });
    $("#btnChecklistSelecionados").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirChecklist([...selecionados]);
    });

    // Exportação: todos os itens dos filtros e da ordem atuais (ou só dos pedidos marcados), gerada no servidor
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const p = parametros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (p.dealer && p.dealer !== "sem") extras.dealer_nome = $("#filtro_dealer option:selected").text();
        if (p.filial) extras.filial_nome = $("#filtro_filial option:selected").text();
        if (p.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (selecionados.size) extras.ids = [...selecionados].join(",");
        const total = selecionados.size ? null : Number((ultimo.indicadores || {}).itens || 0);
        const params = new URLSearchParams({ ...p, ...extras });
        abrirExportacao({
            url: `${window.base_url || ""}/ppcp/loading_forecast/exportar/${formato}?${params}`,
            formato,
            total: total === null ? selecionados.size : total,
            titulo: "Previsão de carregamento",
        });
    });

    // Planilha de carregamento (formato do "Baixar Excel" do Controle de Obras): dias a partir da data "Programada de"
    // (sem ela, de hoje), com os filtros atuais ou só os pedidos marcados
    const desdePlanilha = () => {
        const d = $("#filtro_data_de").val();
        $("#planilha_desde").text(d ? d.split("-").reverse().join("/") : "hoje");
    };
    $(".tn-exportar").on("show.bs.dropdown", desdePlanilha);
    desdePlanilha();
    $("#btnPlanilhaCarregamento").on("click", function (e) {
        e.preventDefault();
        const p = parametros();
        delete p.ordem;
        delete p.direcao;
        if (selecionados.size) p.ids = [...selecionados].join(",");
        abrirExportacao({
            url: `${window.base_url || ""}/ppcp/loading_forecast/exportar/carregamento/xlsx?${new URLSearchParams(p)}`,
            formato: "xlsx",
            total: selecionados.size ? selecionados.size : Number((ultimo.indicadores || {}).itens || 0),
            titulo: "Planilha de carregamento",
        });
    });

    $("#filtro_texto").trigger("focus");
});
