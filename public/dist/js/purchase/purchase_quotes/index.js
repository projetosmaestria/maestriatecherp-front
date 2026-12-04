import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesCompra, urlRegistro } from "./utils/acoes.js";
import { imprimirOrcamentos } from "./utils/impressao.js";

/*
 * Listagem de Compras > Orçamentos de compra (027) e de Compras > Pedidos de compra (028): a mesma tela,
 * parametrizada pelo tipo (data-tipo da .tela), como as abas Orçamentos e Pedidos do desktop (ORCA_PED_COMPRA).
 * Cada tipo tem os seus filtros guardados, filtros salvos e colunas da grid (tela orcamentos_compra / pedidos_compra).
 */
const TIPO = $(".tela").data("tipo") === "pedido" ? "pedido" : "orcamento";
const CONFIG = {
    orcamento: {
        tela: "orcamentos_compra", rota: "purchase/purchase_quotes", situacao: "EA", singular: "orçamento", plural: "orçamentos", data: "cadastro",
        nomes: { EA: "em aberto", "EA:pendente": "aguardando aprovação", "EA:aprovado": "aprovados (a finalizar)", RE: "reprovados", CA: "cancelados" },
    },
    pedido: {
        tela: "pedidos_compra", rota: "purchase/purchase_orders", situacao: "AI,AP,FP", singular: "pedido", plural: "pedidos", data: "pedido",
        nomes: { "AI,AP,FP": "a receber", "AI,AP": "aprovados", FP: "faturados em parte", FI: "finalizados", BM: "baixados", CA: "cancelados" },
    },
}[TIPO];

const CHAVE_FILTROS = `${CONFIG.tela}_filtros`;
const CHAVE_AVANCADO = `${CONFIG.tela}_filtro_avancado`;
let filtroAvancado = null;
const PADRAO = { texto: "", situacao: CONFIG.situacao, filial: "", data_inicio: "", data_fim: "" };
const NOMES_SITUACAO = CONFIG.nomes;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        filial: $("#filtro_filial").val() || "",
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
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
    // Situação guardada que não existe mais nesta tela (ex.: filtro da tela única antiga) volta ao padrão
    const situacao = f.situacao ?? CONFIG.situacao;
    $("#filtro_situacao").val($(`#filtro_situacao option[value="${situacao}"]`).length ? situacao : CONFIG.situacao);
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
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

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, valorTotal) {
    const f = lerFiltros();
    const partes = [];
    if (f.situacao) partes.push(NOMES_SITUACAO[f.situacao] || f.situacao);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicio || f.data_fim) {
        partes.push(`${CONFIG.data} ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? CONFIG.singular : CONFIG.plural;
    const valor = total ? ` · ${valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "";
    $("#resumo_filtros").text(`${qtd} ${nome}${valor}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

async function carregarEmpresas() {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").append(lista.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    // Uma empresa só: o filtro não ajuda
    if (lista.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do orçamento (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: CONFIG.tela,
        catalogo: `/orcamentos_compra/filtros?tipo=${TIPO}`,
        nomeSingular: CONFIG.singular,
        nomePlural: CONFIG.plural,
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const f = lerFiltrosRapidos();
            // "EA:aprovado" = situação + aprovação (orçamento em aberto já aprovado ou ainda pendente)
            const [situacao, aprovacao] = String(f.situacao || "").split(":");
            const params = { tipo: TIPO, situacao: situacao || "todas", avancado: JSON.stringify(definicao), somente_total: 1 };
            if (aprovacao) params.aprovacao = aprovacao;
            ["texto", "filial", "data_inicio", "data_fim"].forEach((k) => { if (f[k]) params[k] = f[k]; });
            return api_get("/orcamentos_compra/", params).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarEmpresas(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(CONFIG.tela)]);
    const salvos = filtrosSalvos();
    if (salvos) aplicarFiltros(salvos);

    const selecionados = () => tabela.column(0).checkboxes.selected().toArray();
    const atualizarBotaoAnalise = () => {
        const qtd = selecionados().length;
        $("#qtd_analise, #qtd_impressao").text(qtd ? `(${qtd})` : "");
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ tipo: TIPO, getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoAnalise);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: CONFIG.tela, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_filial, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre o registro. Depois de cada ação do
    // menu "Mais ações", a grid e a prévia são recarregadas (o orçamento aprovado/finalizado sai daqui e vai para Pedidos)
    const painel = criarPainelDetalhe({ chave: CONFIG.tela, carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoesCompra({
        alterou: (codigo) => {
            if (tabela) tabela.ajax.reload(null, false);
            if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.abrir(codigo);
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-orcamentos", grid: "#datatable-orcamentos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = urlRegistro({ codigo, tipo: TIPO }); },
    });

    $("#datatable-list-orcamentos").on("change", "#datatable-orcamentos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoAnalise));

    // Análise de compras: os selecionados (até o limite) ou, sem seleção, os primeiros dos filtros e da ordem da grid
    $("#btnAnaliseCompras").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const limite = Number($(this).data("limite")) || 10;
        const codigos = selecionados();
        if (codigos.length > limite) {
            Swal.fire({ icon: "warning", title: "Muitos orçamentos selecionados", html: `A análise de compras aceita até <b>${limite}</b> orçamentos por vez. Desmarque ${codigos.length - limite} e gere de novo.` });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        let params;
        if (codigos.length) {
            params = new URLSearchParams({ codigos: codigos.join(",") });
        } else {
            const total = tabela.page.info().recordsDisplay;
            if (!total) {
                Swal.fire({ icon: "info", title: "Nenhum orçamento", text: "Não há orçamentos com os filtros aplicados." });
                return;
            }
            if (total > limite) {
                const resposta = await Swal.fire({
                    icon: "question",
                    title: "Análise de compras",
                    html: `Nenhum orçamento selecionado. A análise vai trazer os <b>${limite} primeiros</b> dos ${total.toLocaleString("pt-BR")} filtrados, na ordem da grid.<br><br><small class="text-muted">Para escolher outros, marque até ${limite} na grid.</small>`,
                    showCancelButton: true,
                    confirmButtonText: "Gerar análise",
                    cancelButtonText: "Cancelar",
                });
                if (!resposta.isConfirmed) return;
            }
            params = new URLSearchParams({ ...lerFiltros(), colunas: colunasGrid.atuais.join(","), ordem: ordenacao[coluna] || "codigo", direcao });
        }
        window.open(`${window.base_url || ""}/purchase/purchase_quotes/analise?${params}`, "_blank");
    });

    // Impressão para o fornecedor: os marcados na grid (até o limite), um por página, com ou sem preços
    $("#btnImprimirSelecionados").on("click", function () {
        const codigos = selecionados();
        if (!codigos.length) {
            Swal.fire({ icon: "info", title: `Imprimir ${CONFIG.plural}`, html: `Marque na grid os ${CONFIG.plural} que serão impressos (até <b>${Number($(this).data("limite")) || 10}</b>, um por página).<br><br><small class="text-muted">Para um só, use também <b>Mais ações &gt; Imprimir</b> na linha.</small>`, confirmButtonColor: "#06afa8" });
            return;
        }
        const linhas = tabela.rows().data().toArray();
        const registros = codigos.map((c) => ({ tipo: TIPO, ...(linhas.find((l) => String(l.codigo) === String(c)) || { codigo: c }) }));
        imprimirOrcamentos(registros, { limite: Number($(this).data("limite")) || 10 });
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/${CONFIG.rota}/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
