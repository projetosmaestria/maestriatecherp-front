import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoes, lembrar, registro, abrirOrdem } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarImovel, textoImovel } from "../../helpers/buscas/imovel.js";
import { buscarServico, textoServico } from "../../helpers/buscas/servico.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Relatórios gerenciais > Movimento de aluguel por período (desktop: u_relMovimentoAluguel.pas): o
 * movimento das ordens de faturamento de aluguel, uma linha por ordem × locação × imóvel × proprietário. Filtros na tela,
 * como o desktop: período pelo vencimento inicial da ordem (obrigatório; de início o mês atual; ao trocar a data inicial,
 * a final vai para o fim do mês), empresa, proprietário, locatário, imóvel e serviço; filtro avançado, colunas
 * escolhidas, totais, prévia lateral com os lançamentos e os títulos gerados, "Mais ações" e exportação (XLSX/CSV da
 * grid, o PDF do desktop com "Exibir taxa" e "Total por proprietário" e a planilha anual).
 */

const TELA = "movimento_aluguel";
const CHAVE_FILTROS = "movimento_aluguel_filtros";
const CHAVE_AVANCADO = "movimento_aluguel_filtro_avancado";
const CHAVE_PDF = "movimento_aluguel_pdf";
const SELETORES = {
    data_inicio: "#filtro_data_inicio", data_fim: "#filtro_data_fim", filial: "#filtro_filial",
    proprietario: "#filtro_proprietario", locatario: "#filtro_locatario", imovel: "#filtro_imovel", servico: "#filtro_servico",
};
const BOTOES = { proprietario: "Proprietario", locatario: "Locatario", imovel: "Imovel", servico: "Servico" };
let filtroAvancado = null;
const pad = (x) => String(x).padStart(2, "0");
const fimDoMes = (a, m) => `${a}-${pad(m)}-${pad(new Date(a, m, 0).getDate())}`;
const hoje = new Date();
let padrao = { data_inicio: `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-01`, data_fim: fimDoMes(hoje.getFullYear(), hoje.getMonth() + 1) };

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val() !== "" && $(seletor).val() !== null) filtros[campo] = $(seletor).val(); });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

/** Período obrigatório e em ordem, como o desktop: devolve a mensagem do problema ou "". */
function problemaPeriodo({ mesmoAno = false } = {}) {
    const inicio = $("#filtro_data_inicio").val();
    const fim = $("#filtro_data_fim").val();
    if (!inicio || !fim) return "Informe a data inicial e a data final.";
    if (fim < inicio) return "A data final deve ser igual ou posterior à data inicial.";
    if (mesmoAno && inicio.slice(0, 4) !== fim.slice(0, 4)) return "A planilha mostra os meses de um ano: escolha um período dentro do mesmo ano.";
    return "";
}

function mostrar(campo, codigo, texto) {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${BOTOES[campo]}`).toggleClass("d-none", !codigo);
}

function guardarFiltros() {
    try {
        const salvos = { texto: $("#filtro_texto").val().trim() };
        Object.entries(SELETORES).forEach(([campo, seletor]) => { salvos[campo] = $(seletor).val() || ""; });
        Object.keys(BOTOES).forEach((c) => { salvos[`${c}_texto`] = $(`#filtro_${c}_texto`).val(); });
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvos));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    $("#filtro_filial").val("");
    $("#filtro_data_inicio").val(padrao.data_inicio);
    $("#filtro_data_fim").val(padrao.data_fim);
    Object.keys(BOTOES).forEach((c) => mostrar(c, "", ""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) {
            $("#filtro_texto").val(salvos.texto || "");
            const valor = String(salvos.filial ?? "");
            $("#filtro_filial").val($("#filtro_filial option").filter((_, o) => o.value === valor).length ? valor : "");
            ["data_inicio", "data_fim"].forEach((c) => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(salvos[c] || ""))) $(SELETORES[c]).val(salvos[c]); });
            Object.keys(BOTOES).forEach((c) => mostrar(c, /^\d+$/.test(String(salvos[c] || "")) ? salvos[c] : "", salvos[`${c}_texto`] || ""));
        }
        const pdf = JSON.parse(localStorage.getItem(CHAVE_PDF) || "null");
        if (pdf) {
            $("#pdf_exibir_taxa").prop("checked", !!pdf.taxa);
            $("#pdf_total_proprietario").prop("checked", !!pdf.proprietario);
        }
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totais }) {
    const f = lerFiltros();
    const br = (d) => String(d || "").split("-").reverse().join("/");
    const partes = [`vencimento de ${br(f.data_inicio)} a ${br(f.data_fim)}`];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    Object.keys(BOTOES).forEach((c) => { if (f[c]) partes.push($(`#filtro_${c}_texto`).val()); });
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").removeClass("text-danger").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "linha" : "linhas"} · ${partes.join(" · ")}`);
    const valor = (rotulo, v) => `${rotulo}: <b class="grid-numero">${moeda(v)}</b>`;
    $("#totais_movimento").html(total
        ? `<span title="Somas das linhas filtradas">${[valor("Bruto", totais.bruto), valor("Desconto", totais.desconto), valor("Locação", totais.parcela),
            valor("I.R.", totais.ir), valor("Outros", totais.outros), valor("Taxa adm.", totais.taxa)].join(" · ")}</span>
            <div class="text-muted">${Number(totais.ordens || 0).toLocaleString("pt-BR")} ordem(ns) · ${Number(totais.proprietarios || 0).toLocaleString("pt-BR")} proprietário(s)</div>`
        : "");
}

