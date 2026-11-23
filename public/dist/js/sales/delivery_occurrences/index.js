import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoes, reprocessar, lembrada } from "./utils/acoes.js";
import { abrirImportacao } from "./utils/importar.js";
import { abrirArquivos } from "./utils/arquivos.js";
import { abrirCodigos } from "./utils/codigos.js";
import { abrirRelatorio } from "./utils/relatorios.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Vendas > Ocorrências de entrega (arquivo OCOREN das transportadoras): filtros na tela (período padrão: últimos 30
 * dias), colunas escolhidas, filtro avançado, grid com seleção (reprocessar as pendentes), prévia com a linha do tempo
 * da nota, importação com prévia, arquivos importados, configurador dos códigos, relatórios do desktop e exportação.
 * Links de fora (sino, Log de usuário): ?arquivo=<id> filtra o arquivo, ?ocorrencia=<id> abre a prévia, #codigos abre
 * o configurador.
 */

const CHAVE_FILTROS = "ocorrencias_entrega_filtros";
const CHAVE_AVANCADO = "ocorrencias_entrega_filtro_avancado";
let filtroAvancado = null;
// Filtro vindo de uma ação (ocorrências desta nota / deste arquivo): aparece no resumo e sai no "Limpar"
let filtroExtra = null;

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function padrao() {
    const hoje = new Date();
    const inicio = new Date(hoje);
    inicio.setDate(inicio.getDate() - 29);
    return { texto: "", data_inicial: iso(inicio), data_final: iso(hoje), transportadora: "", transportadora_nome: "", situacao: "", efeito: "", ultima_por_nota: "" };
}

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        transportadora: $("#filtro_transportadora").val() || "",
        situacao: $("#filtro_situacao").val() || "",
        efeito: $("#filtro_efeito").val() || "",
        ultima_por_nota: $("#filtro_ultima").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    if (filtroExtra && filtroExtra.arquivo) filtros.arquivo = filtroExtra.arquivo;
    if (filtroExtra && filtroExtra.nota) filtros.nota = filtroExtra.nota;
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_transportadora").val(f.transportadora || "");
    $("#filtro_transportadora_texto").val(f.transportadora_nome || "");
    for (const [id, valor] of [["#filtro_situacao", f.situacao], ["#filtro_efeito", f.efeito], ["#filtro_ultima", f.ultima_por_nota]]) {
        $(id).val(valor || "");
        if ($(id).val() === null) $(id).val("");
    }
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), transportadora_nome: $("#filtro_transportadora_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const textoOpcao = (id) => ($(id).val() ? $(id).find("option:selected").text().trim() : "");
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_inicial || f.data_final) partes.push(`${dataBr(f.data_inicial) || "início"} a ${dataBr(f.data_final) || "hoje"}`);
    if (f.transportadora) partes.push($("#filtro_transportadora_texto").val());
    if (f.situacao) partes.push(textoOpcao("#filtro_situacao").toLowerCase());
    if (f.efeito) partes.push(textoOpcao("#filtro_efeito").toLowerCase());
    if (f.ultima_por_nota) partes.push("só a última de cada nota");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "ocorrência" : "ocorrências";
    const $r = $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
    if (filtroExtra) {
        $r.append(` · <span class="badge badge-primary">${$("<span>").text(filtroExtra.rotulo).html()} <button type="button" class="btn btn-link btn-sm p-0 ml-1 text-white" id="btnTirarFiltroExtra" aria-label="Tirar este filtro"><i class="fas fa-times"></i></button></span>`);
    }
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const registros = new Map();
    let empresas = [];

    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "ocorrencias_entrega",
        catalogo: "/ocorrencias_entrega/filtros",
        nomeSingular: "ocorrência",
        nomePlural: "ocorrências",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ocorrencias_entrega/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });

    // Link de fora: ?arquivo= filtra o arquivo (aviso do sino); ?ocorrencia= abre a prévia; #codigos abre o configurador
    const url = new URLSearchParams(location.search);
    const arquivoUrl = /^\d+$/.test(url.get("arquivo") || "") ? url.get("arquivo") : "";
    const ocorrenciaUrl = /^\d+$/.test(url.get("ocorrencia") || "") ? url.get("ocorrencia") : "";

    const [, colunasGrid] = await Promise.all([
        filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)),
        carregarColunasGrid("ocorrencias_entrega"),
        api_get("/ocorrencias_entrega/filtros", {}).then((r) => { empresas = (r && r.opcoes && r.opcoes.empresa) || []; }).catch(() => {}),
    ]);
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || padrao());
    if (arquivoUrl) {
        filtroExtra = { arquivo: arquivoUrl, rotulo: `arquivo nº ${arquivoUrl}` };
        // O arquivo pode ter ocorrências fora do período padrão
        $("#filtro_data_inicial, #filtro_data_final").val("");
    }

    const atualizarBotaoReprocessar = () => {
        const $b = $("#btnReprocessar");
        if ($b.is("[data-sem-permissao]") || !tabela) return;
        const qtd = tabela.column(0).checkboxes.selected().count();
        $b.prop("disabled", qtd === 0).html(`<i class="fas fa-sync-alt mr-1"></i> Reprocessar ${qtd ? `selecionadas (${qtd})` : "selecionadas"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), registros }));
        tabela.on("select deselect draw", atualizarBotaoReprocessar);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "ocorrencias_entrega", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoReprocessar));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 400);
    });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_efeito, #filtro_ultima").on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    const escolherTransportadora = () => buscarFornecedor({
        titulo: "Transportadora",
        params: {},
        aoSelecionar: (r) => { $("#filtro_transportadora").val(r.codigo); $("#filtro_transportadora_texto").val(textoFornecedor(r)); guardarFiltros(); tabela.ajax.reload(); },
        temValor: () => !!$("#filtro_transportadora").val(),
        aoLimpar: () => { $("#filtro_transportadora, #filtro_transportadora_texto").val(""); guardarFiltros(); tabela.ajax.reload(); },
    });
    $("#btnBuscarTransportadora, #filtro_transportadora_texto").on("click", escolherTransportadora);

    const filtrar = ({ nota, arquivo, rotulo }) => {
        filtroExtra = { nota: nota || "", arquivo: arquivo || "", rotulo };
        // Toda a sequência da nota ou do arquivo, sem o período
        $("#filtro_data_inicial, #filtro_data_final").val("");
        $("#filtro_ultima").val("");
        guardarFiltros();
        tabela.ajax.reload();
    };
    // Tirar o filtro da nota/arquivo: volta ao período padrão se estiver sem período
    $("#resumo_filtros").on("click", "#btnTirarFiltroExtra", () => {
        filtroExtra = null;
        if (!$("#filtro_data_inicial").val() && !$("#filtro_data_final").val()) {
            $("#filtro_data_inicial").val(padrao().data_inicial);
            $("#filtro_data_final").val(padrao().data_final);
        }
        guardarFiltros();
        tabela.ajax.reload();
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtroExtra = null;
        aplicarFiltros(padrao());
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel com a linha do tempo da nota; duplo clique ou Enter abre a nota (pendente: vincular)
    ligarAcoes({ recarregar: () => { tabela.ajax.reload(null, false); if (painel.aberto()) painel.abrir(painel.atual()); }, filtrar });
    const painel = criarPainelDetalhe({ chave: "ocorrencias_entrega", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-ocorrencias-entrega", tabela: () => tabela,
        abrir: (id) => {
            const o = registros.get(String(id)) || lembrada(id);
            if (o && o.nota_id) location.href = `${window.base_url || ""}/financial/billings/view/${encodeURIComponent(o.nota_id)}`;
            else painel.abrir(id);
        },
    });
    if (ocorrenciaUrl) painel.abrir(ocorrenciaUrl);

    $("#btnReprocessar").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ids = tabela.column(0).checkboxes.selected().toArray();
        reprocessar(ids, () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); });
    });

    $("#btnImportar").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirImportacao(() => tabela.ajax.reload());
    });
    $("#btnArquivos").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirArquivos(filtrar);
    });
    $("#btnCodigos").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        abrirCodigos();
    });
    if (location.hash === "#codigos" && !$("#btnCodigos").is("[data-sem-permissao]")) abrirCodigos();

    $(".btn-relatorio").on("click", function (e) {
        e.preventDefault();
        const f = lerFiltrosRapidos();
        abrirRelatorio($(this).data("formato"), {
            filtros: f,
            empresas,
            transportadora: f.transportadora ? { codigo: f.transportadora, texto: $("#filtro_transportadora_texto").val() } : null,
        });
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), transportadora_nome: $("#filtro_transportadora_texto").val() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_hora", direcao });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        const destino = `${window.base_url || ""}/sales/delivery_occurrences/exportar/${formato}?${params}`;
        abrirExportacao({ url: destino, formato, tabela, titulo: "Ocorrências de entrega" });
    });

    $("#filtro_texto").trigger("focus");
});
