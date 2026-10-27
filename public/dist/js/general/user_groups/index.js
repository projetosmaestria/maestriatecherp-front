import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "grupos_usuario_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
    };
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.texto) partes.push(`"${f.texto}"`);

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "grupo" : "grupos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(function () {
    restaurarFiltros();

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o grupo; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-grupos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/user_groups/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-grupos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/grupo_usuario/", ids);
        if (resposta === "HTTP error: 409") {
            toastr["warning"]("Há grupos com colaboradores. Inative-os ou retire os colaboradores do grupo antes de remover.", "Não removido");
            return;
        }
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (407.04) em Grupos de Usuários.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível remover os grupos selecionados.", "Erro");
            return;
        }
        toastr["success"]("Grupo(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os grupos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/user_groups/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
