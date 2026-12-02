import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesHistorico, lembrar } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Histórico de locações: listagem com filtros na tela (tipo, período do registro, locação, empresa),
 * filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação e remoção dos selecionados (tudo
 * ou nada: os automáticos não são removidos).
 */

const TELA = "historico_locacao";
const CHAVE_FILTROS = "historico_locacao_filtros";
const CHAVE_AVANCADO = "historico_locacao_filtro_avancado";
const SELETORES = { tipo: "#filtro_tipo", inicio: "#filtro_inicio", fim: "#filtro_fim", locacao: "#filtro_locacao", filial: "#filtro_filial" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    if (filtros.locacao && !(Number(filtros.locacao) > 0)) delete filtros.locacao;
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
    Object.values(SELETORES).forEach((s) => $(s).val(""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) {
            $("#filtro_texto").val(salvos.texto || "");
            Object.entries(SELETORES).forEach(([campo, seletor]) => {
                const valor = String(salvos[campo] || "");
                if ($(seletor).is("select")) {
                    // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                    $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : "");
                } else if (campo === "locacao") {
                    $(seletor).val(/^\d+$/.test(valor) ? valor : "");
                } else {
                    $(seletor).val(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "");
                }
            });
        }
    } catch (e) { /* armazenamento indisponível */ }
    // Aberta já filtrada por uma locação (?locacao= de outra tela): vale sobre o que estava salvo
    const locacao = String($(".tela").data("locacao") || "");
    if (/^\d+$/.test(locacao)) {
        filtrosPadrao();
        $("#filtro_locacao").val(locacao);
    }
}

const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros({ total, manuais }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo) partes.push(f.tipo === "M" ? "só manuais" : "só automáticos");
    if (f.inicio || f.fim) partes.push(`registrado ${f.inicio ? `de ${dataBr(f.inicio)}` : ""}${f.fim ? ` até ${dataBr(f.fim)}` : ""}`.trim());
    if (f.locacao) partes.push(`locação ${f.locacao}`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "registro" : "registros"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    $("#totais_historico").text(total ? `${manuais.toLocaleString("pt-BR")} ${manuais === 1 ? "observação manual" : "observações manuais"} neste filtro` : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/locacao_historico/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: registros automáticos entre os selecionados. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum registro foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum registro foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os registros selecionados não podem" : `${bloqueados.length} dos ${qtdSelecionados} registros selecionados não podem`} ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Os registros automáticos são gerados pelo sistema e ficam no histórico do contrato. Desmarque esses registros e remova as observações manuais.</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    // Filtro avançado: condições com qualquer campo do registro e da locação (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/locacao_historico/filtros",
        nomeSingular: "registro",
        nomePlural: "registros",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/locacao_historico/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();
    guardarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "data", direcao });
        return `${window.base_url || ""}/realty/lease_history/exportar/${formato}?${params}`;
    };

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    // Mais ações > Ver todo o histórico desta locação: filtra a própria listagem
    // (o painel é criado mais abaixo; a função só roda depois, ao clicar no item)
    configurarAcoes({
        filtrar: (numero) => {
            filtrosPadrao();
            $("#filtro_locacao").val(numero);
            guardarFiltros();
            if (painel.aberto()) painel.fechar();
            tabela.ajax.reload();
            $("#filtro_locacao")[0].scrollIntoView({ block: "center", behavior: "smooth" });
        },
    });
    ligarAcoesHistorico();

    let temporizador = null;
    $("#filtro_texto, #filtro_locacao").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $("#filtro_tipo, #filtro_inicio, #filtro_fim, #filtro_filial").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do registro: o clique na linha abre o painel lateral; duplo clique ou Enter abre o registro
    const painel = criarPainelDetalhe({ chave: "historico_locacao", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-historico", grid: "#datatable-historico-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/lease_history/view/" + codigo; },
    });

    $("#datatable-list-historico").on("change", "#datatable-historico-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnAbrirRemover").on("click", () => { if (selecionados().length) $("#modalDelete").modal("show"); });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // Tudo ou nada: se algum selecionado for automático, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/locacao_historico/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto()) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todo o histórico com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
