import { criarListagem, ATIVIDADES } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesFornecedor } from "./utils/acoes.js";

const CHAVE_FILTROS = "fornecedores_filtros";
const CHAVE_AVANCADO = "fornecedores_filtro_avancado";
let filtroAvancado = null;

const escapar = (texto) => $("<div>").text(texto).html();

/** Lista os fornecedores em uso que impediram a exclusão (nenhum dos selecionados é excluído). */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhum dos selecionados foi excluído. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Fornecedor com movimento ou vínculo não pode ser excluído: desmarque-o e exclua os demais, ou abra o cadastro e marque a situação como inativo.</p>`;
    return Swal.fire({
        icon: "warning",
        title: "Fornecedor em uso",
        html,
        confirmButtonColor: "#758da6",
        confirmButtonText: "Entendi",
    });
}

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
        ativ_empr: $("#filtro_ativ_empr").val(),
        estado: $("#filtro_estado").val(),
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
        $("#filtro_ativo").val(salvos.ativo ?? "S");
        $("#filtro_ativ_empr").val(salvos.ativ_empr || "");
        $("#filtro_estado").val(salvos.estado || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.ativ_empr) partes.push(ATIVIDADES[f.ativ_empr].toLowerCase());
    if (f.estado) partes.push(f.estado);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "fornecedor" : "fornecedores";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do fornecedor (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "fornecedores",
        catalogo: "/fornecedor/filtros",
        nomeSingular: "fornecedor",
        nomePlural: "fornecedores",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/fornecedor/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("fornecedores")]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "fornecedores", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ativo, #filtro_ativ_empr, #filtro_estado").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("S");
        $("#filtro_ativ_empr").val("");
        $("#filtro_estado").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do fornecedor: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesFornecedor();
    const painel = criarPainelDetalhe({ chave: "fornecedores", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-providers", grid: "#datatable-fornecedor", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/general/providers/view/" + codigo; },
    });

    $("#datatable-list-providers").on("change", "#datatable-fornecedor input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se algum selecionado estiver em uso, a API não exclui nenhum e responde 409 com os que impedem
        const resultado = await api_requisicao("DELETE", "/fornecedor/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }

        toastr["success"](resultado.mensagem || "Fornecedor(es) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os fornecedores com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome_exibicao", direcao });
        const url = `${window.base_url || ""}/general/providers/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
