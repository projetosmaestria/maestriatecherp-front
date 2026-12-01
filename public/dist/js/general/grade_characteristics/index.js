import { criarListagem, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarAcoesCaracteristica } from "./utils/acoes.js";

/*
 * Listagem de Cadastros > Produtos > Características de grade: busca, uso nas grades, filtro avançado, colunas
 * escolhidas, seleção múltipla com remoção (tudo ou nada), exportação e "Mais ações". Sem prévia (cadastro auxiliar
 * pequeno): o clique na linha abre o registro.
 */

const CHAVE_FILTROS = "caracteristicas_grade_filtros";
const CHAVE_AVANCADO = "caracteristicas_grade_filtro_avancado";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { uso: "" };
let filtroAvancado = null;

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

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

function restaurarFiltros(salvos) {
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(FILTROS).forEach(([campo, padrao]) => {
        $("#filtro_" + campo).val(salvos[campo] ?? padrao);
        if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
    });
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.uso === "S") partes.push("em uso");
    if (f.uso === "N") partes.push("sem uso");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "característica" : "características";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Lista as características em uso que impediram a exclusão (nenhuma das selecionadas é excluída). */
function avisarBloqueadas(bloqueados, mensagem, selecionadas) {
    const lista = `<ul class="text-left small mb-2">${bloqueados.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionadas > 1 ? "Nenhuma das selecionadas foi excluída. Estão em uso:" : "Está em uso:"}</b></p>${lista}`
            : `<p>${escapar(mensagem)}</p>`)
        + '<p class="text-left small mb-0">Desmarque as que estão em uso e exclua as demais. Para tirar uma característica de uso, troque-a nas grades que a usam (Mais ações › Grades que usam esta característica).</p>';
    return Swal.fire({ icon: "warning", title: "Característica em uso", html, confirmButtonColor: "#375265", confirmButtonText: "Entendi" });
}

$(async function () {
    restaurarFiltros(lerSalvo(CHAVE_FILTROS));
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da característica (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "caracteristicas_grade",
        catalogo: "/carac_grade/filtros",
        nomeSingular: "característica",
        nomePlural: "características",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/carac_grade/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("caracteristicas_grade")]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "caracteristicas_grade", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    ligarAcoesCaracteristica();

    // Clique na linha abre o registro; caixa de seleção, botões e menu mantêm o próprio comportamento
    $("#grid-lista").on("click", "#datatable-caracteristicas-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, td:first-child, a, button, input, .dropdown-menu, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/grade_characteristics/view/" + dados[0];
    });
    $("#grid-lista").on("change", "#datatable-caracteristicas-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        // Se alguma selecionada estiver em uso, a API não exclui nenhuma e responde 409 com as que impedem
        const resultado = await api_requisicao("DELETE", "/carac_grade/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueadas((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.mensagem || "Característica(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as características com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/grade_characteristics/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
