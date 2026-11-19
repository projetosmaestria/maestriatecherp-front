import { criarListagem } from "./utils/listagem.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { api_get } from "../../helpers/api/get.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarProduto } from "../../helpers/buscas/produto.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesOperacao, obter } from "./utils/acoes.js";
import { ligarEngenharia } from "./utils/engenharia.js";
import { abrirApontamentoLote, ligarApontamentoLote } from "./utils/apontamento_lote.js";
import { ligarRelatorios } from "./utils/relatorios.js";
import { carregarKanban, desenharKanban, ligarKanban, marcadasKanban, limparMarcadasKanban, quantidadeMarcadasKanban, proximoCartao, destacarCartao } from "./utils/kanban.js";

/*
 * PPCP > Operações/Apontamentos (consulta de operações do SAX desktop, TFRM_ConsultaOperacao) em duas visões:
 * "Lista" (grid com filtros na tela, filtro avançado, colunas escolhidas, exportação, prévia e "Mais ações") e
 * "Kanban" (quadro por situação). "Apontar selecionadas" vale para as duas; a atualização automática (desativada,
 * 10, 20 ou 30 s, como no desktop) recarrega a visão aberta sem perder a página nem a seleção.
 */

const CHAVE = "ppcp_operacoes";
const CHAVE_FILTROS = `${CHAVE}_filtros`;
const CHAVE_AVANCADO = `${CHAVE}_filtro_avancado`;
const CHAVE_VISAO = `${CHAVE}_visao`;
const CHAVE_ATUALIZACAO = `${CHAVE}_atualizacao`;
const FILTROS = {
    situacao: "", situacao_op: "A", etapa_atual: "", celula: "", recurso: "", produto: "", cod_producao: "", projeto: "", pedido: "",
    campo_data: "inicio_previsto", data_inicial: "", data_final: "",
};
let filtroAvancado = null;

const lerSessao = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const gravarSessao = (chave, valor) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ } };

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = String($("#filtro_" + campo).val() ?? "").trim()));
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    gravarSessao(CHAVE_FILTROS, { ...lerFiltrosRapidos(), produto_texto: $("#filtro_produto_texto").val() });
    gravarSessao(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
}

function aplicar(campo, valor, padrao) {
    $("#filtro_" + campo).val(valor ?? padrao);
    if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
}

/** Células e recursos do catálogo do filtro avançado; filtros salvos na sessão ou vindos de outra tela. */
async function prepararFiltros() {
    const catalogo = await api_get("/operacoes/painel/filtros", {}).catch(() => null);
    const opcoes = (campo) => {
        const c = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos.find((x) => x.campo === campo) : null;
        return c && Array.isArray(c.opcoes) ? c.opcoes : [];
    };
    const html = (lista) => lista.map((o) => `<option value="${o.valor}">${$("<div>").text(o.texto).html()}</option>`).join("");
    $("#filtro_celula").append(html(opcoes("celula")));
    $("#filtro_recurso").append(html(opcoes("recurso")));
    $("#filtro_projeto").append(html(opcoes("projeto")));

    const salvos = lerSessao(CHAVE_FILTROS);
    if (salvos) {
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(FILTROS).forEach(([c, padrao]) => aplicar(c, salvos[c], padrao));
        $("#filtro_produto_texto").val(salvos.produto ? salvos.produto_texto || salvos.produto : "");
    }
    // OP deixada por outra tela (Ordens de produção > "Ver em Operações/Apontamentos", tela inicial do PPCP), usada uma vez
    try {
        const op = sessionStorage.getItem("ppcp_painel_filtro_op");
        if (op) {
            sessionStorage.removeItem("ppcp_painel_filtro_op");
            Object.entries(FILTROS).forEach(([c, padrao]) => aplicar(c, "", padrao));
            $("#filtro_situacao_op").val("");
            $("#filtro_produto_texto").val("");
            if (/^OP-/i.test(op)) { $("#filtro_texto").val(""); $("#filtro_cod_producao").val(op.replace(/^OP-/i, "")); } else $("#filtro_texto").val(op);
            filtroAvancado && filtroAvancado.limpar();
        }
    } catch (e) { /* segue sem o filtro */ }
    return { filial: opcoes("filial"), celula: opcoes("celula") };
}

