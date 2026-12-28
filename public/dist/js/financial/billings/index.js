import { criarListagem, SITUACOES_NFE } from "./utils/listagem.js";
import { Transmitir } from "./transmitir.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesFaturamento } from "./utils/acoes.js";
import { abrirGeracaoEtiquetas } from "../../helpers/etiquetas.js";
import { transmitirLote } from "./utils/alteracoes.js";
import { abrirGnreLote } from "./utils/gnre_lote.js";
import { abrirCorreiosLote } from "./utils/correios_lote.js";
import { abrirPrecode } from "./utils/precode.js";
import { exportarInformacoesFiscais, atualizarImpostosXml } from "./utils/documentos.js";
import { ligarCartaPelaChave } from "./utils/carta_correcao.js";
import { abrirSituacaoSefaz } from "./utils/situacao_sefaz.js";
import { avisoPermissao } from "../../helpers/permissao.js";

const CHAVE_FILTROS = "faturamentos_filtros";
const CHAVE_AVANCADO = "faturamentos_filtro_avancado";
let filtroAvancado = null;
const CAMPOS = ["texto", "ent_sai", "filial", "serie", "situacao_nfe", "data_inicial", "data_final"];

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; }
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Notas que impedem a exclusão (409 da API): nenhuma das selecionadas foi excluída. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhum dos selecionados foi excluído. Não podem ser excluídos:" : "Não pode ser excluído:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">O Maestria ERP só exclui notas sem NF-e transmitida, com os títulos em aberto e sem outros movimentos. Desmarque essas notas e exclua as demais; as que têm NF-e autorizada devem ser canceladas, e as com outros movimentos, excluídas pelo SAX desktop.</p>`;
    return Swal.fire({
        icon: "warning",
        title: "Faturamento não excluído",
        html,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

function dataBr(d) {
    return d ? d.split("-").reverse().join("/") : "";
}

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.ent_sai) partes.push(f.ent_sai === "E" ? "entradas" : "saídas");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.serie) partes.push("série " + $("#filtro_serie option:selected").text());
    if (f.situacao_nfe) partes.push("NF-e " + (SITUACOES_NFE[f.situacao_nfe] || {}).texto.toLowerCase());
    if (f.data_inicial || f.data_final) partes.push([dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a ") || "");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");

    // Totais como o desktop: registros só com 033.22 e soma do total das notas só com 033.23 (sem eles, o cadeado mostra o aviso)
    const t = totais || {};
    const cadeado = (aviso, texto) => `<a href="#" class="text-muted" data-sem-permissao="${escapar(aviso)}">${texto} <i class="fas fa-lock" aria-hidden="true"></i></a>`;
    const nome = total === 1 ? "faturamento" : "faturamentos";
    const qtd = !totais || t.registros !== null ? `${total.toLocaleString("pt-BR")} ${nome}` : cadeado(t.aviso_registros, "Total de registros");
    const valor = !totais ? "" : t.valores !== null
        ? `total ${Number(t.valores).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : cadeado(t.aviso_valores, "Soma dos valores");
    $("#resumo_filtros").html([qtd, valor, ...partes.map(escapar)].filter(Boolean).join(" · "));
    // Sem 033.22 o contador do rodapé da grid também some
    $("#datatable-list-faturamentos .dataTables_info").toggleClass("invisible", !!totais && t.registros === null);
}

async function carregarEmpresas(selecionada) {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").html('<option value="">Todas</option>' + lista
        .map((e) => `<option value="${e.codigo}">${$("<span>").text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`).html()}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

async function carregarSeries(filial, selecionada) {
    const params = { limit: 200, offset: 0 };
    if (filial) params.filial = filial;
    const resposta = await api_get("/serie/", params).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_serie").html('<option value="">Todas</option>' + lista
        .map((s) => `<option value="${s.codigo}">${$("<span>").text(`${s.nome}${filial ? "" : ` (empresa ${s.filial})`}`).html()}</option>`).join(""));
    $("#filtro_serie").val(selecionada || "");
}

$(async function () {
    const salvos = filtrosSalvos();
    CAMPOS.filter((c) => !["filial", "serie"].includes(c)).forEach((c) => $("#filtro_" + c).val(salvos[c] || ""));
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da nota (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "faturamentos",
        catalogo: "/faturamentos/filtros",
        nomeSingular: "faturamento",
        nomePlural: "faturamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const params = { avancado: JSON.stringify(definicao), somente_total: 1 };
            Object.entries(lerFiltrosRapidos()).forEach(([k, v]) => { if (v !== "") params[k] = v; });
            return api_get("/faturamentos/", params).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([
        carregarEmpresas(salvos.filial).then(() => carregarSeries(salvos.filial, salvos.serie)),
        filtroAvancado.restaurar(lerAvancadoSalvo()),
        carregarColunasGrid("faturamentos"),
    ]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Excluir${qtd ? ` (${qtd})` : " selecionados"}`
        );
        $("#btnEtiquetas").html(`<i class="fas fa-tags mr-1"></i> Etiquetas${qtd ? ` (${qtd})` : ""}`);
        $("#btnGnreLote").html(`<i class="fas fa-file-invoice text-secondary mr-2"></i>${qtd ? `Guias GNRE das notas marcadas (${qtd})` : "Guias GNRE das notas filtradas"}`);
        $("#btnTransmitirLote").html(`<i class="fas fa-paper-plane mr-1"></i> Transmitir${qtd ? ` (${qtd})` : ""}`);
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "faturamentos", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ent_sai, #filtro_serie, #filtro_situacao_nfe, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#filtro_filial").on("change", async () => {
        await carregarSeries($("#filtro_filial").val(), "");
        recarregar();
    });

    $("#btnLimparFiltros").on("click", async () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(""));
        await carregarSeries("", "");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do faturamento: o clique na linha abre o painel lateral; duplo clique ou Enter abre o faturamento
    ligarAcoesFaturamento();
    const painel = criarPainelDetalhe({ chave: "faturamentos", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-faturamentos", grid: "#datatable-faturamentos-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/financial/billings/view/" + codigo; },
    });

    $("#datatable-list-faturamentos").on("change", "#datatable-faturamentos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se alguma nota não puder ser excluída, a API não exclui nenhuma e responde 409 com os motivos
        const resultado = await api_requisicao("DELETE", "/faturamentos/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível excluir");
        }

        toastr["success"](resultado.mensagem || "Faturamento(s) excluído(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Transmissão da NF-e (notas não transmitidas)
    $(document).on("click", ".btn-transmitir-lista", function () {
        $("#nota_id").val($(this).data("id"));
    });
    $("#transmitirButton").on("click", () => Transmitir($("#nota_id").val()));

    // Itens fiscais das notas filtradas (033.05) e atualização dos impostos pelos XML (033.44)
    const negar = (acao) => {
        const aviso = avisoPermissao(acao);
        if (aviso) Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        return !!aviso;
    };
    $("#btnExportarFiscais").on("click", (e) => {
        e.preventDefault();
        if (negar("exportar-fiscais")) return;
        const filtros = lerFiltros();
        if (filtros.avancado) filtros.avancado_texto = filtroAvancado.descricao();
        exportarInformacoesFiscais(filtros);
    });
    $("#btnImpostosXml").on("click", (e) => {
        e.preventDefault();
        if (!negar("impostos-xml")) atualizarImpostosXml().then(() => tabela.ajax.reload(null, false));
    });

    // Transmissão em lote das notas marcadas (471.02 + 033.20; a API confere a 033.20 em cada nota)
    $("#btnTransmitirLote").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        transmitirLote(tabela.column(0).checkboxes.selected().toArray(), () => tabela.ajax.reload(null, false));
    });
    // Guias GNRE em lote (710.01): as notas marcadas ou, sem marcar, as dos filtros da grid
    $("#btnGnreLote").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        abrirGnreLote({ notas: tabela.column(0).checkboxes.selected().toArray(), filtros: lerFiltros(), aoMudar: () => tabela.ajax.reload(null, false) });
    });
    ligarCartaPelaChave($("#btnCartaChave"));
    $("#btnSituacaoSefaz").on("click", function () {
        if (!$(this).is("[data-sem-permissao]")) abrirSituacaoSefaz();
    });
    // Alterações pelo "Mais ações" (vendedores, dados, rastreamento, chave...): atualiza a grid e a prévia
    document.addEventListener("faturamento-alterado", () => {
        tabela.ajax.reload(null, false);
        if (painel.aberto()) painel.abrir(painel.atual());
    });

    // Etiquetas das notas selecionadas (helpers/etiquetas.js; a API confere 112.01 ou 033.11)
    $("#btnEtiquetas").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return toastr["info"]("Marque na grid as notas para imprimir as etiquetas.");
        abrirGeracaoEtiquetas({ origem: "FATURAMENTO", ids });
    });
    // Etiquetas dos Correios das notas marcadas (433.20), num PDF só
    $("#btnCorreiosLote").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const notas = tabela.column(0).checkboxes.selected().toArray();
        if (!notas.length) return toastr["info"]("Marque na grid as notas para gerar as etiquetas dos Correios.");
        if (notas.length > 50) return toastr["info"]("Marque até 50 notas por vez.");
        abrirCorreiosLote({ notas, aoMudar: () => tabela.ajax.reload(null, false) });
    });

    // Etiquetas de expedição da Precode das notas marcadas (433.01), num PDF só
    $("#btnPrecodeLote").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const notas = tabela.column(0).checkboxes.selected().toArray();
        if (!notas.length) return toastr["info"]("Marque na grid as notas para imprimir as etiquetas da Precode.");
        if (notas.length > 50) return toastr["info"]("Marque até 50 notas por vez.");
        abrirPrecode(notas);
    });

    // Exporta todos os faturamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/financial/billings/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
