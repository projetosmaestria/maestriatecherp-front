import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { rodapePrevia } from "../../helpers/acoes_registro.js";
import { linkPermitido } from "../../helpers/permissao.js";
import { executarAcao, alterarStatus } from "../sales/utils/acoes_vendas.js";
import { menuVenda, ligarAcoesVenda, definirRegrasMenu } from "../sales/utils/mais_acoes_vendas.js";
import { carregarResumo, desenharResumo, definirTela } from "../sales/utils/detalhe_vendas.js";
import "../sales/utils/separacao.js";
import { criarQuadro } from "./utils/quadro.js";
import { montarLista } from "./utils/lista.js";
import { carregarEntregas, blocoEntregas, janelaEntregas, seloEtapa, escapar, ETAPAS } from "./utils/entregas.js";

/*
 * Vendas > Controle de pedidos: quadro (Pedido, Faturado, Em trânsito, Entregue) e lista dos pedidos de venda, com a
 * etapa da entrega calculada pela API (GET /controle_pedidos). Filtros, filtro avançado e colunas como as listagens do
 * padrão; prévia e "Mais ações" são os de Vendas > Pedidos (general/sales/utils), com o bloco e a janela de notas e
 * rastreamento desta tela (utils/entregas.js).
 */

const CHAVE_FILTROS = "controle_pedidos_filtros";
const CHAVE_AVANCADO = "controle_pedidos_filtro_avancado";
const TELA_GRID = "vendas_controle_pedidos";
const ATUALIZACAO = 3 * 60 * 1000;
const base = () => window.base_url || "";
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

// Padrão: pedidos aprovados nos últimos 30 dias, em andamento
function hojeMenos(dias) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const padrao = () => ({ visao: "quadro", situacao: String($(".tela").data("padrao")), data_tipo: "pedido", data_inicio: hojeMenos(30), data_fim: "" });

let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        visao: $("#filtro_visao").val() || "quadro",
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        etapa: $("#filtro_etapa").val() || "",
        status: $("#filtro_status").val() || "",
        origem: $("#filtro_origem").length ? $("#filtro_origem").val() : "",
        filial: $("#filtro_filial").val() || "",
        projeto: $("#filtro_projeto").val() || "",
        projeto_nome: $("#filtro_projeto").val() ? $("#filtro_projeto option:selected").text() : "",
        ecommerce: $("#filtro_ecommerce").val() || "",
        data_tipo: $("#filtro_data_tipo").val(),
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

/** Parâmetros da API (só os preenchidos). A etapa só vale na lista: no quadro cada coluna é uma etapa. */
function parametrosApi(f = lerFiltros()) {
    const p = { situacao: f.situacao };
    ["texto", "status", "origem", "filial", "projeto", "ecommerce", "data_inicio", "data_fim", "avancado"].forEach((k) => { if (f[k]) p[k] = f[k]; });
    if (f.visao === "lista" && f.etapa) p.etapa = f.etapa;
    if (f.data_inicio || f.data_fim) p.data_tipo = f.data_tipo;
    return p;
}

function aplicarFiltros(f) {
    const d = { ...padrao(), ...f };
    $("#filtro_visao").val(d.visao === "lista" ? "lista" : "quadro");
    $("#filtro_texto").val(d.texto || "");
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${d.situacao}"]`).length ? d.situacao : padrao().situacao);
    $("#filtro_etapa").val(d.etapa || "");
    $("#filtro_status").val(d.status || "");
    $("#filtro_origem").val(d.origem || "");
    $("#filtro_filial").val(d.filial || "");
    const $p = $("#filtro_projeto");
    if (d.projeto && !$p.find(`option[value="${d.projeto}"]`).length) $p.append(new Option(d.projeto_nome || `Projeto ${d.projeto}`, d.projeto));
    $p.val(d.projeto || "").trigger("change.select2");
    $("#filtro_ecommerce").val(d.ecommerce || "");
    $("#filtro_data_tipo").val(d.data_tipo || "pedido");
    $("#filtro_data_inicio").val(d.data_inicio || "");
    $("#filtro_data_fim").val(d.data_fim || "");
}

