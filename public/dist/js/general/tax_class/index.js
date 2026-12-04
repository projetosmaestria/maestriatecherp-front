import { criarListagem } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const TELA = "classificacoes_fiscais";
// Mesmas chaves que abrirTelaFiltrada() usa para abrir esta tela já filtrada (helpers/acoes_registro.js)
const CHAVE_FILTROS = "classificacoes_fiscais_filtros";
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const PADRAO = { texto: "", uso: "S" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        uso: $("#filtro_uso").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_uso").val(f.uso ?? "S");
    if ($("#filtro_uso").val() === null) $("#filtro_uso").val("S");
    $("#filtro_uso").trigger("change.segmentos");
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.uso === "S") partes.push("usadas por produtos");
    if (f.uso === "N") partes.push("sem produtos");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "classificação fiscal" : "classificações fiscais";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Classificações em uso (409 da API): nenhuma das selecionadas foi removida. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhuma das selecionadas foi removida. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Classificação usada por produto, grade ou regra fiscal não pode ser removida: troque a classificação desses cadastros antes, ou desmarque-a e remova as demais.</p>`;
    return Swal.fire({ icon: "warning", title: "Classificação fiscal em uso", html, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    aplicarFiltros({ ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) });

    // Filtro avançado: condições com qualquer campo (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/class_fiscal/filtros",
        nomeSingular: "classificação",
        nomePlural: "classificações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/class_fiscal/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        // Filtro que olha o uso por produtos: o "Uso" da barra passa a "Todas", senão esconderia o resultado
        aoAplicar: (definicao) => {
            if (definicao && /"campo":"produtos/.test(JSON.stringify(definicao)) && $("#filtro_uso").val() !== "") {
                $("#filtro_uso").val("").trigger("change");
                return;
            }
            recarregar();
        },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    ligarAcoes();

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_uso").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a classificação; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-classificacoes").on("click", "#datatable-classificacoes-lista tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control, .dropdown-menu, tr.child").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/tax_class/view/" + dados[0];
    });

    $("#datatable-list-classificacoes").on("change", "#datatable-classificacoes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se alguma selecionada estiver em uso, a API não remove nenhuma e responde 409 com onde é usada
        const resultado = await api_requisicao("DELETE", "/class_fiscal/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }

        toastr["success"](resultado.mensagem || "Classificação(ões) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as classificações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const total = tabela.page.info().recordsDisplay;
        if (formato === "pdf" && total > 3000) {
            Swal.fire({ icon: "info", title: "Relatório grande para PDF", text: `São ${total.toLocaleString("pt-BR")} classificações. O PDF aceita até 3.000: refine a busca ou exporte em XLSX/CSV.`, confirmButtonColor: "#06afa8" });
            return;
        }
        const f = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "ncm", direcao });
        const url = `${window.base_url || ""}/general/tax_class/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
