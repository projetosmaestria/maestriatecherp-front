import { criarListagem, carregarEmpresas, SITUACOES, ORDENACAO } from "./utils/listagem.js";
import { api_delete } from "../../helpers/api/delete.js";

const CHAVE_FILTROS = "caixas_filtros";

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        empresa_id: $("#filtro_empresa").val(),
        situacao: $("#filtro_situacao").val(),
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
        $("#filtro_empresa").val(salvos.empresa_id || "");
        $("#filtro_situacao").val(salvos.situacao || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.empresa_id) partes.push($("#filtro_empresa option:selected").text());
    if (f.situacao) partes.push(SITUACOES[f.situacao][0].toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "caixa/carrinho" : "caixas/carrinhos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    const empresas = await carregarEmpresas();
    empresas.forEach((e) => $("#filtro_empresa").append(new Option(e.nome, e.codigo)));
    restaurarFiltros();

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, empresas });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_empresa, #filtro_situacao, #filtro_ativo").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_empresa, #filtro_situacao").val("");
        $("#filtro_ativo").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o caixa; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-caixas-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/boxes/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-ban mr-1"></i> Inativar${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-caixas-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        const resposta = await api_delete("/caixa_carrinho/", ids);
        if (resposta === "HTTP error: 409") {
            toastr["warning"]("Há caixas em uso ou aguardando conferência; libere-os pela separação antes de inativar.", "Não inativado");
            tabela.ajax.reload(null, false);
            return;
        }
        if (resposta === "HTTP error: 403") {
            toastr["error"]("Seu usuário não tem a permissão Excluir (1001.04) em Caixas / Carrinhos.", "Sem permissão");
            return;
        }
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"]("Não foi possível inativar os caixas selecionados.", "Erro");
            return;
        }
        toastr["success"]("Caixa(s)/carrinho(s) inativado(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os caixas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const empresa = $("#filtro_empresa").val() ? $("#filtro_empresa option:selected").text() : "";
        const params = new URLSearchParams({ ...lerFiltros(), empresa, ordem: ORDENACAO[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/general/boxes/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
