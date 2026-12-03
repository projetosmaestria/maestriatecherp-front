import { criarListagem, definirCasas } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, base, qtd, moeda } from "../../helpers/acoes_registro.js";
import { executar, carregarPrevia, desenharPrevia } from "./utils/acoes.js";

/*
 * Vendas > Relatórios gerenciais > Produtos sem movimentação (desktop u_relProdutosSemMovimentacao.pas, permissão
 * 1044): listagem no padrão das telas (filtros na tela e "Mais filtros", agrupamento, filtro avançado, colunas,
 * seleção, prévia do produto, exportação e Mais ações). O giro e os números do período vêm prontos da API
 * (/produtos_sem_movimento); cada mudança de filtro recalcula (a API guarda o cálculo do período por 60 s).
 */

const CHAVE_FILTROS = "produtos_sem_movimento_filtros";
const CHAVE_AVANCADO = "produtos_sem_movimento_filtro_avancado";
const hoje = () => new Date().toLocaleDateString("sv-SE");
/** Data inicial = data final − dias (o dia final conta), como a API. */
const inicioPorDias = (fim, dias) => {
    const d = new Date(`${fim}T12:00:00`);
    d.setDate(d.getDate() - (Math.max(parseInt(dias, 10) || 1, 1) - 1));
    return d.toLocaleDateString("sv-SE");
};
const diasEntre = (ini, fim) => Math.round((new Date(`${fim}T12:00:00`) - new Date(`${ini}T12:00:00`)) / 86400000) + 1;
// Como no desktop: 30 dias até hoje; giro mínimo 10% (decisão 9b); estoque em todas as situações; só produtos ativos
const padrao = () => ({
    texto: "", dias: "30", data_final: hoje(), data_inicial: inicioPorDias(hoje(), 30), giro_minimo: "10", estoque: "todas", agrupar: "nenhum",
    filial: "", setor: "", cadastro: "ativos", marca: [], grupo: [], subgrupo: [],
});
const MAIS_FILTROS = ["filial", "setor", "marca", "grupo", "subgrupo"];
let filtroAvancado = null;
let opcoes = null;

const lista = (id) => ($(id).val() || []).map(String);
const textoSelecionado = (id) => $(`${id} option:selected`).map(function () { return $(this).text(); }).get().join(", ");

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        dias: $("#filtro_dias").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        giro_minimo: String($("#filtro_giro_minimo").val() ?? "").trim(),
        estoque: $("#filtro_estoque").val() || "todas",
        agrupar: $("#filtro_agrupar").val() || "nenhum",
        filial: $("#filtro_filial").val() || "",
        setor: $("#filtro_setor").val() || "",
        cadastro: $("#filtro_cadastro").val() || "ativos",
        marca: lista("#filtro_marca"),
        grupo: lista("#filtro_grupo"),
        subgrupo: lista("#filtro_subgrupo"),
    };
}

/** % mínimo de giro válido (0 a 100)? Vazio ou fora disso: a grid não consulta e o campo avisa. */
function giroValido(f = lerFiltrosTela()) {
    const v = Number(String(f.giro_minimo).replace(",", "."));
    return f.giro_minimo !== "" && Number.isFinite(v) && v >= 0 && v <= 100;
}

/** Parâmetros da API (listas viram "1,2"). */
function parametros(f = lerFiltrosTela(), comAvancado = true) {
    const p = {
        texto: f.texto, data_inicial: f.data_inicial, data_final: f.data_final, giro_minimo: f.giro_minimo, estoque: f.estoque, agrupar: f.agrupar,
        filial: f.filial, setor: f.setor, cadastro: f.cadastro, marca: f.marca.join(","), grupo: f.grupo.join(","), subgrupo: f.subgrupo.join(","),
    };
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    return p;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_dias").val(f.dias || "");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_giro_minimo").val(f.giro_minimo ?? "10");
    $("#filtro_estoque").val(f.estoque || "todas");
    $("#filtro_agrupar").val(f.agrupar || "nenhum");
    $("#filtro_filial").val(f.filial || "");
    filtrarSetores();
    $("#filtro_setor").val(f.setor || "");
    $("#filtro_cadastro").val(f.cadastro || "ativos");
    $("#filtro_marca").val(f.marca || []).trigger("change.select2");
    $("#filtro_grupo").val(f.grupo || []).trigger("change.select2");
    $("#filtro_subgrupo").val(f.subgrupo || []).trigger("change.select2");
    contarMaisFiltros();
}