/** Empresas liberadas (filtro "Empresa") e o período inicial (o mês atual). */
async function carregarOpcoes() {
    const resposta = await api_get("/movimento_aluguel/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    if (resposta && resposta.data_inicio && resposta.data_fim) padrao = { data_inicio: resposta.data_inicio, data_fim: resposta.data_fim };
    return resposta || {};
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        const problema = problemaPeriodo();
        $("#filtro_data_inicio, #filtro_data_fim").toggleClass("is-invalid", !!problema);
        if (problema) {
            $("#resumo_filtros").addClass("text-danger").text(problema);
            $("#totais_movimento").html("");
            return;
        }
        if (tabela) tabela.ajax.reload();
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/movimento_aluguel/filtros",
        nomeSingular: "linha",
        nomePlural: "linhas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => (problemaPeriodo() ? Promise.resolve(null) : api_get("/movimento_aluguel/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null))),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros (e os selecionados, se houver), a ordem atual e as opções do PDF. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        Object.keys(BOTOES).forEach((c) => { if (filtros[c]) complemento[`${c}_nome`] = $(`#filtro_${c}_texto`).val(); });
        const ids = [...new Set(selecionados())];
        if (ids.length && formato !== "anual") complemento.ids = ids.join(",");
        if (coluna !== undefined && ordenacao[coluna]) Object.assign(complemento, { ordem: ordenacao[coluna], direcao });
        if (formato === "pdf") {
            complemento.exibir_taxa = $("#pdf_exibir_taxa").is(":checked") ? "S" : "N";
            complemento.total_proprietario = $("#pdf_total_proprietario").is(":checked") ? "S" : "N";
        }
        const params = new URLSearchParams({ ...filtros, ...complemento });
        return `${window.base_url || ""}/realty/rent_movement/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "movimento_aluguel", carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoes();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar,
            aoErro: (mensagem) => { if (mensagem) $("#resumo_filtros").addClass("text-danger").text(mensagem); $("#totais_movimento").html(""); },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    const depois = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); };
    $("#filtro_texto").on("input", depois);
    $("#filtro_data_fim").on("change", depois);
    // Como o desktop: ao trocar a data inicial, a final vai para o fim daquele mês
    $("#filtro_data_inicio").on("change", function () {
        const v = $(this).val();
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
            const [a, m] = v.split("-").map(Number);
            $("#filtro_data_fim").val(fimDoMes(a, m));
        }
        depois();
    });
    $("#filtro_filial").on("change", recarregar);

    // Proprietário, locatário, imóvel e serviço: buscas compartilhadas (incluem inativos)
    const escolher = (campo, abrir, texto, titulo, extra = {}) => {
        $(`#btnBuscar${BOTOES[campo]}, #filtro_${campo}_texto`).on("click", () => abrir({
            titulo, params: {}, ...extra, temValor: () => !!$(`#filtro_${campo}`).val(),
            aoSelecionar: (r) => { mostrar(campo, r.codigo, texto(r)); recarregar(); },
            aoLimpar: () => { mostrar(campo, "", ""); recarregar(); },
        }));
        $(`#btnLimpar${BOTOES[campo]}`).on("click", () => { mostrar(campo, "", ""); recarregar(); });
    };
    escolher("proprietario", buscarFornecedor, textoFornecedor, "Selecionar proprietário");
    escolher("locatario", buscarCliente, textoCliente, "Selecionar locatário");
    escolher("imovel", buscarImovel, textoImovel, "Selecionar imóvel", { params: () => ($("#filtro_filial").val() ? { filial: $("#filtro_filial").val() } : {}) });
    escolher("servico", buscarServico, textoServico, "Selecionar serviço");

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        if (tabela) tabela.order([]);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre a ordem de locação
    ligarPreviaGrid({
        painel, container: "#datatable-list-movimento", grid: "#datatable-movimento-lista", tabela: () => tabela,
        abrir: (chave) => { const r = registro(chave); if (r) abrirOrdem(r); },
    });
    $("#datatable-list-movimento").on("click", ".btn-ver-movimento", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });

    // Opções do PDF dentro do menu Exportar: marcar não fecha o menu e fica guardado para a próxima vez
    $(".opcoes-pdf").on("click", (e) => e.stopPropagation());
    $("#pdf_exibir_taxa, #pdf_total_proprietario").on("change", () => {
        try {
            localStorage.setItem(CHAVE_PDF, JSON.stringify({ taxa: $("#pdf_exibir_taxa").is(":checked"), proprietario: $("#pdf_total_proprietario").is(":checked") }));
        } catch (e) { /* armazenamento indisponível */ }
    });

    // Exporta todas as linhas dos filtros (ou só as selecionadas) com a ordem atual; a planilha anual, sempre na hora
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const problema = problemaPeriodo({ mesmoAno: formato === "anual" });
        if (problema) return Swal.fire({ icon: "info", title: "Período", text: problema });
        const titulo = $(".tela-cabecalho h1").first().text().trim();
        if (formato === "anual") return abrirExportacao({ url: urlExportacao(formato), formato: "xlsx", total: 0, titulo });
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo });
        return null;
    });

    $("#filtro_texto").trigger("focus");
});
