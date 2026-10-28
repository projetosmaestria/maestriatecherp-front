import { criarListagem, ORDENACAO, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "produtos_filtros";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { grupo: "", subgrupo: "", marca: "", tipo: "", ativo: "S" };
const verInativos = () => $(".tela").data("ver-inativos") !== 0;

function lerFiltros() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
    // Sem a permissão "Ver produtos inativos" (009.10) a lista mostra só os ativos
    if (!verInativos()) filtros.ativo = "S";
    return filtros;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

function aplicar(campo, valor, padrao) {
    $("#filtro_" + campo).val(valor ?? padrao);
    // Opção que não existe mais na lista volta ao padrão
    if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
}

const opcoes = (lista, rotulo) => lista.map((r) => `<option value="${r.codigo}">${escapar(rotulo(r))}</option>`).join("");

async function carregarSubgrupos(grupo, selecionado = "") {
    const $sub = $("#filtro_subgrupo").html('<option value="">Todos</option>').prop("disabled", !grupo);
    if (!grupo) return;
    const resposta = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    $sub.append(opcoes(resposta && Array.isArray(resposta.data) ? resposta.data : [], (s) => s.descricao));
    aplicar("subgrupo", selecionado, "");
}

async function carregarListas(salvos) {
    const [grupos, marcas] = await Promise.all([
        api_get("/grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/marca/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null),
    ]);
    $("#filtro_grupo").append(opcoes(grupos && Array.isArray(grupos.data) ? grupos.data : [], (g) => g.nome));
    $("#filtro_marca").append(opcoes(marcas && Array.isArray(marcas.data) ? marcas.data : [], (m) => m.descricao));
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    ["grupo", "marca", "tipo", "ativo"].forEach((campo) => aplicar(campo, salvos[campo], FILTROS[campo]));
    await carregarSubgrupos($("#filtro_grupo").val(), salvos.subgrupo);
}

const textoOpcao = (campo) => $(`#filtro_${campo} option:selected`).text();

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    ["grupo", "subgrupo", "marca", "tipo"].forEach((campo) => { if (f[campo] !== "") partes.push(textoOpcao(campo).toLowerCase()); });
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "produto" : "produtos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    await carregarListas(lerSalvos());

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
    $("#filtro_grupo").on("change", async () => {
        await carregarSubgrupos($("#filtro_grupo").val());
        recarregar();
    });
    ["subgrupo", "marca", "tipo", "ativo"].forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", async () => {
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        await carregarSubgrupos("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o registro; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-produtos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/products/view/" + dados[0];
    });

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };
    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-produtos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        const resultado = await api_requisicao("DELETE", "/produto/" + ids.join(","));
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
        const filtros = lerFiltros();
        const nomes = {};
        ["grupo", "subgrupo", "marca"].forEach((campo) => { if (filtros[campo] !== "") nomes[campo + "_nome"] = textoOpcao(campo); });
        const params = new URLSearchParams({ ...filtros, ...nomes, ordem: ORDENACAO[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/products/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