/** Setores da empresa escolhida (todas as liberadas: todos). */
function filtrarSetores() {
    if (!opcoes) return;
    const filial = $("#filtro_filial").val();
    const atual = $("#filtro_setor").val();
    const setores = opcoes.setores.filter((s) => !filial || String(s.filial) === String(filial));
    const variasEmpresas = !filial && opcoes.setores.some((s) => s.filial !== (opcoes.setores[0] || {}).filial);
    $("#filtro_setor").html('<option value="">Todos os setores liberados</option>'
        + setores.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${variasEmpresas ? ` (${escapar(s.empresa)})` : ""}</option>`).join(""));
    if (setores.some((s) => String(s.codigo) === String(atual))) $("#filtro_setor").val(atual);
}

/** Quantos filtros do painel "Mais filtros" estão em uso (no botão, para não ficarem esquecidos com o painel fechado). */
function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => (Array.isArray(f[k]) ? f[k].length : f[k])).length + (f.cadastro !== "ativos" ? 1 : 0);
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");
const periodoTexto = () => {
    const f = lerFiltrosTela();
    return f.data_inicial && f.data_final ? `${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}` : "";
};

function descreverFiltros(total, resposta) {
    const f = lerFiltrosTela();
    const casas = (opcoes && opcoes.casas) || { quantidade: 3 };
    const partes = [];
    const c = resposta && resposta.contexto;
    if (c && c.data_inicial) partes.push(`${dataBr(c.data_inicial)} a ${dataBr(c.data_final)} (${c.dias} dias)`);
    partes.push(Number(f.giro_minimo) === 0 ? "sem nenhuma venda" : `giro até ${String(f.giro_minimo).replace(".", ",")}%`);
    if (f.estoque !== "todas") partes.push(`estoque ${textoSelecionado("#filtro_estoque").toLowerCase()}`);
    if (f.agrupar !== "nenhum") partes.push(`por ${textoSelecionado("#filtro_agrupar").toLowerCase()}`);
    if (f.filial) partes.push(textoSelecionado("#filtro_filial"));
    if (f.setor) partes.push(`setor ${textoSelecionado("#filtro_setor")}`);
    if (f.cadastro !== "ativos") partes.push(`cadastro: ${textoSelecionado("#filtro_cadastro").toLowerCase()}`);
    if (f.marca.length) partes.push(`${f.marca.length} ${f.marca.length === 1 ? "marca" : "marcas"}`);
    if (f.grupo.length) partes.push(`${f.grupo.length} ${f.grupo.length === 1 ? "grupo" : "grupos"}`);
    if (f.subgrupo.length) partes.push(`${f.subgrupo.length} ${f.subgrupo.length === 1 ? "subgrupo" : "subgrupos"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "produto" : "produtos"} · ${partes.join(" · ")}`);

    // Totais de tudo o que está filtrado (não só da página)
    const t = resposta && resposta.totais;
    if (!t || !t.produtos) { $("#totais_sem_movimento").html(""); return; }
    const verCustos = c && c.ver_custos;
    const setores = c && c.setores ? c.setores.map((s) => s.nome).join(", ") : "";
    $("#totais_sem_movimento").html([
        `<span>Produtos: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        `<span title="Soma do estoque atual dos produtos listados (unidade base de cada um)">Estoque: <b>${qtd(t.estoque, casas.quantidade)}</b></span>`,
        verCustos && t.valor_parado !== null ? `<span title="Estoque atual (positivo) × custo médio">Valor parado: <b>${moeda(t.valor_parado)}</b></span>` : "",
        setores ? `<span class="grid-subtitulo" title="Setores somados no estoque e nos movimentos">Setores: ${escapar(setores.length > 160 ? `${setores.slice(0, 160)}…` : setores)}</span>` : "",
    ].filter(Boolean).join(""));
}

