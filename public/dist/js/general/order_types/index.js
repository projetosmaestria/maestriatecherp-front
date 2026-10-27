import { criarListagem, USOS, ORDENACAO } from "./utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "tipos_pedido_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
        uso: $("#filtro_uso").val(),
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
        $("#filtro_ativo").val(salvos.ativo ?? "1");
        $("#filtro_uso").val(salvos.uso || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "1") partes.push("ativos");
    if (f.ativo === "0") partes.push("inativos");
    if (f.uso) partes.push(`aplicados em ${USOS[f.uso].toLowerCase()}`);
    if (f.texto) partes.push(`"${f.texto}"`);

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "tipo de pedido" : "tipos de pedido";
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
    $("#filtro_ativo, #filtro_uso").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("1");
        $("#filtro_uso").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o tipo; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-tipos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/order_types/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-tipos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/tipo_pedido/", ids);
        if (resposta === "HTTP error: 409") {
            toastr["warning"]("Há tipos de pedido em uso em orçamentos, pedidos, compras, colaboradores, parâmetros ou integrações. Inative-os em vez de remover.", "Não removido");
            return;
        }
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (432.04) em Tipos de Pedidos.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível remover os tipos de pedido selecionados.", "Erro");
            return;
        }
        toastr["success"]("Tipo(s) de pedido removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os tipos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/order_types/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
