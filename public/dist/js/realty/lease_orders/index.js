import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesOrdem, lembrar, ordem, avisarBloqueados } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Ordens de faturamento > Aluguéis: listagem com filtros na tela (situação, empresa, período de cadastro e
 * mês de referência), filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação, total das
 * ordens e remoção das selecionadas (tudo ou nada; faturada, com títulos, no repasse ou com movimento definitivo não
 * sai: 409). Prévia e faturamento definitivo pelo Mais ações (fase 2); estornos e ajustes da ordem faturada também (02/12/2026).
 */

const TELA = "ordens_locacao";
const CHAVE_FILTROS = "ordens_locacao_filtros";
const CHAVE_AVANCADO = "ordens_locacao_filtro_avancado";
// Como a consulta do desktop abre: em aberto (com a prévia); faturadas e canceladas no seletor
const SITUACAO_PADRAO = "A,P";
const SELETORES = {
    situacao: "#filtro_situacao", filial: "#filtro_filial", inicio: "#filtro_inicio", fim: "#filtro_fim",
    referencia_inicio: "#filtro_referencia_inicio", referencia_fim: "#filtro_referencia_fim",
};
let filtroAvancado = null;

/** "2026-11" -> primeiro ("2026-11-01") ou último dia do mês ("2026-11-30"). */
function diaDoMes(mes, ultimo) {
    if (!/^\d{4}-\d{2}$/.test(mes || "")) return "";
    if (!ultimo) return `${mes}-01`;
    const [ano, m] = mes.split("-").map(Number);
    return `${mes}-${String(new Date(ano, m, 0).getDate()).padStart(2, "0")}`;
}

// Filtros rápidos da barra (sem o avançado), já no formato da API
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    if (filtros.referencia_inicio) filtros.referencia_inicio = diaDoMes(filtros.referencia_inicio, false);
    if (filtros.referencia_fim) filtros.referencia_fim = diaDoMes(filtros.referencia_fim, true);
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
        const salvos = { texto: $("#filtro_texto").val().trim() };
        Object.entries(SELETORES).forEach(([campo, seletor]) => { salvos[campo] = $(seletor).val() || ""; });
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
    $("#filtro_situacao").val(SITUACAO_PADRAO);
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            if (salvos[campo] === undefined) return;
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "situacao" ? SITUACAO_PADRAO : ""));
            } else if ($(seletor).attr("type") === "month") {
                $(seletor).val(/^\d{4}-\d{2}$/.test(valor) ? valor : "");
            } else {
                $(seletor).val(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "");
            }
        });
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros({ total, totalValor }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    partes.push($("#filtro_situacao option:selected").text());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.inicio || f.fim) partes.push(`cadastro ${f.inicio ? `de ${dataBr(f.inicio)}` : ""}${f.fim ? ` até ${dataBr(f.fim)}` : ""}`.trim());
    const ri = $("#filtro_referencia_inicio").val();
    const rf = $("#filtro_referencia_fim").val();
    const mes = (m) => m.split("-").reverse().join("/");
    if (ri || rf) partes.push(`referência ${ri ? `de ${mes(ri)}` : ""}${rf ? ` até ${mes(rf)}` : ""}`.trim());
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "ordem" : "ordens"} · ${partes.join(" · ")}`);
    $("#totais_ordens").html(total ? `<span title="Soma do total das ordens filtradas">Total das ordens: <b class="grid-numero">${moeda(totalValor)}</b></span>` : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/ordem_locacao/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    // Filtro avançado: condições com qualquer campo da ordem (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/ordem_locacao/filtros",
        nomeSingular: "ordem",
        nomePlural: "ordens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ordem_locacao/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "codigo", direcao });
        return `${window.base_url || ""}/realty/lease_orders/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "ordens_locacao", carregar: carregarResumo, desenhar: desenharResumo });
    configurarAcoes({
        depoisDeMudar: (codigo, situacao) => {
            if (situacao === "excluida") {
                if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.fechar();
                if (tabela) tabela.column(0).checkboxes.deselectAll();
            } else if (painel.aberto()) {
                painel.abrir(painel.atual());
            }
            recarregar();
        },
    });
    ligarAcoesOrdem();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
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

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia da ordem: o clique na linha abre o painel lateral; duplo clique ou Enter abre a ordem
    ligarPreviaGrid({
        painel, container: "#datatable-list-ordens", grid: "#datatable-ordens-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/lease_orders/view/" + codigo; },
    });

    $("#datatable-list-ordens").on("change", "#datatable-ordens-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Antes de confirmar a remoção: faturadas não saem (antes, Mais ações > Estornar a ordem); em prévia perdem o movimento da prévia
    $("#btnAbrirRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const faturadas = ids.map(ordem).filter((r) => r && r.situacao === "F");
        if (faturadas.length) {
            return avisarBloqueados(faturadas.map((r) => ({ codigo: r.codigo, nome: `Ordem ${r.codigo}${r.descricao ? ` (${r.descricao})` : ""}`, usos: ["faturada — estorne antes (Mais ações > Estornar a ordem)"] })), "", ids.length);
        }
        const emPrevia = ids.map(ordem).filter((r) => r && r.situacao === "P");
        if (emPrevia.length) {
            const resposta = await Swal.fire({
                icon: "warning",
                title: "Ordens em prévia",
                html: `<p class="text-left mb-0">${emPrevia.length === 1 ? `A ordem ${escapar(emPrevia[0].codigo)} está` : `${emPrevia.length} ordens estão`} em prévia: o movimento gerado na prévia também será apagado.</p>`,
                showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
            });
            if (!resposta.isConfirmed) return;
        }
        $("#modalDelete").modal("show");
    });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;

        // Tudo ou nada: se alguma selecionada estiver faturada, com títulos ou no repasse, a API não exclui nenhuma e responde 409
        const resultado = ids.length === 1
            ? await api_requisicao("DELETE", "/ordem_locacao/" + encodeURIComponent(ids[0]))
            : await api_requisicao("DELETE", "/ordem_locacao/", { ids: ids.map(Number) });
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"]((resultado.dados && resultado.dados.message) || "Ordens removidas.", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto()) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as ordens com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
