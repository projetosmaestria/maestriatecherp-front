import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Pagamentos > Solicitação de viagem (SolicitacaoViagem do desktop): busca, situação (Aguardando por
 * padrão, como o desktop), empresa, período de saída, adiantamento, veículo e "só as minhas", mais o filtro avançado,
 * as colunas, a prévia, o menu Mais ações (alterar, aprovar, rejeitar, voltar para Aguardando, excluir), a exclusão em
 * lote e a exportação (no lugar do relatório do desktop).
 */

const CHAVE_FILTROS = "viagens_filtros";
const CHAVE_AVANCADO = "viagens_filtro_avancado";
const CAMPOS = ["status", "empresa", "saida_de", "saida_ate", "adiantamento", "veiculo", "visao"];
const PADRAO = () => ({ texto: "", status: "AGUARDANDO", empresa: "", saida_de: "", saida_ate: "", adiantamento: "", veiculo: "", visao: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        $(`#filtro_${c}`).val(f[c] ?? "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

function mostrarResumo(total, resumo) {
    const partes = [plural(total, "solicitação", "solicitações")];
    if (resumo) {
        const atalho = (status, qtd, texto, cor) => (qtd ? `<a href="#" class="text-${cor} font-weight-bold" data-atalho-status="${status}">${qtd} ${texto}</a>` : "");
        partes.push(...[
            atalho("AGUARDANDO", resumo.aguardando, resumo.aguardando === 1 ? "aguardando" : "aguardando", "warning"),
            atalho("APROVADA", resumo.aprovada, resumo.aprovada === 1 ? "aprovada" : "aprovadas", "success"),
            atalho("REJEITADA", resumo.rejeitada, resumo.rejeitada === 1 ? "rejeitada" : "rejeitadas", "danger"),
        ].filter(Boolean));
        if (resumo.valor) partes.push(`Despesas ${moeda(resumo.valor)}`);
    }
    $("#resumo_filtros").html(partes.join(" · "));
}

$(async function () {
    // Mensagem da gravação feita no cadastro
    try {
        const aviso = sessionStorage.getItem("viagem_aviso");
        if (aviso) { sessionStorage.removeItem("viagem_aviso"); toastr["success"](aviso, "Sucesso"); }
    } catch (e) { /* sem armazenamento */ }

    // Empresas para o filtro; "só as minhas" para quem vê as de todos (201.01 ou 201.02)
    await api_get("/solicitacao_viagem/opcoes").then((r) => {
        ((r && r.empresas) || []).forEach((e) => $("#filtro_empresa").append(`<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome}`)}</option>`));
        if (r && r.pode && r.pode.ver_todas) $("#grupo_visao").removeClass("d-none");
    }).catch(() => {});
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "codigo";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "solicitacoes_viagem",
        catalogo: "/solicitacao_viagem/filtros",
        nomeSingular: "solicitação de viagem",
        nomePlural: "solicitações de viagem",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/solicitacao_viagem/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("solicitacoes_viagem")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnExcluirSelecionados").toggleClass("d-none", qtd === 0).find("span").text(`Excluir (${qtd})`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "solicitacoes_viagem", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-viagens-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => {
        const r = registros.get(String(codigo));
        const editar = r && r.status === "AGUARDANDO" && !avisoPermissao("solicitar");
        location.href = `${window.base_url || ""}/financial/travel_requests/${editar ? "edit" : "view"}/${codigo}`;
    };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-viagens-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), aoConcluir: aposAcao });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    CAMPOS.forEach((c) => $(`#filtro_${c}`).on("change", recarregar));
    $("#resumo_filtros").on("click", "[data-atalho-status]", function (e) {
        e.preventDefault();
        $("#filtro_status").val($(this).data("atalho-status")).trigger("change");
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        $("#filtro_status").trigger("change");
        $("#filtro_texto").trigger("focus");
    });

    // Exclusão das selecionadas (tudo ou nada)
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const descricao = ids.length === 1 ? `a solicitação ${ids[0]}` : `as ${ids.length} solicitações selecionadas`;
        if (ids.length && (await excluir(ids, descricao))) aposAcao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = { empresa_texto: filtros.empresa ? $("#filtro_empresa option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/travel_requests/exportar/${formato}?${params}`, formato, tabela, titulo: "Solicitações de viagem" });
    });

    $("#filtro_texto").trigger("focus");
});
