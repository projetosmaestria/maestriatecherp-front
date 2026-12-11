import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia, carregarBalanco } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { urlBalanco, base } from "./utils/comum.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { api_get } from "../../helpers/api/get.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Compra e Estoque > Estoque > Balanços: listagem com filtros na tela, filtro avançado, colunas escolhidas, seleção,
 * exportação (planilha, CSV e PDF), produtos faltantes para contagem, prévia ao lado e o menu "Mais ações" (contagem,
 * recontagem, encerrar, estornar, excluir e os relatórios). Abertos primeiro, depois do mais recente ao mais antigo.
 */

const CHAVE_FILTROS = "balancos_filtros";
const CHAVE_AVANCADO = "balancos_filtro_avancado";
const PADRAO = () => ({ texto: "", setor: "", situacao: "", data_inicial: "", data_final: "" });
const CAMPOS = ["setor", "situacao", "data_inicial", "data_final"];
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] || PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.setor) partes.push($("#filtro_setor option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.data_inicial || f.data_final) partes.push(`abertos de ${f.data_inicial ? f.data_inicial.split("-").reverse().join("/") : "início"} a ${f.data_final ? f.data_final.split("-").reverse().join("/") : "hoje"}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "balanço" : "balanços"}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

/** Produtos do setor sem balanço no período (desktop: Relatório de produtos faltantes para contagem). */
async function produtosFaltantes() {
    const aviso = avisoPermissao("relatorios");
    if (aviso) {
        Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        return;
    }
    const opcoes = $("#filtro_setor option").toArray().filter((o) => o.value).map((o) => `<option value="${o.value}"${o.value === $("#filtro_setor").val() ? " selected" : ""}>${$(o).text()}</option>`).join("");
    const hoje = new Date().toISOString().slice(0, 10);
    const inicio = `${hoje.slice(0, 4)}-01-01`;
    const c = await Swal.fire({
        title: "Produtos faltantes para contagem",
        html: `<p class="small text-left">Produtos ativos do setor que não entraram em nenhum balanço aberto no período.</p>
            <label class="d-block text-left small mb-1" for="falt_setor">Setor</label><select id="falt_setor" class="form-control mb-2">${opcoes}</select>
            <div class="form-row"><div class="col"><label class="d-block text-left small mb-1" for="falt_ini">De</label><input type="date" id="falt_ini" class="form-control" value="${inicio}"></div>
            <div class="col"><label class="d-block text-left small mb-1" for="falt_fim">Até</label><input type="date" id="falt_fim" class="form-control" value="${hoje}"></div></div>
            <label class="d-block text-left small mb-1 mt-2" for="falt_ordem">Ordem</label>
            <select id="falt_ordem" class="form-control"><option value="descricao">Descrição</option><option value="local">Local no estoque</option><option value="codigo">Código</option></select>
            <label class="d-block text-left small mb-1 mt-2" for="falt_formato">Formato</label>
            <select id="falt_formato" class="form-control"><option value="pdf">PDF</option><option value="xlsx">Planilha Excel (XLSX)</option></select>`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        preConfirm: () => {
            if (!$("#falt_setor").val()) { Swal.showValidationMessage("Escolha o setor."); return false; }
            return { setor: $("#falt_setor").val(), data_inicial: $("#falt_ini").val(), data_final: $("#falt_fim").val(), ordem: $("#falt_ordem").val(), formato: $("#falt_formato").val() };
        },
    });
    if (!c.isConfirmed) return;
    window.open(`${base()}/purchase/inventory_counts/faltantes?${new URLSearchParams(c.value)}`, "_blank", "noopener");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    aplicarFiltros({ ...PADRAO(), ...(lerSalvo(CHAVE_FILTROS) || {}) });

    filtroAvancado = criarFiltroAvancado({
        tela: "balancos",
        catalogo: "/balanco/filtros",
        nomeSingular: "balanço",
        nomePlural: "balanços",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/balanco/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("balancos")]);

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "balancos", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir balanço" abre a tela do balanço
    const abrirBalanco = (codigo) => { location.href = urlBalanco(codigo); };
    const previa = criarPrevia();
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-balancos-lista", tabela: () => tabela, abrir: abrirBalanco });
    $("#grid-lista").on("click", ".btn-ver-balanco", function () { previa.abrir(String($(this).data("codigo"))); });

    const aoMudar = () => {
        recarregar();
        previa.fechar && previa.fechar();
    };
    ligarAcoes({
        registro: async (codigo) => {
            const r = registros.get(String(codigo));
            return r && r.estorno_impedido !== undefined ? r : carregarBalanco(codigo).catch(() => r);
        },
        aoMudar,
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(CAMPOS.map((c) => `#filtro_${c}`).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#btn_faltantes").on("click", (e) => {
        e.preventDefault();
        produtosFaltantes();
    });

    // Exporta todos os balanços com os filtros e a ordem atuais (o PDF usa os selecionados, se houver)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [null, "desc"];
        const filtros = lerFiltros();
        const extras = {
            colunas: colunasGrid.atuais.join(","),
            setor_texto: filtros.setor ? $("#filtro_setor option:selected").text() : "",
        };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        let total = null;
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        if (formato === "pdf" && selecionados.length) {
            extras.codigos = selecionados.join(",");
            total = selecionados.length;
        }
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: (coluna !== null && ordenacao[coluna]) || "", direcao: direcao || "desc" });
        const url = `${base()}/purchase/inventory_counts/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        abrirExportacao(total === null ? { url, formato, tabela, titulo } : { url, formato, total, titulo });
    });

    // Link do Log de usuário: ?abrir=<nº do balanço>
    const abrir = new URLSearchParams(location.search).get("abrir");
    if (abrir) previa.abrir(String(abrir));

    $("#filtro_texto").trigger("focus");
});