function descreverFiltros(total) {
    const kanban = $("#filtro_visao").val() === "kanban";
    const f = kanban ? lerFiltrosRapidos() : lerFiltros();
    const partes = [];
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (!kanban) partes.push($("#filtro_situacao_op option:selected").text().toLowerCase());
    if (f.etapa_atual && !kanban) partes.push("só a etapa atual");
    if (f.celula) partes.push(`célula ${$("#filtro_celula option:selected").text()}`);
    if (f.recurso && !kanban) partes.push(`recurso ${$("#filtro_recurso option:selected").text()}`);
    if (f.produto && !kanban) partes.push($("#filtro_produto_texto").val());
    if (f.cod_producao) partes.push(`produção ${f.cod_producao}`);
    if (f.projeto) partes.push(`projeto ${$("#filtro_projeto option:selected").text()}`);
    if (f.pedido) partes.push(`pedido ${f.pedido}`);
    if (kanban) partes.push("quadro com as últimas 500 operações");
    if (f.data_inicial || f.data_final) {
        const br = (d) => (d ? d.split("-").reverse().join("/") : "…");
        partes.push(`${kanban ? "data programada" : $("#filtro_campo_data option:selected").text().toLowerCase()} de ${br(f.data_inicial)} a ${br(f.data_final)}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${Number(total).toLocaleString("pt-BR")} ${total === 1 ? "operação" : "operações"} · ${partes.join(" · ")}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let painel = null;
    let colunasGrid = null;
    const visao = () => $("#filtro_visao").val() === "kanban" ? "kanban" : "lista";

    const podeApontar = !$("#btnApontarSelecionadas").is("[data-sem-permissao]");
    const marcadasLista = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarBotaoApontar = () => {
        const qtd = visao() === "kanban" ? quantidadeMarcadasKanban() : marcadasLista().length;
        $("#btnApontarSelecionadas").html(`<i class="fas fa-play mr-1"></i> Apontar selecionadas${qtd ? ` (${qtd})` : ""}`);
        if (podeApontar) $("#btnApontarSelecionadas").prop("disabled", qtd === 0);
    };

    const recarregar = (manterPagina = false) => {
        guardarFiltros();
        if (visao() === "kanban") {
            const total = desenharKanban(lerFiltrosRapidos());
            descreverFiltros(total);
            atualizarBotaoApontar();
        } else if (tabela) {
            tabela.ajax.reload(null, !manterPagina);
        }
    };
    // Recarrega a visão aberta buscando de novo na API (atualização automática, depois de apontar/alterar)
    const atualizar = async () => {
        if (visao() === "kanban") {
            const total = await carregarKanban(lerFiltrosRapidos());
            descreverFiltros(total);
            atualizarBotaoApontar();
        } else if (tabela) {
            tabela.ajax.reload(null, false);
        }
    };

    filtroAvancado = criarFiltroAvancado({
        tela: CHAVE,
        catalogo: "/operacoes/painel/filtros",
        nomeSingular: "operação",
        nomePlural: "operações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/operacoes/painel/lista", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });

    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)), carregarColunasGrid(CHAVE)]);
    const opcoesCatalogo = await prepararFiltros();
    ligarRelatorios(opcoesCatalogo);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: (total) => { descreverFiltros(total); atualizarBotaoApontar(); }, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoApontar);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: CHAVE, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-operacoes input[type=checkbox]", () => setTimeout(atualizarBotaoApontar));

    /* ---------- filtros ---------- */
    let temporizador = null;
    $("#filtro_texto, #filtro_cod_producao, #filtro_pedido").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => recarregar(), 350);
    });
    $("#filtro_texto, #filtro_cod_producao, #filtro_pedido").on("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        clearTimeout(temporizador);
        recarregar();
    });
    ["situacao", "situacao_op", "etapa_atual", "celula", "recurso", "projeto", "campo_data", "data_inicial", "data_final"].forEach((campo) => $("#filtro_" + campo).on("change", () => recarregar()));
    $("#btnBuscarProduto, #filtro_produto_texto").on("click", () => buscarProduto({
        titulo: "Filtrar pelo produto fabricado",
        params: {},
        aoSelecionar: (p) => {
            $("#filtro_produto").val(p.codigo);
            $("#filtro_produto_texto").val(`${p.codigo} - ${String(p.descricao || "").trim()}`);
            recarregar();
        },
        aoLimpar: () => {
            $("#filtro_produto, #filtro_produto_texto").val("");
            recarregar();
        },
        temValor: () => !!$("#filtro_produto").val(),
    }));
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_produto_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    /* ---------- visões ---------- */
    const mostrarVisao = async (inicial = false) => {
        const kanban = visao() === "kanban";
        gravarSessao(CHAVE_VISAO, visao());
        $("#visao_lista").toggleClass("d-none", kanban);
        $("#visao_kanban").toggleClass("d-none", !kanban);
        // Colunas, filtro avançado, recurso, etapa e período valem só para a lista (o quadro usa GET /operacoes/painel)
        $("#btnColunasGrid, #btnFiltroAvancado, #btnFiltroAvancado + .dropdown-toggle").each(function () {
            if ($(this).data("titulo") === undefined) $(this).data("titulo", $(this).attr("title") || "");
            $(this).prop("disabled", kanban).attr("title", kanban ? "Disponível na visão Lista" : $(this).data("titulo"));
        });
        // Filtros que o quadro não usa ficam fora da barra enquanto ele estiver aberto
        $("#filtro_recurso, #filtro_etapa_atual, #filtro_situacao_op, #filtro_campo_data, #filtro_produto_texto")
            .closest(".form-group").toggleClass("d-none", kanban);
        if (kanban) {
            if (painel && painel.aberto()) painel.fechar();
            const total = await carregarKanban(lerFiltrosRapidos());
            descreverFiltros(total);
        } else if (!inicial && tabela) {
            tabela.columns.adjust();
            tabela.ajax.reload(null, false);
        }
        atualizarBotaoApontar();
    };
    $("#filtro_visao").val(lerSessao(CHAVE_VISAO) === "kanban" ? "kanban" : "lista").on("change", () => mostrarVisao());
    ligarKanban({ aoMarcar: atualizarBotaoApontar, abrirPrevia: (id) => painel.abrir(id), aoAgrupar: () => recarregar() });

    /* ---------- prévia e ações ---------- */
    const depoisDeAlterar = (id) => {
        atualizar();
        if (painel && painel.aberto() && String(painel.atual()) === String(id)) painel.abrir(id);
    };
    ligarAcoesOperacao({ depoisDeAlterar });
    ligarEngenharia();
    ligarApontamentoLote();

    // Clique na linha abre a prévia; duplo clique ou Enter abre o apontamento direto da operação
    painel = criarPainelDetalhe({ chave: CHAVE, carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-operacoes", tabela: () => tabela,
        abrir: (id) => {
            const aviso = $(".tela").attr("data-aviso-apontamento");
            if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" });
            const op = obter(id);
            if (op && op.cod_barras) location.href = `${window.base_url || ""}/ppcp/operation_appointment?cod_barras=${encodeURIComponent(op.cod_barras)}`;
        },
    });

    // No Kanban, ↑/↓ com a prévia aberta percorrem os cartões (o atalho da grid, ligado no documento, nem chega a ver a tecla)
    document.addEventListener("keydown", (e) => {
        if (visao() !== "kanban" || !painel.aberto() || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
        if ($(e.target).closest(".modal, .swal2-container, .select2-container, input, textarea, select").length) return;
        e.preventDefault();
        e.stopPropagation();
        const proximo = proximoCartao(painel.atual(), e.key === "ArrowDown" ? 1 : -1);
        if (proximo) { destacarCartao(proximo); painel.abrir(proximo); }
    }, true);
    painel.elemento.on("painel:fechado", () => destacarCartao(null));

    /* ---------- apontar selecionadas ---------- */
    $("#btnApontarSelecionadas").on("click", function () {
        if (!podeApontar) return;
        const kanban = visao() === "kanban";
        const operacoes = kanban ? marcadasKanban() : marcadasLista().map(obter).filter(Boolean);
        if (!operacoes.length) return toastr["warning"]("Marque as operações a apontar.");
        abrirApontamentoLote(operacoes, {
            aoConcluir: () => {
                if (kanban) limparMarcadasKanban(); else tabela.column(0).checkboxes.deselectAll();
                depoisDeAlterar(painel && painel.atual());
            },
        });
    });

    /* ---------- atualização automática (como o "Refresh automático" do desktop) ---------- */
    let intervalo = [0, 10, 20, 30, 120].includes(Number(lerSessao(CHAVE_ATUALIZACAO))) ? Number(lerSessao(CHAVE_ATUALIZACAO)) : 0;
    let restante = intervalo;
    const desenharAtualizacao = () => {
        const resto = restante >= 60 ? `${Math.floor(restante / 60)}min${restante % 60 ? ` ${restante % 60}s` : ""}` : `${restante}s`;
        $(".op-atualizacao-texto").text(intervalo ? `Atualiza em ${resto}` : "Atualizar");
        $("#menu_atualizacao [data-intervalo]").each(function () {
            const ativo = Number($(this).data("intervalo")) === intervalo;
            $(this).toggleClass("active", ativo).attr("aria-checked", ativo ? "true" : "false");
        });
    };
    $("#menu_atualizacao").on("click", "[data-intervalo]", function (e) {
        e.preventDefault();
        intervalo = Number($(this).data("intervalo")) || 0;
        restante = intervalo;
        gravarSessao(CHAVE_ATUALIZACAO, intervalo);
        desenharAtualizacao();
    });
    $("#menu_atualizacao").on("click", "[data-atualizar-agora]", (e) => {
        e.preventDefault();
        restante = intervalo;
        atualizar();
        desenharAtualizacao();
    });
    setInterval(() => {
        if (!intervalo) return;
        // Não atualiza com um modal aberto nem com a aba escondida (a contagem fica parada)
        if (document.hidden || $(".modal.show, .swal2-container").length) return;
        restante -= 1;
        if (restante <= 0) {
            restante = intervalo;
            atualizar();
        }
        desenharAtualizacao();
    }, 1000);
    desenharAtualizacao();

    /* ---------- exportação: todos os registros com os filtros e a ordem atuais ---------- */
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = (tabela && tabela.order()[0]) || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.celula) extras.celula_nome = $("#filtro_celula option:selected").text();
        if (filtros.recurso) extras.recurso_nome = $("#filtro_recurso option:selected").text();
        if (filtros.produto) extras.produto_nome = $("#filtro_produto_texto").val();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "producao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/ppcp/operations_panel/exportar/${formato}?${params}`, formato, tabela, titulo: "Operações/Apontamentos" });
    });

    await mostrarVisao(true);
    $("#filtro_texto").trigger("focus");
});
