import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { carregarEmpresas } from "../boxes/utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "transacoes_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        filial: $("#filtro_filial").val(),
        ent_sai: $("#filtro_ent_sai").val(),
        tipo: $("#filtro_tipo").val(),
        ativa: $("#filtro_ativa").val(),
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
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "transação" : "transações";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    const filiais = await carregarEmpresas();
    filiais.forEach((f) => $("#filtro_filial").append(new Option(f.nome, f.codigo)));
    restaurarFiltros();

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, filiais });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_ent_sai, #filtro_tipo, #filtro_ativa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_filial, #filtro_ent_sai, #filtro_tipo").val("");
        $("#filtro_ativa").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a transação; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-transacoes-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/transactions/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-transacoes-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/transacoes/", ids);
        if (resposta === "HTTP error: 409") {
            toastr["warning"]("Há transações usadas em notas, pedidos, MDF-e, PDV, integrações ou SPED; elas não podem ser removidas. Inative-as.", "Não removido");
            return;
        }
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (035.04) em Transações.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível remover as transações selecionadas.", "Erro");
            return;
        }
        toastr["success"]("Transação(ões) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as transações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const filial_nome = $("#filtro_filial").val() ? $("#filtro_filial option:selected").text() : "";
        const params = new URLSearchParams({ ...lerFiltros(), filial_nome, ordem: ORDENACAO[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/general/transactions/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
