import { criarListagem } from "./utils/listagem.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { api_get } from "../../helpers/api/get.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesOrdem, excluirOrdens } from "./utils/acoes.js";
import { abrirPlanilhaDiaria } from "./utils/planilha_diaria.js";
import { abrirGeracaoEtiquetas } from "../../helpers/etiquetas.js";

/*
 * PPCP > Ordens de produção: listagem com filtros rápidos (busca, situação, empresa, período de início), filtro
 * avançado, colunas escolhidas, exportação, prévia lateral e o menu "Mais ações" (utils/acoes.js).
 */

const CHAVE_FILTROS = "ordens_producao_filtros";
const CHAVE_AVANCADO = "ordens_producao_filtro_avancado";
const FILTROS = { situacao: "abertas", filial: "", data_inicial: "", data_final: "" };
let filtroAvancado = null;

// Menu "Relatório de ordens" (?periodo=mes): abre com o mês atual e todas as situações, sem os filtros guardados. O
// parâmetro sai do endereço para que recarregar ou voltar mantenha os filtros que o usuário ajustar.
function periodoDoMenu() {
    const endereco = new URL(location.href);
    if (endereco.searchParams.get("periodo") !== "mes") return null;
    endereco.searchParams.delete("periodo");
    history.replaceState(history.state, "", endereco);
    const hoje = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
        ...FILTROS, texto: "", situacao: "",
        data_inicial: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
        data_final: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)),
    };
}

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSessao = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function aplicar(campo, valor, padrao) {
    $("#filtro_" + campo).val(valor ?? padrao);
    if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
}

async function carregarEmpresas(salvos) {
    // Só as empresas liberadas para o usuário (catálogo do filtro avançado)
    const catalogo = await api_get("/ordens_producao/filtros", {}).catch(() => null);
    const campo = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos.find((c) => c.campo === "filial") : null;
    const opcoes = campo && Array.isArray(campo.opcoes) ? campo.opcoes : [];
    $("#filtro_filial").append(opcoes.map((o) => `<option value="${o.valor}">${$("<div>").text(o.texto).html()}</option>`).join(""));
    if (opcoes.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(FILTROS).forEach(([c, padrao]) => aplicar(c, salvos[c], padrao));
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) {
        const br = (d) => (d ? d.split("-").reverse().join("/") : "…");
        partes.push(`início de ${br(f.data_inicial)} a ${br(f.data_final)}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ordem" : "ordens"} · ${partes.join(" · ")}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let painel = null;
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "ordens_producao",
        catalogo: "/ordens_producao/filtros",
        nomeSingular: "ordem",
        nomePlural: "ordens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ordens_producao/lista", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });

    const doMenu = periodoDoMenu();
    const [, , colunasGrid] = await Promise.all([carregarEmpresas(doMenu || lerSessao(CHAVE_FILTROS)), filtroAvancado.restaurar(doMenu ? null : lerSessao(CHAVE_AVANCADO)), carregarColunasGrid("ordens_producao")]);

    const podeExcluir = $(".tela").data("pode-excluir") === 1;
    const atualizarBotaoExcluir = () => {
        if (!podeExcluir || !tabela) return;
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Excluir${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    // Etiquetas das ordens marcadas, com um modelo de Configurações de etiquetas (a API confere a 400.08)
    $("#btnEtiquetas").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ids = tabela ? tabela.column(0).checkboxes.selected().toArray() : [];
        if (!ids.length) return toastr["info"]("Marque na primeira coluna as ordens para imprimir as etiquetas, ou use Mais ações > Etiquetas com modelo.");
        abrirGeracaoEtiquetas({ origem: "ORDEM_PRODUCAO", ids });
    });

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoExcluir);
    };
    montarGrid();
    if (doMenu) {
        guardarFiltros();
        toastr["info"]("Ajuste o período e os filtros e use Exportar > Relatório por período (PDF).", "Relatório de ordens");
    }
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "ordens_producao", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-ordens-producao input[type=checkbox]", () => setTimeout(atualizarBotaoExcluir));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    // Buscar agora: botão ou Enter no campo de busca (sem esperar o tempo da busca automática)
    const buscarAgora = () => {
        clearTimeout(temporizador);
        recarregar();
    };
    $("#btnBuscar").on("click", buscarAgora);
    $("#filtro_texto").on("keydown", (evento) => {
        if (evento.key === "Enter") {
            evento.preventDefault();
            buscarAgora();
        }
    });
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Depois de encerrar, estornar ou imprimir: recarrega a grid e a prévia aberta
    const depoisDeAlterar = (codigo) => {
        if (tabela) tabela.ajax.reload(null, false);
        if (painel && painel.aberto() && String(painel.atual()) === String(codigo)) painel.abrir(codigo);
    };
    const depoisDeExcluir = (codigos) => {
        if (painel && painel.aberto() && codigos.map(String).includes(String(painel.atual()))) painel.fechar();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    };
    ligarAcoesOrdem({ depoisDeAlterar, depoisDeExcluir });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre a ordem
    painel = criarPainelDetalhe({ chave: "ordens_producao", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-ordens-producao", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/ppcp/production_orders/view/" + codigo; },
    });

    $("#btnAbrirRemover").on("click", async function () {
        if (!podeExcluir || $(this).is("[data-sem-permissao]")) return;
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        if (await excluirOrdens(ids)) depoisDeExcluir(ids);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const porPeriodo = $(this).data("relatorio") === "periodo";
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (porPeriodo) extras.relatorio = "periodo";
        if (filtros.filial) extras.filial_nome = $("#filtro_filial option:selected").text();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/ppcp/production_orders/exportar/${formato}?${params}`, formato, tabela, titulo: porPeriodo ? "Ordens de produção por período" : "Ordens de produção" });
    });

    // Planilha diária de controle: a janela tem o próprio período; busca, empresa e filtro avançado da tela também valem
    $("#btnPlanilhaDiaria").on("click", (e) => {
        e.preventDefault();
        const filtros = lerFiltros();
        const extras = {};
        const resumo = [];
        if (filtros.filial) resumo.push((extras.filial_nome = $("#filtro_filial option:selected").text()));
        if (filtros.texto) resumo.push(`busca "${filtros.texto}"`);
        if (filtros.avancado) {
            extras.avancado_texto = filtroAvancado.descricao();
            resumo.push("filtro avançado");
        }
        abrirPlanilhaDiaria({ filtros, extras, resumo });
    });

    $("#filtro_texto").trigger("focus");
});
