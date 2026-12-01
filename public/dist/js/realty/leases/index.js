import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesLocacao, lembrar } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Contratos de locação: listagem com filtros na tela, filtro avançado, colunas escolhidas, prévia
 * lateral, menu "Mais ações", exportação e remoção dos selecionados (tudo ou nada; contrato com Res Sperata ou extras
 * faturados, ou com movimento definitivo, não é removido: o caminho é cancelar).
 */

const TELA = "locacoes";
const CHAVE_FILTROS = "locacoes_filtros";
const CHAVE_AVANCADO = "locacoes_filtro_avancado";
const ROTULOS = {
    situacao: { A: "Ativos", I: "Inativos", C: "Cancelados" },
    aprovacao: { S: "Aprovados", N: "Aprovação pendente" },
    vigencia: { vigente: "Vigentes", a_vencer: "Vencem em até 90 dias", vencida: "Vigência vencida" },
};
const SELETORES = { filial: "#filtro_filial", situacao: "#filtro_situacao", aprovacao: "#filtro_aprovacao", vigencia: "#filtro_vigencia" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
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

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            // Valor que deixou de existir (ex.: empresa não liberada) volta para "Todos"
            $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : "");
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    ["situacao", "aprovacao", "vigencia"].forEach((c) => { if (f[c]) partes.push(ROTULOS[c][f[c]]); });
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "contrato" : "contratos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/locacao/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: contratos que não podem ser removidos, com o motivo. */
function avisarBloqueados(dados, mensagem, qtdSelecionados) {
    const bloqueios = (dados && (dados.bloqueios || dados.bloqueados)) || [];
    if (!bloqueios.length) return Swal.fire({ icon: "warning", title: "Nenhum contrato foi removido", html: escapar(mensagem || "") });
    const itens = bloqueios.map((b) => `<li><b>Contrato ${escapar(b.numero ?? b.codigo ?? b.nome)}</b>: ${escapar(b.motivo || (Array.isArray(b.usos) ? b.usos.join(", ") : ""))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum contrato foi removido",
        html: `<p class="text-left">${bloqueios.length === qtdSelecionados ? "Os contratos selecionados não podem ser removidos" : `${bloqueios.length} dos ${qtdSelecionados} contratos selecionados não podem ser removidos`}:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses contratos e remova os demais, ou cancele-os pelo menu "Mais ações".</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    // Filtro avançado: condições com qualquer campo do contrato (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/locacao/filtros",
        nomeSingular: "contrato",
        nomePlural: "contratos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/locacao/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();
    configurarAcoes({ depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); } });
    ligarAcoesLocacao();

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

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.values(SELETORES).forEach((s) => $(s).val(""));
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do contrato: o clique na linha abre o painel lateral; duplo clique ou Enter abre o contrato
    const painel = criarPainelDetalhe({ chave: "locacoes", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-leases", grid: "#datatable-locacoes-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/leases/view/" + codigo; },
    });

    $("#datatable-list-leases").on("change", "#datatable-locacoes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().map(Number);
        if (!ids.length) return;

        // Tudo ou nada: se algum selecionado não puder ser excluído, a API não exclui nenhum e responde 409 com o motivo
        const resultado = await api_requisicao("DELETE", "/locacao/", { ids });
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarBloqueados(resultado.dados, resultado.mensagem, ids.length);
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"]((resultado.dados && resultado.dados.message) || "Contrato(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto()) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os contratos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/realty/leases/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
