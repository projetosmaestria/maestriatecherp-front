import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "clientes_filtros";
const SELECTS = ["#filtro_tipo", "#filtro_estado", "#filtro_vendedor_id", "#filtro_rede_grupo_id"];

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val(),
        estado: $("#filtro_estado").val(),
        vendedor_id: $("#filtro_vendedor_id").val() || "",
        rede_grupo_id: $("#filtro_rede_grupo_id").val() || "",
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
        $("#filtro_tipo").val(salvos.tipo || "");
        $("#filtro_estado").val(salvos.estado || "");
        if (!$("#filtro_vendedor_id").prop("disabled")) $("#filtro_vendedor_id").val(salvos.vendedor_id || "");
        $("#filtro_rede_grupo_id").val(salvos.rede_grupo_id || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
        // Opção que não existe mais na lista volta para "Todos"
        SELECTS.forEach((s) => { if ($(s).val() === null) $(s).val(""); });
    } catch (e) { /* armazenamento indisponível */ }
}

function textoSelecionado(seletor) {
    return $(seletor).val() ? $(`${seletor} option:selected`).text() : "";
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.tipo) partes.push(f.tipo === "F" ? "pessoas físicas" : "pessoas jurídicas");
    if (f.estado) partes.push(f.estado);
    if (f.vendedor_id) partes.push(`vendedor ${textoSelecionado("#filtro_vendedor_id")}`);
    if ($("#filtro_vendedor_id").prop("disabled")) partes.push("minha carteira");
    if (f.rede_grupo_id) partes.push(`rede ${textoSelecionado("#filtro_rede_grupo_id")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "cliente" : "clientes";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarListasDosFiltros() {
    const [vendedores, redes] = await Promise.all([
        $("#filtro_vendedor_id").prop("disabled") ? null : api_get("/colaborador/", { ativo: "S", limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/rede_grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
    ]);
    (vendedores && Array.isArray(vendedores.data) ? vendedores.data : [])
        .forEach((v) => $("#filtro_vendedor_id").append(new Option(v.apelido || v.nome, v.codigo)));
    (redes && Array.isArray(redes.data) ? redes.data : [])
        .forEach((r) => $("#filtro_rede_grupo_id").append(new Option(r.nome, r.codigo)));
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
    $([...SELECTS, "#filtro_ativo"].join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $(SELECTS.join(", ")).val("");
        $("#filtro_ativo").val("S");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o cliente; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-clientes-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/clients/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-clientes-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/cliente/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](ids.length === 1 ? "Cliente removido." : "Clientes removidos.", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os clientes com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({
            ...lerFiltros(),
            vendedor: textoSelecionado("#filtro_vendedor_id"),
            rede: textoSelecionado("#filtro_rede_grupo_id"),
            ordem: ORDENACAO[coluna] || "codigo",
            direcao,
        });
        const url = `${window.base_url || ""}/general/clients/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
