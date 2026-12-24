import { criarListagem, urlOcorrencia, nomeFornecedor } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesOcorrencia } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Compras > Ocorrências de fornecedor (API /fornecedor_ocorrencia, contrato em api/docs/avaliacao_fornecedores.md).
 * Filtros na tela (busca, situação, tipo e período), filtro avançado, colunas escolhidas, seleção múltipla com
 * "Remover" (tudo ou nada: com alguma encerrada a API responde 409 e nada é excluído), prévia da
 * ocorrência no painel lateral, menu "Mais ações" e exportação.
 */

const TELA = "fornecedor_ocorrencia";
const CHAVE_FILTROS = "fornecedor_ocorrencia_filtros";
const CHAVE_AVANCADO = "fornecedor_ocorrencia_filtro_avancado";
const CAMPOS = { situacao: "#filtro_situacao", tipo: "#filtro_tipo", data_inicio: "#filtro_data_inicio", data_fim: "#filtro_data_fim" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(CAMPOS).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(CAMPOS).forEach((s) => $(s).val(""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(CAMPOS).forEach(([campo, seletor]) => $(seletor).val(salvos[campo] || ""));
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (d) => String(d || "").split("-").reverse().join("/");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.situacao) partes.push(f.situacao === "A" ? "abertas" : "encerradas");
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text().toLowerCase());
    if (f.data_inicio || f.data_fim) partes.push(`de ${f.data_inicio ? dataBr(f.data_inicio) : "início"} a ${f.data_fim ? dataBr(f.data_fim) : "hoje"}`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ocorrência" : "ocorrências"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/fornecedor_ocorrencia/filtros",
        nomeSingular: "ocorrência",
        nomePlural: "ocorrências",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/fornecedor_ocorrencia", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela ? tabela.column(0).checkboxes.selected().count() : 0;
        $("#btnRemoverSelecionados").prop("disabled", qtd === 0);
        $("#qtd_selecionados").text(qtd ? `(${qtd})` : "selecionadas");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (r) => {
                descreverFiltros(r.total);
                $("#aviso_avaliacao_desligada").toggleClass("d-none", r.avaliacao_ativa);
            },
        }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
        atualizarBotaoRemover();
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-ocorrencias").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(Object.values(CAMPOS).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
            recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre a ocorrência
    const painel = criarPainelDetalhe({ chave: TELA, carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-ocorrencias", grid: "#datatable-ocorrencias-lista", tabela: () => tabela,
        abrir: (id) => { location.href = urlOcorrencia(id); },
    });
    ligarAcoesOcorrencia({
        aoMudar: (id) => {
            tabela.ajax.reload(null, false);
            if (painel.atual() === String(id)) painel.abrir(id);
        },
        // "Ocorrências do fornecedor" filtra a própria tela, com todas as situações, tipos e datas
        aoFiltrar: async (r) => {
            filtrosPadrao();
            await filtroAvancado.restaurar({ aplicado: { op: "E", itens: [{ campo: "fornecedor_codigo", operador: "igual", valor: Number(r.fornecedor) }] }, carregado: null });
            recarregar();
            toastr["info"](`Mostrando todas as ocorrências de ${$("<span>").text(nomeFornecedor(r)).html()}.`);
        },
    });

    // Remover selecionadas: tudo ou nada (409 com as encerradas, que precisam ser reabertas antes)
    $("#btnRemoverSelecionados").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: ids.length === 1 ? "Remover a ocorrência?" : `Remover ${ids.length} ocorrências?`,
            html: '<p class="text-left mb-0">A exclusão não pode ser desfeita e a nota do fornecedor é recalculada sem ela. Ocorrências encerradas precisam ser reabertas antes.</p>',
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c62828",
        });
        if (!confirmacao.isConfirmed) return;
        const resultado = await api_requisicao("DELETE", "/fornecedor_ocorrencia/" + ids.join(","));
        if (!resultado.ok) return avisarErroApi(resultado, "Nenhuma ocorrência foi removida");
        toastr["success"](resultado.mensagem || "Ocorrências removidas.", "Sucesso");
        if (painel.aberto() && ids.map(String).includes(painel.atual())) painel.fechar();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = (tabela.order()[0] || []);
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (coluna !== undefined && ordenacao[coluna]) Object.assign(complemento, { ordem: ordenacao[coluna], direcao });
        const url = `${window.base_url || ""}/purchase/supplier_occurrences/exportar/${formato}?${new URLSearchParams({ ...filtros, ...complemento })}`;
        abrirExportacao({ url, formato, tabela, titulo: "Ocorrências de fornecedor" });
    });

    $("#filtro_texto").trigger("focus");
});