function descreverFiltros(total, valor) {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.visao === "lista" && f.etapa) partes.push(`etapa ${ETAPAS[f.etapa].nome.toLowerCase()}`);
    if (f.status) partes.push(`status ${$("#filtro_status option:selected").text()}`);
    if (f.origem) partes.push(f.origem === "os" ? "origem OS" : "origem orçamento");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.projeto) partes.push(`projeto ${f.projeto_nome}`);
    if (f.ecommerce) partes.push("só e-commerce");
    if (f.data_inicio || f.data_fim) {
        const rotulo = $("#filtro_data_tipo option:selected").text().toLowerCase();
        partes.push(`${rotulo} ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${Number(total || 0).toLocaleString("pt-BR")} ${total === 1 ? "pedido" : "pedidos"}${total ? ` · ${moeda(valor)}` : ""} · ${partes.join(" · ")}`);
}

async function carregarOpcoes() {
    const [empresas, status] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null),
    ]);
    const listaEmpresas = empresas && Array.isArray(empresas.data) ? empresas.data : [];
    $("#filtro_filial").append(listaEmpresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    if (listaEmpresas.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
    const daFase = (status && Array.isArray(status.data) ? status.data : []).filter((s) => s.exibir_em_pedidos !== "N");
    $("#filtro_status").append(daFase.map((s) => $("<option>").val(s.codigo).text(s.situacao === "False" ? `${s.descricao} (inativo)` : s.descricao)));

    // Projeto: busca na API ao digitar (são muitos)
    $("#filtro_projeto").select2({
        theme: "bootstrap4",
        language: "pt-BR",
        width: "100%",
        allowClear: true,
        placeholder: "Todos",
        minimumInputLength: 0,
        ajax: {
            delay: 300,
            transport: (params, sucesso, falha) => api_get("/projeto/", { texto: (params.data && params.data.term) || "", limit: 30, offset: 0 })
                .then(sucesso).catch(falha),
            processResults: (r) => ({ results: (r && Array.isArray(r.data) ? r.data : []).map((p) => ({ id: p.id_projeto, text: p.descricao })) }),
        },
    });
    return daFase.filter((s) => s.situacao !== "False");
}

function lerSessao(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

/** "Mais ações" do pedido (o mesmo de Vendas > Pedidos) com o grupo de entrega desta tela. */
function menuControle(r) {
    return `${menuVenda(r, "pedidos")}<div class="dropdown-divider"></div><h6 class="dropdown-header">Entrega</h6>
        <a class="dropdown-item" href="#" data-acao-controle="entregas" data-codigo="${escapar(r.codigo)}"><i class="fas fa-truck fa-fw mr-2"></i>Notas e rastreamento</a>`;
}

$(async function () {
    const registros = new Map();
    let quadro = null;
    let lista = null;
    let colunasGrid = null;
    let temporizador = null;
    let atualizacao = null;
    let totalQuadro = 0;
    definirTela("pedidos");
    let regras = { motivo_exclusao_reprovacao: false, motivo_minimo: 1, duplicar_desabilitado: false };
    const regrasLidas = api_requisicao("GET", "/pedidos_venda/parametros").then((r) => { if (r.ok && r.dados) { regras = r.dados; definirRegrasMenu(regras); } });

    const visao = () => ($("#filtro_visao").val() === "lista" ? "lista" : "quadro");
    const guardar = () => {
        try {
            sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
            sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
        } catch (e) { /* armazenamento indisponível */ }
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA_GRID,
        catalogo: "/pedidos_venda/filtros/controle",
        nomeSingular: "pedido",
        nomePlural: "pedidos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/controle_pedidos/", { ...parametrosApi(lerFiltrosRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });

    const [listaStatus, , colunas] = await Promise.all([
        carregarOpcoes(),
        filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)),
        carregarColunasGrid(TELA_GRID),
        regrasLidas, // o menu de cada linha depende dos parâmetros
    ]);
    colunasGrid = colunas;
    aplicarFiltros(lerSessao(CHAVE_FILTROS) || {});

    // Prévia: a do pedido de Vendas com o bloco de notas e rastreamento; o rodapé leva o "Mais ações" desta tela
    const painel = criarPainelDetalhe({
        chave: "controle_pedidos",
        carregar: async (codigo) => {
            const [resumo, entregas] = await Promise.all([carregarResumo(codigo), carregarEntregas(codigo).catch(() => null)]);
            return { ...resumo, entregas };
        },
        desenhar: (d) => {
            const p = desenharResumo(d);
            const etapa = d.entregas ? ` ${seloEtapa(d.entregas.etapa)}` : "";
            const bloco = `<section class="pd-secao"><h3>Notas e rastreamento</h3>${blocoEntregas(d.entregas)}</section>`;
            const editavel = ["AI", "AP"].includes(d.situacao);
            return {
                titulo: p.titulo,
                subtitulo: `${p.subtitulo}${etapa}`,
                corpo: bloco + p.corpo,
                rodape: rodapePrevia({
                    abrir: `${base()}/sales/details_view/${encodeURIComponent(d.codigo)}`,
                    rotuloAbrir: "Abrir",
                    editar: editavel ? linkPermitido(`${base()}/sales/details/${encodeURIComponent(d.codigo)}`, "alterar") : "",
                    menu: menuControle(d),
                }),
            };
        },
        aoFechar: () => $(".cp-cartao.ativo").removeClass("ativo"),
    });
    const abrirPedido = (codigo) => { location.href = `${base()}/sales/details_view/${encodeURIComponent(codigo)}`; };

    // Quadro
    quadro = criarQuadro({
        container: "#quadro",
        parametros: () => parametrosApi(),
        menu: menuControle,
        registros,
        aoCarregar: (totais) => {
            totalQuadro = totais ? Number(totais.total) || 0 : 0;
            if (visao() === "quadro") descreverFiltros(totalQuadro, totais ? totais.valor_total : 0);
        },
    });
    const destacarCartao = (codigo) => {
        $(".cp-cartao.ativo").removeClass("ativo");
        $(`.cp-cartao[data-codigo="${codigo}"]`).addClass("ativo");
    };
    const mostrarCartao = (codigo) => { destacarCartao(codigo); painel.abrir(codigo); };
    $("#quadro").on("click", ".cp-cartao", function (e) {
        if ($(e.target).closest("a, button, .dropdown-menu").length) return;
        mostrarCartao($(this).data("codigo"));
    });
    // Teclado no quadro (antes do da prévia, que percorre a lista): Enter no cartão abre a prévia (e, com ela aberta no
    // mesmo pedido, o pedido); ↑/↓ percorre os cartões da coluna
    window.addEventListener("keydown", (e) => {
        if (visao() !== "quadro" || !["Enter", "ArrowDown", "ArrowUp"].includes(e.key)) return;
        if ($(e.target).closest(".modal, .swal2-container, .select2-container, input, textarea, select, a, button").length) return;
        const $cartao = $(e.target).closest(".cp-cartao");
        if (e.key === "Enter") {
            if (!$cartao.length) return;
            e.stopPropagation();
            const codigo = $cartao.data("codigo");
            if (painel.aberto() && String(painel.atual()) === String(codigo)) abrirPedido(codigo); else mostrarCartao(codigo);
            return;
        }
        const $atual = $cartao.length ? $cartao : $(`.cp-cartao[data-codigo="${painel.atual()}"]`).first();
        if (!$atual.length) return;
        e.preventDefault();
        e.stopPropagation();
        const $prox = e.key === "ArrowDown" ? $atual.nextAll(".cp-cartao").first() : $atual.prevAll(".cp-cartao").first();
        if (!$prox.length) return;
        $prox.trigger("focus");
        if (painel.aberto()) mostrarCartao($prox.data("codigo"));
    }, true);
    $("#quadro").on("dblclick", ".cp-cartao", function (e) {
        if ($(e.target).closest("a, button, .dropdown-menu").length) return;
        abrirPedido($(this).data("codigo"));
    });

    // Lista
    const montar = () => {
        if (lista) lista.tabela.destroy();
        lista = montarLista({
            container: "#datatable-list-controle",
            colunasGrid,
            parametros: () => parametrosApi(),
            menu: menuControle,
            registros,
            aoDesenhar: (total, valor) => { if (visao() === "lista") descreverFiltros(total, valor); },
        });
        window.table = lista.tabela;
    };
    ligarPreviaGrid({ painel, container: "#datatable-list-controle", grid: "#datatable-controle", tabela: () => (lista ? lista.tabela : null), abrir: abrirPedido });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA_GRID, estado: colunasGrid, aoAplicar: montar }));

    function mostrarVisao() {
        const v = visao();
        $("#visao_quadro").toggleClass("d-none", v !== "quadro");
        $("#visao_lista").toggleClass("d-none", v !== "lista");
        $(".filtro-so-lista").toggleClass("d-none", v !== "lista");
        if (v === "lista") {
            if (!lista) montar(); else lista.tabela.ajax.reload();
        } else {
            // A separação de produtos recarrega a grid global "table" ao salvar
            window.table = { ajax: { reload: () => quadro.recarregar() } };
            quadro.recarregar();
        }
    }

    function recarregar() {
        guardar();
        if (visao() === "lista" && lista) lista.tabela.ajax.reload();
        else if (visao() === "quadro") quadro.recarregar();
    }
    const aposAcao = () => {
        if (visao() === "lista" && lista) lista.tabela.ajax.reload(null, false); else quadro.recarregar();
        if (painel.aberto()) painel.abrir(painel.atual());
    };

    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_etapa, #filtro_status, #filtro_origem, #filtro_filial, #filtro_projeto, #filtro_ecommerce, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);
    $("#filtro_data_tipo").on("change", () => { if ($("#filtro_data_inicio").val() || $("#filtro_data_fim").val()) recarregar(); });
    $("#filtro_visao").on("change", () => { guardar(); mostrarVisao(); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const v = visao();
        aplicarFiltros({ visao: v });
        mostrarVisao();
        guardar();
        $("#filtro_texto").trigger("focus");
    });
    $("#filtro_atualizar").on("change", function () {
        clearInterval(atualizacao);
        atualizacao = this.checked ? setInterval(() => { if (!document.hidden) aposAcao(); }, ATUALIZACAO) : null;
        if (this.checked) toastr["info"]("O quadro e a lista serão atualizados a cada 3 minutos.");
    });

    // Ações do pedido (as de Vendas > Pedidos) e a janela de notas e rastreamento
    ligarAcoesVenda({ tela: "pedidos", regras: () => regras, registro: (codigo) => registros.get(String(codigo)) || null, aoConcluir: aposAcao });
    $(document).on("click", "#datatable-controle [data-acao], .dtr-details [data-acao], .painel-detalhe [data-acao], .cp-cartao [data-acao], .cp-menu-flutuante [data-acao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao");
        const codigo = $(this).data("codigo");
        const r = registros.get(String(codigo));
        if (acao === "status") alterarStatus(codigo, listaStatus, aposAcao);
        else executarAcao(acao, codigo, "pedidos", aposAcao, regras, r ? r.filial : 0);
    });
    $(document).on("click", "[data-acao-controle='entregas']", function (e) {
        e.preventDefault();
        janelaEntregas($(this).data("codigo"), aposAcao);
    });

    // Exporta todos os pedidos dos filtros atuais (a etapa da lista entra; no quadro saem todas as etapas)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(".tela").is("[data-aviso-exportar]")) {
            Swal.fire({ icon: "warning", title: "Acesso negado", html: $(".tela").attr("data-aviso-exportar") });
            return;
        }
        const formato = $(this).data("formato");
        const f = lerFiltros();
        const p = parametrosApi(f);
        const extras = {};
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        let ordem = "codigo";
        let direcao = "desc";
        if (visao() === "lista" && lista) {
            const [coluna, dir] = lista.tabela.order()[0] || [1, "desc"];
            ordem = lista.ordenacao[coluna] || "codigo";
            direcao = dir;
        }
        extras.colunas = colunasGrid.atuais.join(",");
        const params = new URLSearchParams({ ...p, ...extras, ordem, direcao });
        const total = visao() === "lista" && lista ? lista.tabela.page.info().recordsDisplay : totalQuadro;
        abrirExportacao({ url: `${base()}/general/order_control/exportar/${formato}?${params}`, formato, total, titulo: "Controle de pedidos" });
    });

    mostrarVisao();
    $("#filtro_texto").trigger("focus");
});
