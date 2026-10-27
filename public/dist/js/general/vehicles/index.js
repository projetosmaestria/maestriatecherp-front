import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { carregarMarcas } from "../vehicles_models/utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "veiculos_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        marca_id: $("#filtro_marca").val(),
        combustivel: $("#filtro_combustivel").val(),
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
        $("#filtro_marca").val(salvos.marca_id || "");
        $("#filtro_combustivel").val(salvos.combustivel || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.marca_id) partes.push($("#filtro_marca option:selected").text());
    if (f.combustivel) partes.push($("#filtro_combustivel option:selected").text().toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "veículo" : "veículos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    (await carregarMarcas()).forEach((m) => $("#filtro_marca").append(new Option(m.descricao, m.codigo)));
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
    $("#filtro_marca, #filtro_combustivel").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_marca, #filtro_combustivel").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o veículo; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-veiculos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/vehicles/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-veiculos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/veiculos/", ids);
        if (resposta === "HTTP error: 409") {
            toastr["warning"]("Há veículos em uso em pedidos, notas, CT-e, expedições, pesagens ou com observações; eles não podem ser removidos.", "Não removido");
            return;
        }
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (006.04) em Veículos.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível remover os veículos selecionados.", "Erro");
            return;
        }
        toastr["success"]("Veículo(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os veículos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const marca = $("#filtro_marca").val() ? $("#filtro_marca option:selected").text() : "";
        const params = new URLSearchParams({ ...lerFiltros(), marca, ordem: ORDENACAO[coluna] || "placa", direcao });
        const url = `${window.base_url || ""}/general/vehicles/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
