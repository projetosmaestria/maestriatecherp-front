import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "subgrupos_filtros";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { cod_grupo: "", ativo: "S" };

function lerFiltros() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
    return filtros;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(FILTROS).forEach(([campo, padrao]) => {
            $("#filtro_" + campo).val(salvos[campo] ?? padrao);
            // Opção que não existe mais na lista volta ao padrão
            if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function textoSelecionado(campo) {
    return $("#filtro_" + campo).val() ? $(`#filtro_${campo} option:selected`).text() : "";
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.cod_grupo) partes.push(`grupo ${textoSelecionado("cod_grupo")}`);
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "subgrupo" : "subgrupos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarGrupos() {
    const resposta = await api_get("/grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    (resposta && Array.isArray(resposta.data) ? resposta.data : []).forEach((g) => $("#filtro_cod_grupo").append(new Option(`${g.nome}${g.ativo === "N" ? " (inativo)" : ""}`, g.codigo)));
}

$(async function () {
    await carregarGrupos();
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
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-subgrupos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/subgroups/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-subgrupos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/subgrupo/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Registro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), grupo: textoSelecionado("cod_grupo"), ordem: ORDENACAO[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/subgroups/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