async function carregarOpcoes() {
    const [o, catalogo] = await Promise.all([api_get("/produtos_sem_movimento/opcoes", {}).catch(() => null), api_get("/produtos_sem_movimento/filtros", {}).catch(() => null)]);
    opcoes = o || { setores: [], empresas: [], agrupamentos: {}, situacoes_estoque: {}, situacoes_cadastro: {}, casas: { quantidade: 3 }, rotulos: {} };
    definirCasas(opcoes.casas);
    const opcoesDe = (mapa) => Object.entries(mapa || {}).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("");
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_filial").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    filtrarSetores();
    if (opcoes.rotulos && opcoes.rotulos.marca) $("#rotulo_marca").text(opcoes.rotulos.marca);
    const campo = (nome) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === nome);
    for (const [id, nome] of [["#filtro_grupo", "grupo"], ["#filtro_marca", "marca"], ["#filtro_subgrupo", "subgrupo"]]) {
        const c = campo(nome);
        $(id).html(((c && c.opcoes) || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join(""));
    }
    $("#filtro_grupo, #filtro_marca, #filtro_subgrupo").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const avisarGiro = () => {
        const ok = giroValido();
        $("#filtro_giro_minimo").toggleClass("is-invalid", !ok).attr("title", ok ? "" : "Informe um % entre 0 e 100 (0 = só os que não venderam nada)");
        return ok;
    };
    const recarregar = () => {
        guardarFiltros();
        contarMaisFiltros();
        if (!avisarGiro()) return;
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "produtos_sem_movimento",
        catalogo: "/produtos_sem_movimento/filtros",
        nomeSingular: "produto",
        nomePlural: "produtos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/produtos_sem_movimento/", { ...parametros(lerFiltrosTela(), false), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("produtos_sem_movimento")]);
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    // Voltando à tela em outro dia: o período "até hoje" acompanha a data (mantém os dias escolhidos)
    if (salvo.data_final && salvo.dias && salvo.data_inicial === inicioPorDias(salvo.data_final, salvo.dias) && salvo.data_final < hoje()) {
        salvo.data_final = hoje();
        salvo.data_inicial = inicioPorDias(salvo.data_final, salvo.dias);
    }
    aplicarFiltros({ ...padrao(), ...salvo });
    avisarGiro();

    // Seleção: o menu Exportar mostra quantos estão marcados (a exportação usa só eles)
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const n = selecionados().length;
        $(".qtd-selecionados").text(n ? `(${n})` : "");
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: () => parametros(), aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "produtos_sem_movimento", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-sem-movimento").on("change", "#datatable-sem-movimento-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Prévia do produto: clique na linha abre; duplo clique, Enter ou "Abrir cadastro" abre o produto
    const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
    const painel = criarPainelDetalhe({
        chave: "produtos_sem_movimento",
        carregar: carregarPrevia(),
        desenhar: desenharPrevia({ periodo: periodoTexto, casas: casasQtd }),
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-sem-movimento", grid: "#datatable-sem-movimento-lista",
        tabela: () => tabela,
        abrir: (codigo) => executar("ver-produto", codigo, filtrosDaTela),
    });
    $("#datatable-list-sem-movimento").on("click", ".sm-ver", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("codigo")));
    });

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); };
    $("#filtro_texto, #filtro_giro_minimo").on("input", comPausa);
    // Dias e data final recalculam a data inicial; a data inicial editada recalcula os dias
    $("#filtro_dias").on("input", () => {
        const dias = parseInt($("#filtro_dias").val(), 10);
        const fim = $("#filtro_data_final").val() || hoje();
        if (dias > 0) $("#filtro_data_inicial").val(inicioPorDias(fim, Math.min(dias, 3660)));
        comPausa();
    });
    $("#filtro_data_final").on("change", () => {
        const dias = parseInt($("#filtro_dias").val(), 10);
        const fim = $("#filtro_data_final").val();
        if (fim && dias > 0) $("#filtro_data_inicial").val(inicioPorDias(fim, dias));
        comPausa();
    });
    $("#filtro_data_inicial").on("change", () => {
        const ini = $("#filtro_data_inicial").val();
        const fim = $("#filtro_data_final").val();
        if (ini && fim && ini <= fim) $("#filtro_dias").val(diasEntre(ini, fim));
        comPausa();
    });
    // Trocar o agrupamento não muda as linhas (cada uma é um produto): a seleção continua valendo
    $("#filtro_agrupar, #filtro_estoque, #filtro_setor, #filtro_cadastro, #filtro_marca, #filtro_grupo, #filtro_subgrupo").on("change", recarregar);
    $("#filtro_filial").on("change", () => { filtrarSetores(); recarregar(); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    // Com algum filtro do painel em uso (voltando à tela), o painel já abre
    if (MAIS_FILTROS.some((k) => { const v = lerFiltrosTela()[k]; return Array.isArray(v) ? v.length : v; }) || lerFiltrosTela().cadastro !== "ativos") $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        if (tabela) tabela.column(0).checkboxes.deselectAll();
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Mais ações (linha e rodapé da prévia)
    function filtrosDaTela() {
        const f = lerFiltrosTela();
        return { filial: f.filial, setor: f.setor, data_inicial: f.data_inicial, data_final: f.data_final };
    }
    $(document).on("click", "[data-acao-sem-movimento]", (e) => {
        e.preventDefault();
        executar(String($(e.currentTarget).data("acao-sem-movimento")), String($(e.currentTarget).data("codigo")), filtrosDaTela);
    });

    // Exporta todos os produtos dos filtros (ou só os marcados) na ordem da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!avisarGiro()) {
            toastr["warning"]("Informe o % mínimo de giro entre 0 e 100 antes de exportar.");
            $("#filtro_giro_minimo").trigger("focus");
            return;
        }
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const f = lerFiltrosTela();
        const filtros = parametros(f);
        const marcados = selecionados();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            selecionados: marcados.join(","),
            filial_nome: f.filial ? textoSelecionado("#filtro_filial") : "",
            marca_nome: f.marca.length ? textoSelecionado("#filtro_marca") : "",
            grupo_nome: f.grupo.length ? textoSelecionado("#filtro_grupo") : "",
            subgrupo_nome: f.subgrupo.length ? textoSelecionado("#filtro_subgrupo") : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao }).filter(([, v]) => v !== "" && v !== undefined)));
        abrirExportacao({
            url: `${base()}/sales/products_without_movement/exportar/${formato}?${params}`, formato,
            ...(marcados.length ? { total: marcados.length } : { tabela }), titulo: "Produtos sem movimentação",
        });
    });

    $("#filtro_texto").trigger("focus");
});
