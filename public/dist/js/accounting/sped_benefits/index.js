import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil e Escrita > SPED > Indicador de benefício: listagem dos códigos de ajuste com o indicador de benefício
 * (NT 2026.001). Busca, UF, tipo do ajuste e indicador; filtro avançado, colunas, exportação e remoção dos
 * selecionados (tudo ou nada; a API confere a 692.04). Sem a tabela no banco a API responde 409 e a tela mostra o aviso.
 */

const TELA = "contabil_sped_beneficio";
const CHAVE_FILTROS = "contabil_sped_beneficio_filtros";
const CHAVE_AVANCADO = "contabil_sped_beneficio_filtro_avancado";
const TIPOS = { A: "ajustes da apuração", D: "ajustes do documento" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_uf").val()) f.uf = $("#filtro_uf").val();
    if (TIPOS[$("#filtro_tipo").val()]) f.tipo = $("#filtro_tipo").val();
    if ($("#filtro_indicador").val() !== "") f.indicador = $("#filtro_indicador").val();
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    if (salvos.uf && $(`#filtro_uf option[value="${salvos.uf}"]`).length) $("#filtro_uf").val(salvos.uf);
    $("#filtro_tipo").val(TIPOS[salvos.tipo] ? salvos.tipo : "");
    if (salvos.indicador !== undefined && $(`#filtro_indicador option[value="${salvos.indicador}"]`).length) $("#filtro_indicador").val(salvos.indicador);
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.uf) partes.push(`UF ${f.uf}`);
    if (f.tipo) partes.push(TIPOS[f.tipo]);
    if (f.indicador !== undefined) partes.push(`indicador ${f.indicador}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "código" : "códigos"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
    $("#aviso_tabela").addClass("d-none");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_sped_beneficio/opcoes").catch(() => null);
    (opcoes && Array.isArray(opcoes.ufs) ? opcoes.ufs : []).forEach((uf) => $("#filtro_uf").append($("<option>").val(uf).text(uf)));
    (opcoes && Array.isArray(opcoes.indicadores) ? opcoes.indicadores : [])
        .forEach((i) => $("#filtro_indicador").append($("<option>").val(i.valor).text(i.texto.length > 60 ? `${i.texto.slice(0, 57)}…` : i.texto).attr("title", i.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_sped_beneficio/filtros",
        nomeSingular: "código",
        nomePlural: "códigos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_sped_beneficio/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnRemover").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };
    // 409 sem a tabela no banco (ou outro erro): o aviso fica acima da grid
    const aoErro = (r) => {
        const texto = r.status === 409 || r.status === 403 ? r.mensagem : "Não foi possível carregar os códigos de ajuste. Tente novamente.";
        $("#aviso_tabela").removeClass("d-none").html(r.status === 403 ? texto : $("<div>").text(texto).html());
        $("#resumo_filtros").text("");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, aoErro, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-beneficio").on("change", "#datatable-beneficio-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    $("#datatable-list-beneficio").on("click", "#datatable-beneficio-lista tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, li").length || $(this).hasClass("child")) return;
        const codigo = tabela.row(this).data()?.[0];
        if (codigo) location.href = `${window.base_url || ""}/accounting/sped_benefits/view/${encodeURIComponent(codigo)}`;
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $("#filtro_uf, #filtro_tipo, #filtro_indicador").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_uf, #filtro_tipo, #filtro_indicador").val("");
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    $("#btnRemover").on("click", async () => {
        const codigos = selecionados();
        if (!codigos.length) return;
        const confirmar = await Swal.fire({
            icon: "warning",
            title: codigos.length === 1 ? `Remover o código ${codigos[0]}?` : `Remover os ${codigos.length} códigos selecionados?`,
            text: "Os ajustes com esses códigos passam a ir no SPED Fiscal com o indicador 0 (não compõe o cálculo).",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
        });
        if (!confirmar.isConfirmed) return;
        const resultado = await api_requisicao("DELETE", "/contabil_sped_beneficio/" + codigos.map(encodeURIComponent).join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "cod_aj", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/sped_benefits/exportar/${formato}?${params}`, formato, tabela, titulo: "Indicador de benefício" });
    });

    $("#filtro_texto").trigger("focus");
});
