import { criarListagem, escapar } from "./utils/listagem.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesProduto } from "./utils/acoes.js";

const CHAVE_FILTROS = "produtos_filtros";
const CHAVE_AVANCADO = "produtos_filtro_avancado";
let filtroAvancado = null;
// Filtros de lista: id do campo -> valor padrão
// unidade: em que unidade a coluna Estoque aparece (saída, a de venda, é o padrão; entrada e base a pedido)
const FILTROS = { grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "S", unidade: "saida" };
const verInativos = () => $(".tela").data("ver-inativos") !== 0;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
    // Sem a permissão "Ver produtos inativos" (009.10) a lista mostra só os ativos
    if (!verInativos()) filtros.ativo = "S";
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

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

function aplicar(campo, valor, padrao) {
    $("#filtro_" + campo).val(valor ?? padrao);
    // Opção que não existe mais na lista volta ao padrão
    if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
}

const opcoes = (lista, rotulo) => lista.map((r) => `<option value="${r.codigo}">${escapar(rotulo(r))}</option>`).join("");

async function carregarSubgrupos(grupo, selecionado = "") {
    const $sub = $("#filtro_subgrupo").html('<option value="">Todos</option>').prop("disabled", !grupo);
    if (!grupo) return;
    const resposta = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    $sub.append(opcoes(resposta && Array.isArray(resposta.data) ? resposta.data : [], (s) => s.descricao));
    aplicar("subgrupo", selecionado, "");
}

async function carregarListas(salvos) {
    const [grupos, marcas] = await Promise.all([
        api_get("/grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/marca/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null),
    ]);
    $("#filtro_grupo").append(opcoes(grupos && Array.isArray(grupos.data) ? grupos.data : [], (g) => g.nome));
    $("#filtro_marca").append(opcoes(marcas && Array.isArray(marcas.data) ? marcas.data : [], (m) => m.descricao));
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    ["grupo", "marca", "tipo", "ativo", "unidade"].forEach((campo) => aplicar(campo, salvos[campo], FILTROS[campo]));
    await carregarSubgrupos($("#filtro_grupo").val(), salvos.subgrupo);
}

const textoOpcao = (campo) => $(`#filtro_${campo} option:selected`).text();

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    ["grupo", "subgrupo", "marca", "tipo"].forEach((campo) => { if (f[campo] !== "") partes.push(textoOpcao(campo).toLowerCase()); });
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    if (f.unidade === "entrada") partes.push("estoque na unidade de entrada");
    if (f.unidade === "base") partes.push("estoque na unidade base");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "produto" : "produtos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do produto (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "produtos",
        catalogo: "/produto/cadastro/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/produto/cadastro", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });

    const [, , colunasGrid] = await Promise.all([carregarListas(lerSalvos()), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("produtos")]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "produtos", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_grupo").on("change", async () => {
        await carregarSubgrupos($("#filtro_grupo").val());
        recarregar();
    });
    ["subgrupo", "marca", "tipo", "ativo", "unidade"].forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", async () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        await carregarSubgrupos("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do produto: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesProduto();
    const painel = criarPainelDetalhe({ chave: "produtos", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-produtos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/general/products/view/" + codigo; },
    });
    // A prévia mostra o estoque na unidade escolhida: aberta, é redesenhada quando a unidade muda
    $("#filtro_unidade").on("change", () => { if (painel.aberto()) painel.abrir(painel.atual()); });
    // Mais ações > Destacar/Remover destaque: redesenha a grid (mesma página) e a prévia aberta do produto
    document.addEventListener("produto:destaque", (e) => {
        if (tabela) tabela.ajax.reload(null, false);
        if (painel.aberto() && String(painel.atual()) === String(e.detail.codigo)) painel.abrir(e.detail.codigo);
    });

    $("#grid-lista").on("change", "#datatable-produtos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/produto/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Registro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const nomes = {};
        ["grupo", "subgrupo", "marca"].forEach((campo) => { if (filtros[campo] !== "") nomes[campo + "_nome"] = textoOpcao(campo); });
        if (filtros.avancado) nomes.avancado_texto = filtroAvancado.descricao();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        nomes.colunas = colunasGrid.atuais.join(",");
        const params = new URLSearchParams({ ...filtros, ...nomes, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/products/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
