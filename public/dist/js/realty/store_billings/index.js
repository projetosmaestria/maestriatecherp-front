import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesFaturamento, lembrar, lancamento } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Faturamento de loja: listagem com filtros na tela (situação, período da data de referência, empresa),
 * filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação, totais do faturamento informado
 * e do valor calculado e remoção dos selecionados (tudo ou nada; em prévia ou faturado não é removido; em aberto já
 * numa ordem de aluguel pede confirmação).
 */

const TELA = "faturamento_loja";
const CHAVE_FILTROS = "faturamento_loja_filtros";
const CHAVE_AVANCADO = "faturamento_loja_filtro_avancado";
// Como a consulta do desktop abre: em aberto (com a prévia) e faturados
const SITUACAO_PADRAO = "A,P,F";
const SELETORES = { situacao: "#filtro_situacao", inicio: "#filtro_inicio", fim: "#filtro_fim", filial: "#filtro_filial" };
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), situacao: $("#filtro_situacao").val() }));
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
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "situacao" ? SITUACAO_PADRAO : ""));
            } else {
                $(seletor).val(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "");
            }
        });
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros({ total, faturamento, calculado }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    partes.push($("#filtro_situacao option:selected").text());
    if (f.inicio || f.fim) partes.push(`referência ${f.inicio ? `de ${dataBr(f.inicio)}` : ""}${f.fim ? ` até ${dataBr(f.fim)}` : ""}`.trim());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "lançamento" : "lançamentos"} · ${partes.join(" · ")}`);
    $("#totais_faturamento").html(total
        ? `<span class="mr-3" title="Soma do faturamento informado pelas lojas">Faturamento informado: <b class="grid-numero">${moeda(faturamento)}</b></span><span class="mr-3" title="Soma do que passou do mínimo e é cobrado com o aluguel">Valor calculado: <b class="grid-numero">${moeda(calculado)}</b></span>`
        : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/locacao_faturloja/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: lançamentos em prévia ou faturados. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum lançamento foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum lançamento foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os lançamentos selecionados não podem" : `${bloqueados.length} dos ${qtdSelecionados} lançamentos selecionados não podem`} ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses lançamentos e remova os demais. Para remover um lançamento em prévia, exclua ou cancele antes a prévia da ordem de aluguel.</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    // Filtro avançado: condições com qualquer campo do faturamento e da locação (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/locacao_faturloja/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/locacao_faturloja/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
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
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "data_refer", direcao });
        return `${window.base_url || ""}/realty/store_billings/exportar/${formato}?${params}`;
    };

    configurarAcoes({ depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); } });
    ligarAcoesFaturamento();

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
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do lançamento: o clique na linha abre o painel lateral; duplo clique ou Enter abre o lançamento
    const painel = criarPainelDetalhe({ chave: "faturamento_loja", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-faturamento", grid: "#datatable-faturamento-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/store_billings/view/" + codigo; },
    });

    $("#datatable-list-faturamento").on("change", "#datatable-faturamento-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Antes de confirmar a remoção: avisa os em aberto que já estão numa ordem de aluguel (saem dela)
    $("#btnAbrirRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const naOrdem = ids.map(lancamento).filter((r) => r && r.situacao === "A" && Number(r.ordem) > 0);
        if (naOrdem.length) {
            const itens = naOrdem.map((r) => `<li>Lançamento ${escapar(r.codigo)} (${escapar(r.imovel_nome || `imóvel ${r.imovel}`)}, locação ${escapar(r.locacao)}): ordem nº ${escapar(r.ordem)}</li>`).join("");
            const resposta = await Swal.fire({
                icon: "warning",
                title: "Lançamentos já numa ordem de aluguel",
                html: `<p class="text-left">${naOrdem.length === 1 ? "Este lançamento em aberto já está" : `${naOrdem.length} lançamentos em aberto já estão`} numa ordem de aluguel e ${naOrdem.length === 1 ? "sairá" : "sairão"} dela:</p>
                    <ul class="text-left small mb-0" style="max-height:200px;overflow:auto">${itens}</ul>`,
                showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
            });
            if (!resposta.isConfirmed) return;
        }
        $("#modalDelete").modal("show");
    });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // Tudo ou nada: se algum selecionado estiver em prévia ou faturado, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/locacao_faturloja/" + ids);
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

    // Exporta todos os lançamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
