import { criarListagem, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { previaPdf, baixarArquivoModelo, lerArquivoModelo, CHAVE_ARQUIVO } from "../../helpers/documentos.js";

/*
 * Parâmetros > Modelos de documentos: listagem com filtros na tela, colunas do usuário, filtro avançado, seleção para
 * remover (tudo ou nada: o padrão responde 409), exportação, "Mais ações" (duplicar, definir padrão, prévia em PDF,
 * arquivo do modelo) e importação (modelo HTML do SAX desktop ou arquivo .json). Permissão 1034 por função; a API
 * confere de novo.
 */

const TELA = "modelos_documentos";
const CHAVE_FILTROS = "modelos_documentos_filtros";
const CHAVE_AVANCADO = "modelos_documentos_filtro_avancado";
const TIPOS = { orcamento_venda: "orçamentos", pedido_venda: "pedidos", contrato_venda: "contratos", ordem_servico: "ordens de serviço", devolucao_venda: "devoluções", ordem_producao: "ordens de produção", termo_livro_fiscal: "termos do livro fiscal", recibo_recebimento: "recibos de recebimento" };
const SITUACOES = { A: "ativos", I: "inativos" };
let filtroAvancado = null;
const base = () => window.base_url || "";

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    for (const [campo, seletor] of [["tipo", "#filtro_tipo"], ["filial", "#filtro_filial"], ["situacao", "#filtro_situacao"]]) {
        const v = $(seletor).val() ?? "";
        if (v !== "") f[campo] = v;
    }
    return f;
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ situacao: "", ...lerFiltrosRapidos() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave, padrao) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null") || padrao; } catch (e) { return padrao; } };

function restaurarFiltros(s) {
    $("#filtro_texto").val(s.texto || "");
    $("#filtro_tipo").val(TIPOS[s.tipo] ? s.tipo : "");
    $("#filtro_situacao").val(s.situacao === undefined ? "A" : (SITUACOES[s.situacao] ? s.situacao : "")).trigger("change.segmentos");
    $("#filtro_filial").val(s.filial ?? "");
    if ($("#filtro_filial").val() === null) $("#filtro_filial").val("");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo) partes.push(TIPOS[f.tipo]);
    if (f.filial !== undefined) partes.push(`empresa ${$("#filtro_filial option:selected").text()}`);
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "modelo" : "modelos"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

async function carregarEmpresas() {
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : (Array.isArray(r) ? r : []);
    $("#filtro_filial").append(lista.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social || ""}`)}</option>`).join(""));
}

