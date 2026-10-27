import { criarListagem, ATIVIDADES, ORDENACAO } from "./utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "fornecedores_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
        ativ_empr: $("#filtro_ativ_empr").val(),
        estado: $("#filtro_estado").val(),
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

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "fornecedor" : "fornecedores";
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
    $("#filtro_ativo, #filtro_ativ_empr, #filtro_estado").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("S");
        $("#filtro_ativ_empr").val("");
        $("#filtro_estado").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o fornecedor; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-fornecedor tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/providers/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-fornecedor").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/fornecedor/", ids);
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (002.04) em Fornecedores.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível remover. Fornecedores com movimentação devem ser inativados.", "Erro");
            return;
        }
        toastr["success"]("Fornecedor(es) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os fornecedores com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "nome_exibicao", direcao });
        const url = `${window.base_url || ""}/general/providers/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
