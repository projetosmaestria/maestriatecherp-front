import { criarListagem } from "../leases/utils/listagem.js";
import { carregarResumo, desenharResumo } from "../leases/utils/detalhe.js";
import { configurarAcoes, ligarAcoesLocacao, lembrar } from "../leases/utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";

/*
 * Imobiliária > Contratos de locação vencidos (u_consultaLocacoesVencidas.pas): contratos ativos com o fim da vigência
 * até a data escolhida (hoje, ao abrir), do fim mais antigo para o mais recente. A grid, a prévia e o menu "Mais
 * ações" são os da Lista de locações (realty/leases/utils), com as colunas e os filtros salvos desta tela.
 */

const TELA = "locacoes_vencidas";
const CHAVE_FILTROS = "locacoes_vencidas_filtros";
const CHAVE_AVANCADO = "locacoes_vencidas_filtro_avancado";
const SELETORES = { vencida_ate: "#filtro_vencida_ate", filial: "#filtro_filial" };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const dataBr = (d) => String(d).split("-").reverse().join("/");
let filtroAvancado = null;

// Filtros da barra (sem o avançado). A situação é fixa: só contratos ativos, como no desktop
function lerFiltrosRapidos() {
    const filtros = { situacao: "A", texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(filtros.vencida_ate || "")) filtros.vencida_ate = hoje();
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
    $("#filtro_filial").val("");
    $("#filtro_vencida_ate").val(hoje());
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        if (/^\d{4}-\d{2}-\d{2}$/.test(salvos.vencida_ate || "")) $("#filtro_vencida_ate").val(salvos.vencida_ate);
        // Empresa que deixou de ser liberada volta para "Todas"
        const filial = String(salvos.filial || "");
        $("#filtro_filial").val($("#filtro_filial option").filter((_, o) => o.value === filial).length ? filial : "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [`vencidos até ${dataBr(f.vencida_ate)}`];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "contrato ativo" : "contratos ativos"} · ${partes.join(" · ")}`);
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/locacao/opcoes").catch(() => null);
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

    // Grid com as colunas escolhidas pelo usuário; do fim de vigência mais antigo para o mais recente, como o desktop
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar,
            ordemInicial: { coluna: "vigencia", direcao: "asc" },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    // A data só recarrega completa (o campo dispara "change" ao terminar de digitar ou ao escolher no calendário)
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do contrato: o clique na linha abre o painel lateral; duplo clique ou Enter abre o contrato
    const painel = criarPainelDetalhe({ chave: "locacoes_vencidas", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-leases", grid: "#datatable-locacoes-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/leases/view/" + codigo; },
    });

    // Exporta todos os contratos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "vigencia_final", direcao });
        const url = `${window.base_url || ""}/realty/expired_leases/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