/** Importar do SAX desktop: escolhe o modelo HTML (orçamento, pedido ou contrato) e abre o cadastro com ele convertido. */
async function importarDesktop() {
    const r = await api_requisicao("GET", "/documento_modelo/desktop");
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar os modelos do SAX desktop");
    const lista = (r.dados && r.dados.data) || [];
    if (!lista.length) return Swal.fire({ icon: "info", title: "Nenhum modelo para importar", text: "Não há modelos de impressão em HTML de orçamento, pedido, contrato, ordem de serviço ou devolução de venda no SAX desktop." });
    const opcoes = lista.map((m) => `<option value="${m.codigo}">${escapar(m.tipo_nome)} · ${escapar(m.descricao)}${m.padrao ? " (padrão no desktop)" : ""}${m.importado ? " · já importado" : ""}</option>`).join("");
    const escolha = await Swal.fire({
        title: "Importar do SAX desktop",
        html: `<div class="text-left"><label for="doc_desktop" class="small font-weight-bold">Modelo de impressão (HTML)</label>
            <select id="doc_desktop" class="form-control">${opcoes}</select>
            <p class="small text-muted mt-2 mb-0">Os marcadores do desktop (»A1[000]...) viram variáveis com nome e as linhas repetidas (»»[PROD]...) viram linhas repetidas da tabela. O que não tiver equivalente fica marcado em amarelo para você revisar antes de salvar. O modelo do desktop não é alterado. Modelos matriciais e em RTF não são importados.</p></div>`,
        showCancelButton: true, confirmButtonText: "Converter e revisar", cancelButtonText: "Voltar",
        preConfirm: () => $("#doc_desktop").val(),
    });
    if (escolha.isConfirmed) location.href = `${base()}/param/document_models/create?desktop=${encodeURIComponent(escolha.value)}`;
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let registro = () => null;
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: "/documento_modelo/filtros", nomeSingular: "modelo", nomePlural: "modelos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/documento_modelo/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO, null)), carregarColunasGrid(TELA), carregarEmpresas()]);
    restaurarFiltros(lerSalvo(CHAVE_FILTROS, {}));

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, registro } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_tipo, #filtro_filial, #filtro_situacao").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => { filtroAvancado.limpar(); restaurarFiltros({}); recarregar(); $("#filtro_texto").trigger("focus"); });

    $("#datatable-list-document-models").on("click", "#datatable-modelos-documentos tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dropdown-menu, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = `${base()}/param/document_models/view/${dados[0]}`;
    });
    $("#datatable-list-document-models").on("change", "#datatable-modelos-documentos input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $(document).on("click", "[data-acao-modelo]", async function (e) {
        e.preventDefault();
        const codigo = String($(this).data("codigo"));
        const acao = $(this).data("acao-modelo");
        const m = registro(codigo) || {};
        if (acao === "duplicar") {
            const aviso = avisoPermissao("novo");
            if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            location.href = `${base()}/param/document_models/create?copiar=${encodeURIComponent(codigo)}`;
            return;
        }
        if (acao === "padrao") {
            if (m.padrao) return toastr["info"]("Este modelo já é o padrão do tipo nesta empresa.");
            const aviso = avisoPermissao("padrao");
            if (aviso) return Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            const ok = await Swal.fire({ icon: "question", title: "Definir como padrão?", text: `"${m.descricao}" passa a ser o modelo marcado ao imprimir ${String(m.tipo_nome || "").toLowerCase()} (${m.empresa_nome}). O padrão anterior continua ativo.`, showCancelButton: true, confirmButtonText: "Definir", cancelButtonText: "Voltar" });
            if (!ok.isConfirmed) return;
            const r = await api_requisicao("POST", `/documento_modelo/${encodeURIComponent(codigo)}/padrao`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível definir o padrão");
            toastr["success"](r.dados.message, "Sucesso");
            tabela.ajax.reload(null, false);
            return;
        }
        if (acao === "previa" || acao === "arquivo") {
            const r = await api_requisicao("GET", `/documento_modelo/${encodeURIComponent(codigo)}`);
            if (!r.ok) return avisarErroApi(r, "Não foi possível abrir o modelo");
            if (acao === "arquivo") return baixarArquivoModelo(r.dados);
            previaPdf({ tipo: r.dados.tipo, conteudo: r.dados.conteudo, cabecalho: r.dados.cabecalho, rodape: r.dados.rodape, pagina: r.dados.pagina, filial: r.dados.filial });
        }
    });

    $("#btnImportarDesktop").on("click", (e) => { e.preventDefault(); importarDesktop(); });
    $("#btnImportarArquivo").on("click", (e) => { e.preventDefault(); $("#arquivo_modelo").val("").trigger("click"); });
    $("#arquivo_modelo").on("change", async function () {
        try {
            const m = await lerArquivoModelo(this.files[0]);
            sessionStorage.setItem(CHAVE_ARQUIVO, JSON.stringify(m));
            location.href = `${base()}/param/document_models/create?arquivo=1`;
        } catch (erro) {
            Swal.fire({ icon: "warning", title: "Arquivo não importado", text: erro.message });
        }
    });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        const r = await api_requisicao("DELETE", `/documento_modelo/${ids}`);
        if (!r.ok) return avisarErroApi(r, "Não foi possível remover");
        toastr["success"](r.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        abrirExportacao({ url: `${base()}/param/document_models/exportar/${formato}?${params}`, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
