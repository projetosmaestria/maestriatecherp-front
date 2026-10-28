import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "subregioes_filtros";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { regiao_id: "", vendedor_id: "", uf: "" };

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
    if (f.regiao_id) partes.push(f.regiao_id === "0" ? "sem região" : `região ${textoSelecionado("regiao_id")}`);
    if (f.vendedor_id) partes.push(`vendedor ${textoSelecionado("vendedor_id")}`);
    if (f.uf) partes.push(`cidades em ${f.uf}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "sub-região" : "sub-regiões";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarListasDosFiltros() {
    const ordem = JSON.stringify([{ campo: "nome", ordem: "asc" }]);
    const [regioes, vendedores] = await Promise.all([
        api_get("/regiao/", { limit: -1, ordem }).catch(() => null),
        api_get("/colaborador/", { ativo: "S", limit: -1, ordem }).catch(() => null),
    ]);
    (regioes && Array.isArray(regioes.data) ? regioes.data : []).forEach((r) => $("#filtro_regiao_id").append(new Option(r.nome, r.codigo)));
    (vendedores && Array.isArray(vendedores.data) ? vendedores.data : []).forEach((v) => $("#filtro_vendedor_id").append(new Option(v.apelido || v.nome, v.codigo)));
}

$(async function () {
    await carregarListasDosFiltros();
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
    $("#datatable-subregioes-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/subregions/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-subregioes-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/subregiao/" + ids.join(","));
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
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), regiao: textoSelecionado("regiao_id"), vendedor: textoSelecionado("vendedor_id"), ordem: ORDENACAO[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/general/subregions/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
