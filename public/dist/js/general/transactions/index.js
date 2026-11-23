import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesTransacao } from "./utils/acoes.js";

const TELA = "transacoes";
const CHAVE_FILTROS = "transacoes_filtros";
const CHAVE_AVANCADO = "transacoes_filtro_avancado";
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        filial: $("#filtro_filial").val(),
        ent_sai: $("#filtro_ent_sai").val(),
        tipo: $("#filtro_tipo").val(),
        ativa: $("#filtro_ativa").val(),
    };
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

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_filial").val(salvos.filial || "");
        $("#filtro_ent_sai").val(salvos.ent_sai || "");
        $("#filtro_tipo").val(salvos.tipo || "");
        $("#filtro_ativa").val(salvos.ativa ?? "S");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativa === "S") partes.push("ativas");
    if (f.ativa === "N") partes.push("inativas");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.ent_sai) partes.push(f.ent_sai === "E" ? "entradas" : "saídas");
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text().toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "transação" : "transações";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Empresas liberadas ao usuário, com o nome pelo parâmetro "Nome das empresas nas listas" (EXIBIR_NOME_FILIAL)
async function carregarEmpresas() {
    const r = await api_get("/transacoes/empresas", {}).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    lista.forEach((e) => $("#filtro_filial").append(new Option(`${e.codigo} - ${e.nome}${e.ativo === "N" ? " (inativa)" : ""}`, e.codigo)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da transação (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/transacoes/filtros",
        nomeSingular: "transação",
        nomePlural: "transações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/transacoes/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarEmpresas()]);
    restaurarFiltros();

    // Botão "Remover" junto da grid, com a quantidade de selecionadas
    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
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
    $("#filtro_filial, #filtro_ent_sai, #filtro_tipo, #filtro_ativa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_filial, #filtro_ent_sai, #filtro_tipo").val("");
        $("#filtro_ativa").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia da transação: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    const painel = criarPainelDetalhe({ chave: "transacoes", carregar: carregarResumo, desenhar: desenharResumo });
    // Duplicar (Mais ações da linha e da prévia): recarrega a grid e mostra a nova transação na prévia
    ligarAcoesTransacao({ aoDuplicar: (nova) => { tabela.ajax.reload(null, false); painel.abrir(nova.id); } });
    ligarPreviaGrid({
        painel, container: "#datatable-list-transactions", grid: "#datatable-transacoes-lista", tabela: () => tabela,
        abrir: (id) => { location.href = (window.base_url || "") + "/general/transactions/view/" + id; },
    });

    $("#datatable-list-transactions").on("change", "#datatable-transacoes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: 403 com o caminho da permissão; 409 com as transações em uso e onde (inativar em vez de remover)
        const resultado = await api_requisicao("DELETE", "/transacoes/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Transação(ões) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as transações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(","), filial_nome: $("#filtro_filial").val() ? $("#filtro_filial option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/general/transactions/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
