import { criarListagem } from "./utils/listagem.js";
import { avisarSoDesktop, carregarEmpresas } from "./utils/regras.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const TELA = "feriados";
const CHAVE_FILTROS = "feriados_filtros";
const CHAVE_AVANCADO = "feriados_filtro_avancado";
const PADRAO = { texto: "", filial: "", data_inicial: "", data_final: "", situacao: "ativos", tipo: "" };
const CAMPOS = { texto: "#filtro_texto", filial: "#filtro_filial", data_inicial: "#filtro_data_inicial", data_final: "#filtro_data_final", situacao: "#filtro_situacao", tipo: "#filtro_tipo" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado); vazios não vão para a API
function lerFiltrosRapidos() {
    const filtros = {};
    for (const [campo, seletor] of Object.entries(CAMPOS)) {
        const valor = String($(seletor).val() || "").trim();
        if (valor) filtros[campo] = valor;
    }
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

// Os seletores segmentados acompanham o select sozinhos a cada recarga da grid (helpers/segmentos.js)
function aplicarFiltrosRapidos(valores) {
    for (const [campo, seletor] of Object.entries(CAMPOS)) $(seletor).val(valores[campo] ?? PADRAO[campo]);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...PADRAO, ...lerFiltrosRapidos() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const dataBr = (iso) => iso.split("-").reverse().join("/");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.situacao === "inativos") partes.push("inativos");
    if (f.situacao === "todos") partes.push("todas as situações");
    if (f.tipo === "administrativos") partes.push("administrativos");
    if (f.tipo === "pedagogicos") partes.push("do Pedagógico");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? dataBr(f.data_inicial) : "…"} a ${f.data_final ? dataBr(f.data_final) : "…"}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "feriado" : "feriados"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do feriado (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/feriado/filtros",
        nomeSingular: "feriado",
        nomePlural: "feriados",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/feriado/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    // Empresas liberadas ao usuário no filtro
    const [, colunasGrid, empresas] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
        carregarColunasGrid(TELA),
        carregarEmpresas(),
    ]);
    $("#filtro_filial").append(empresas.map((e) => new Option(`${e.filial} - ${e.nome}${e.cidade ? ` / ${e.cidade}` : ""}`, e.filial)));
    aplicarFiltrosRapidos(lerSalvo(CHAVE_FILTROS) || PADRAO);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_tipo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltrosRapidos(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o feriado; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-holidays").on("click", "#datatable-feriados-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/financial/holidays/view/" + dados[0];
    });

    // Editar um feriado do Pedagógico: explica que só o desktop altera
    $("#datatable-list-holidays").on("click", ".btn-so-desktop", (e) => {
        e.preventDefault();
        avisarSoDesktop();
    });

    $("#datatable-list-holidays").on("change", "#datatable-feriados-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 409 com os feriados do Pedagógico)
        const resultado = await api_requisicao("DELETE", "/feriado/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os feriados com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = { situacao: "ativos", ...lerFiltros() };
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.empresa_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "periodo", direcao });
        const url = `${window.base_url || ""}/financial/holidays/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
