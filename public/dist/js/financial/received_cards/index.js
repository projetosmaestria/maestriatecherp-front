import { criarListagem, registros, codigoDaLinha } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { criarPrevia } from "./utils/detalhe.js";
import { criarSelecao } from "./utils/selecao.js";
import { abrirConciliacao } from "./utils/conciliacao.js";
import { abrirNovo } from "./utils/novo.js";
import { api_get } from "../../helpers/api/get.js";
import { moeda, escapar } from "../../helpers/acoes_registro.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Financeiro > Cartões recebidos (Cartoes.pas do desktop) nas duas entradas do menu:
 *   - Movimento (159): consulta com os filtros do desktop (conta, cartão, empresa, conciliado, antecipação, busca,
 *     período por lançamento/crédito/conciliação e valor), o filtro avançado, as colunas, os totais e a exportação;
 *   - Conciliar (158): a mesma grid só com os lançamentos em aberto, a seleção entre as páginas, os totais dos
 *     selecionados e a janela de conciliação.
 * Nas duas: Novo lançamento à mão, a prévia (clique na linha: dados, títulos de origem e histórico) e o menu de cada
 * lançamento (estorno, NSU, autorização, cartão, excluir).
 */

const MODO = $(".tela").data("modo") === "conciliar" ? "conciliar" : "movimento";
const CONCILIANDO = MODO === "conciliar";
const CHAVE_FILTROS = `cartoes_recebidos_${MODO}_filtros`;
const CHAVE_AVANCADO = `cartoes_recebidos_${MODO}_filtro_avancado`;
let opcoes = { contas: [], empresas: [], hoje: "", mes: { inicio: "", fim: "" }, limites: { itens: 500, parcelas: 99, identificacao: 20, historico: 250 }, usar_titulo_original: false };
let filtroAvancado = null;

// Abre nos lançamentos em aberto, sem antecipação, lançados no mês (como o desktop)
const PADRAO = () => ({
    texto: "", conta: "", cartao: "", empresa: "", situacao: "abertos", antecipacao: "sem",
    periodo: "lancamento", inicial: opcoes.mes.inicio, final: opcoes.mes.fim, valor_inicial: "", valor_final: "",
});

function valorDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.]/g, "");
    if (!limpo) return "";
    const n = parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
    return n > 0 ? String(Math.round(n * 100) / 100) : "";
}
const valorTexto = (v) => (v === "" || v === undefined ? "" : (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** Estado dos campos da tela (o que é guardado na sessão). */
function lerCampos() {
    const f = {};
    ["texto", "conta", "cartao", "empresa", "situacao", "antecipacao", "periodo", "inicial", "final"].forEach((c) => { f[c] = String($(`#filtro_${c}`).val() || "").trim(); });
    f.valor_inicial = valorDigitado($("#filtro_valor_inicial").val());
    f.valor_final = valorDigitado($("#filtro_valor_final").val());
    if (CONCILIANDO) f.situacao = "abertos";
    return f;
}

/** Filtros no formato da API (período vira <campo>_inicial/<campo>_final). */
function lerFiltrosRapidos() {
    const { periodo, inicial, final, ...f } = lerCampos();
    if (inicial) f[`${periodo}_inicial`] = inicial;
    if (final) f[`${periodo}_final`] = final;
    return f;
}
function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

/** Cartões do filtro: os da conta escolhida ou de todas. */
function preencherCartoes(conta, cartao = "") {
    const contas = opcoes.contas.filter((c) => !conta || String(c.codigo) === String(conta));
    $("#filtro_cartao").html('<option value="">Todos os cartões</option>' + contas.map((c) => (conta ? "" : `<optgroup label="${escapar(c.nome)}">`)
        + c.cartoes.map((ca) => `<option value="${ca.codigo}">${escapar(ca.nome)}</option>`).join("") + (conta ? "" : "</optgroup>")).join(""));
    $("#filtro_cartao").val(cartao);
    if ($("#filtro_cartao").val() === null) $("#filtro_cartao").val("");
}

function aplicarCampos(f) {
    ["texto", "situacao", "antecipacao", "periodo", "inicial", "final", "empresa", "conta"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] ?? "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val(PADRAO()[c]);
    });
    if (CONCILIANDO) $("#filtro_situacao").val("abertos");
    preencherCartoes($("#filtro_conta").val(), f.cartao);
    $("#filtro_valor_inicial").val(valorTexto(f.valor_inicial));
    $("#filtro_valor_final").val(valorTexto(f.valor_final));
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerCampos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function mostrarTotais(prefixo, t) {
    $(`#${prefixo}_qtd`).text(Number(t.quantidade || 0).toLocaleString("pt-BR"));
    $(`#${prefixo}_bruto`).text(moeda(t.bruto));
    $(`#${prefixo}_taxa`).text(moeda(t.taxa));
    $(`#${prefixo}_liquido`).text(moeda(t.liquido));
}

async function carregarOpcoes() {
    const r = await api_get("/cartoes_recebidos/opcoes", {}).catch(() => null);
    if (!r || typeof r === "string") {
        toastr["error"]("Não foi possível carregar as contas e os cartões. Recarregue a página.");
        return;
    }
    opcoes = r;
    $("#filtro_conta").append(opcoes.contas.map((c) => `<option value="${c.codigo}">${c.codigo} - ${escapar(c.nome)}</option>`).join(""));
    $("#filtro_empresa").append(opcoes.empresas.map((e) => `<option value="${e.filial}">${e.filial} - ${escapar(e.nome)}</option>`).join(""));
}

$(async function () {
    await carregarOpcoes();
    aplicarCampos({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    // Seleção (só na conciliação): caixas da página, totais e o botão Conciliar
    const selecao = CONCILIANDO ? criarSelecao({
        limite: opcoes.limites.itens,
        aoMudar: () => {
            const t = selecao.totais();
            mostrarTotais("sel", t);
            $("#btnConciliar").prop("disabled", t.quantidade === 0).find(".qtd-selecionados").text(t.quantidade);
            $("#btnLimparSelecao").toggleClass("d-none", t.quantidade === 0);
            $("#datatable-cartoes-lista tbody tr[data-codigo]").each(function () {
                const marcado = selecao.marcado(this.dataset.codigo);
                $(this).toggleClass("linha-selecionada", marcado).find(".marcar-cartao").prop("checked", marcado);
            });
            const caixas = $("#datatable-cartoes-lista .marcar-cartao");
            $("#marcar_pagina").prop("checked", caixas.length > 0 && caixas.filter(":checked").length === caixas.length);
        },
    }) : null;

    filtroAvancado = criarFiltroAvancado({
        tela: "cartoes_recebidos",
        catalogo: "/cartoes_recebidos/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/cartoes_recebidos/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("cartoes_recebidos")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            colunas: colunasEscolhidas(colunasGrid),
            selecao,
            aoCarregar: (total, resumo) => {
                mostrarTotais("tot", resumo || { quantidade: total });
                if (selecao) selecao.atualizar(); // marca as caixas e as linhas da página nova
                $("#btnSelecionarFiltro").toggleClass("d-none", !total);
            },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cartoes_recebidos", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: na conciliação, a caixa de seleção continua marcando e o resto da linha abre a prévia
    const previa = criarPrevia(MODO);
    const { mostrar } = ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-cartoes-lista", tabela: () => tabela,
        chaveLinha: codigoDaLinha, abrir: () => {}, // o lançamento não tem tela de cadastro: a prévia já mostra tudo
    });
    // Lançamento pedido no endereço (Log de usuário e MaestriaTech Conciliação)
    const pedido = new URLSearchParams(location.search).get("lancamento");
    if (/^\d+$/.test(pedido || "")) mostrar(pedido);
    const aposAcao = ({ excluido = "" } = {}) => {
        tabela.ajax.reload(null, false);
        if (!previa.aberto()) return;
        if (String(excluido) === previa.atual()) previa.fechar();
        else previa.abrir(previa.atual());
    };
    ligarAcoes({ opcoes: () => opcoes, verDetalhes: mostrar, aoConcluir: aposAcao });

    if (selecao) {
        // Marcar a caixa não pode chegar ao "+" do responsivo, que fica na mesma célula e abriria as colunas escondidas
        document.getElementById("grid-lista").addEventListener("click", (e) => { if (e.target.matches(".marcar-cartao")) e.stopPropagation(); }, true);
        $("#grid-lista").on("change", ".marcar-cartao", function () {
            const r = registros.get(String($(this).data("codigo")));
            if (r) selecao.definir(r, this.checked);
        });
        $("#grid-lista").on("change", "#marcar_pagina", function () {
            const pagina = [...registros.values()];
            if (this.checked) selecao.adicionar(pagina);
            else selecao.remover(pagina.map((r) => r.codigo));
        });
        $("#btnLimparSelecao").on("click", (e) => { e.preventDefault(); selecao.limpar(); });
        $("#btnSelecionarFiltro").on("click", async (e) => {
            e.preventDefault();
            const limite = opcoes.limites.itens;
            const r = await api_get("/cartoes_recebidos/", { ...lerFiltros(), offset: 0, limit: limite, ordem: JSON.stringify([{ campo: "credito", ordem: "asc" }]) }).catch(() => null);
            if (!r || typeof r === "string") { toastr["error"]("Não foi possível selecionar os lançamentos do filtro."); return; }
            const novos = selecao.adicionar(r.data || []);
            toastr["info"](`${novos} lançamento(s) adicionados à seleção${r.total > limite ? ` (os ${limite} primeiros por data de crédito; o filtro tem ${r.total})` : ""}.`);
        });
        $("#btnConciliar").on("click", (e) => {
            if ($(e.currentTarget).is("[data-sem-permissao]") || !selecao.tamanho()) return;
            abrirConciliacao({
                itens: selecao.lista(),
                opcoes,
                aoConcluir: (resposta) => {
                    selecao.remover((resposta.itens || []).map((i) => i.codigo));
                    aposAcao();
                },
            });
        });
    }

    $("#btnNovo").on("click", (e) => {
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        abrirNovo({ opcoes, aoConcluir: () => aposAcao() });
    });

    // Filtros
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_conta").on("change", () => { preencherCartoes($("#filtro_conta").val()); recarregar(); });
    $("#filtro_cartao, #filtro_empresa, #filtro_situacao, #filtro_antecipacao, #filtro_inicial, #filtro_final").on("change", recarregar);
    $("#filtro_periodo").on("change", () => { if ($("#filtro_inicial").val() || $("#filtro_final").val()) recarregar(); });
    $("#filtro_valor_inicial, #filtro_valor_final").on("change", function () {
        $(this).val(valorTexto(valorDigitado($(this).val())));
        recarregar();
    }).on("keydown", function (e) { if (e.key === "Enter") $(this).trigger("change"); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarCampos(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exportação com os filtros, as colunas e a ordem da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "asc"];
        const texto = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");
        const filtros = lerFiltros();
        const params = new URLSearchParams({
            ...filtros, modo: MODO, colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "credito", direcao,
            conta_texto: texto("filtro_conta"), cartao_texto: texto("filtro_cartao"), empresa_texto: texto("filtro_empresa"),
            ...(filtros.avancado ? { avancado_texto: filtroAvancado.descricao() } : {}),
        });
        abrirExportacao({ url: `${window.base_url || ""}/financial/received_cards/exportar/${formato}?${params}`, formato, tabela, titulo: CONCILIANDO ? "Conciliação de cartões" : "Cartões recebidos" });
    });

    $("#filtro_texto").trigger("focus");
});
