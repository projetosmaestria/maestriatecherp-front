import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Contábil e Escrita > SPED > Créditos de ICMS, ICMS ST e IPI: listagem das regras (u_cadastroParamCreditosSped.pas do
 * desktop). Busca, empresa, créditos (ICMS, ST, IPI) e a conferência com a transação; filtro avançado, colunas,
 * exportação e remoção das selecionadas (tudo ou nada; a API confere a 692.04).
 */

const TELA = "contabil_sped_creditos";
const CHAVE_FILTROS = "contabil_sped_creditos_filtros";
const CHAVE_AVANCADO = "contabil_sped_creditos_filtro_avancado";
const SN = { S: true, N: true };
const SELECTS = { creditar_icms: "#filtro_icms", creditar_icmsst: "#filtro_icmsst", creditar_ipi: "#filtro_ipi", fora_da_transacao: "#filtro_fora" };
const NOMES = { creditar_icms: "ICMS", creditar_icmsst: "ICMS ST", creditar_ipi: "IPI" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") f.filial = $("#filtro_filial").val();
    Object.entries(SELECTS).forEach(([campo, sel]) => { if (SN[$(sel).val()]) f[campo] = $(sel).val(); });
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
    if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
    Object.entries(SELECTS).forEach(([campo, sel]) => $(sel).val(SN[salvos[campo]] ? salvos[campo] : ""));
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    Object.keys(NOMES).forEach((campo) => { if (f[campo]) partes.push(`${f[campo] === "S" ? "creditam" : "não creditam"} o ${NOMES[campo]}`); });
    if (f.fora_da_transacao) partes.push(f.fora_da_transacao === "S" ? "fora da transação" : "conferem com a transação");
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "regra" : "regras"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_sped_creditos/opcoes").catch(() => null);
    const empresas = opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_sped_creditos/filtros",
        nomeSingular: "regra",
        nomePlural: "regras",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_sped_creditos/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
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
        $("#btnRemover").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-creditos").on("change", "#datatable-creditos-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Clique na linha abre a regra (caixa de seleção, botões e o "+" do celular ficam de fora)
    $("#datatable-list-creditos").on("click", "#datatable-creditos-lista tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, li").length || $(this).hasClass("child")) return;
        const codigo = tabela.row(this).data()?.[0];
        if (codigo !== undefined) location.href = `${window.base_url || ""}/accounting/sped_credits/view/${encodeURIComponent(codigo)}`;
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(["#filtro_filial", ...Object.values(SELECTS)].join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $(["#filtro_filial", ...Object.values(SELECTS)].join(", ")).val("");
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Remoção tudo ou nada: a API devolve o motivo (403 com o caminho da permissão, 404 se alguma não existe mais)
    $("#btnRemover").on("click", async () => {
        const codigos = selecionados();
        if (!codigos.length) return;
        const confirmar = await Swal.fire({
            icon: "warning",
            title: codigos.length === 1 ? "Remover a regra selecionada?" : `Remover as ${codigos.length} regras selecionadas?`,
            text: "As notas de entrada dessas combinações passam a creditar o ICMS, o ICMS ST e o IPI no SPED Fiscal.",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
        });
        if (!confirmar.isConfirmed) return;
        const resultado = await api_requisicao("DELETE", "/contabil_sped_creditos/" + codigos.map(encodeURIComponent).join(","));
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
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "transacao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/sped_credits/exportar/${formato}?${params}`, formato, tabela, titulo: "Créditos de ICMS, ICMS ST e IPI" });
    });

    $("#filtro_texto").trigger("focus");
});
