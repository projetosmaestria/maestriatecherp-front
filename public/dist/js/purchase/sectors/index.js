import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { carregarEmpresas } from "./utils/empresas.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "setores_filtros";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { filial: "", ativo: "S" };

function lerFiltros() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
    return filtros;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.filial) partes.push($("#filtro_filial option:selected").text().trim());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "setor" : "setores";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    const salvos = filtrosSalvos();
    $("#filtro_texto").val(salvos.texto || "");
    $("#filtro_ativo").val(salvos.ativo ?? FILTROS.ativo);
    if ($("#filtro_ativo").val() === null) $("#filtro_ativo").val(FILTROS.ativo);
    await carregarEmpresas("#filtro_filial", { selecionada: salvos.filial || "" });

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
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
    // (no celular, com colunas recolhidas, a 1ª célula visível abre os detalhes da linha)
    $("#datatable-setores-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, tr.child").length) return;
        if ($(e.target).closest("td.dtr-control").length && $(this).closest("table").hasClass("collapsed")) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/purchase/sectors/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-setores-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Tudo ou nada: com algum setor em uso a API responde 409 listando quais e onde
    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/setor/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Setor(es) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltros();
        const params = new URLSearchParams({ ...f, ordem: ORDENACAO[coluna] || "nome", direcao, filial_nome: f.filial ? $("#filtro_filial option:selected").text().trim() : "" });
        const url = `${window.base_url || ""}/purchase/sectors/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
