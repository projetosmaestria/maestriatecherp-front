import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoes, lembrar, registro, abrirTitulo } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarImovel, textoImovel } from "../../helpers/buscas/imovel.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Imobiliária > Relatórios gerenciais > Recebimentos por imóvel (desktop: u_relRecebimentoPorImovel.pas): títulos de
 * aluguel do período. Filtros na tela, como o desktop: tipo de data e período (obrigatório; de início o mês atual por
 * vencimento), empresa, imóvel, locatário, proprietário, pagamento, situação do recebimento, tipo de loja e "não
 * repassados", mais o agrupamento e a ordem do relatório; filtro avançado, colunas escolhidas, totais, prévia lateral do
 * título, menu "Mais ações" e exportação (o PDF segue o relatório do desktop, com subtotal por grupo).
 */

const TELA = "recebimentos_imovel";
const CHAVE_FILTROS = "recebimentos_imovel_filtros";
const CHAVE_AVANCADO = "recebimentos_imovel_filtro_avancado";
const SELETORES = {
    tipo_data: "#filtro_tipo_data", data_inicio: "#filtro_data_inicio", data_fim: "#filtro_data_fim", filial: "#filtro_filial",
    imovel: "#filtro_imovel", locatario: "#filtro_locatario", proprietario: "#filtro_proprietario", pagamento: "#filtro_pagamento",
    situacao: "#filtro_situacao", tipo_loja: "#filtro_tipo_loja", nao_repassados: "#filtro_nao_repassados", agrupar: "#filtro_agrupar",
    ordem_data: "#filtro_ordem_data",
};
const BOTOES = { imovel: "Imovel", locatario: "Locatario", proprietario: "Proprietario" };
const LISTAS = ["tipo_data", "filial", "pagamento", "situacao", "tipo_loja", "nao_repassados", "agrupar", "ordem_data"];
let filtroAvancado = null;
const pad = (x) => String(x).padStart(2, "0");
const hoje = new Date();
let padrao = {
    tipo_data: "vencimento", ordem_data: "vencimento",
    data_inicio: `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-01`,
    data_fim: `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate())}`,
};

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
function problemaPeriodo() {
    const inicio = $("#filtro_data_inicio").val();
    const fim = $("#filtro_data_fim").val();
    if (!inicio || !fim) return "Informe a data inicial e a data final.";
    if (fim < inicio) return "A data final deve ser igual ou posterior à data inicial.";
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
    LISTAS.forEach((c) => $(SELETORES[c]).val(""));
    $("#filtro_tipo_data").val(padrao.tipo_data);
    $("#filtro_ordem_data").val(padrao.ordem_data);
    $("#filtro_data_inicio").val(padrao.data_inicio);
    $("#filtro_data_fim").val(padrao.data_fim);
    Object.keys(BOTOES).forEach((c) => mostrar(c, "", ""));
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        LISTAS.forEach((c) => {
            const valor = String(salvos[c] ?? "");
            if ($(`${SELETORES[c]} option`).filter((_, o) => o.value === valor).length) $(SELETORES[c]).val(valor);
        });
        ["data_inicio", "data_fim"].forEach((c) => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(salvos[c] || ""))) $(SELETORES[c]).val(salvos[c]); });
        Object.keys(BOTOES).forEach((c) => mostrar(c, /^\d+$/.test(String(salvos[c] || "")) ? salvos[c] : "", salvos[`${c}_texto`] || ""));
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totais }) {
    const f = lerFiltros();
    const br = (d) => String(d || "").split("-").reverse().join("/");
    const partes = [`${$("#filtro_tipo_data option:selected").text().toLowerCase()} de ${br(f.data_inicio)} a ${br(f.data_fim)}`];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    Object.keys(BOTOES).forEach((c) => { if (f[c]) partes.push($(`#filtro_${c}_texto`).val()); });
    ["pagamento", "situacao", "tipo_loja", "nao_repassados"].forEach((c) => { if (f[c]) partes.push($(`${SELETORES[c]} option:selected`).text().toLowerCase()); });
    if (f.agrupar) partes.push(`agrupado por ${$("#filtro_agrupar option:selected").text().toLowerCase()}`);
    if (f.avancado) partes.push("filtro avançado");
    const nome = f.agrupar === "proprietario" ? ["linha", "linhas"] : ["título", "títulos"];
    $("#resumo_filtros").removeClass("text-danger").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? nome[0] : nome[1]} · ${partes.join(" · ")}`);
    $("#totais_recebimentos").html(total
        ? `<span title="Somas dos títulos filtrados">Valor: <b class="grid-numero">${moeda(totais.valor)}</b> · Juros: <b class="grid-numero">${moeda(totais.juros)}</b>
            · Multa: <b class="grid-numero">${moeda(totais.multa)}</b> · Desconto: <b class="grid-numero">${moeda(totais.desconto)}</b>
            · Valor pago: <b class="grid-numero">${moeda(totais.valor_pago)}</b></span>
            ${f.agrupar === "proprietario" && Number(totais.titulos) !== total ? `<div class="text-muted">Títulos de mais de um proprietário aparecem uma vez em cada grupo: ${Number(totais.titulos).toLocaleString("pt-BR")} títulos em ${total.toLocaleString("pt-BR")} linhas.</div>` : ""}`
        : "");
}

/** Empresas liberadas (filtro "Empresa") e o período inicial (o mês atual, como o desktop). */
async function carregarOpcoes() {
    const resposta = await api_get("/recebimento_imovel/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    if (resposta && resposta.data_inicio && resposta.data_fim) {
        padrao = { ...padrao, data_inicio: resposta.data_inicio, data_fim: resposta.data_fim, tipo_data: resposta.tipo_data || padrao.tipo_data, ordem_data: resposta.ordem_data || padrao.ordem_data };
    }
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
            $("#totais_recebimentos").html("");
            return;
        }
        if (tabela) tabela.ajax.reload();
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/recebimento_imovel/filtros",
        nomeSingular: "título",
        nomePlural: "títulos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => (problemaPeriodo() ? Promise.resolve(null) : api_get("/recebimento_imovel/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null))),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros (e os selecionados, se houver) e a ordem atual da grid. */
    const urlExportacao = (formato) => {
        const [coluna, direcao] = tabela.order()[0] || [];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        Object.keys(BOTOES).forEach((c) => { if (filtros[c]) complemento[`${c}_nome`] = $(`#filtro_${c}_texto`).val(); });
        const ids = [...new Set(selecionados())];
        if (ids.length) complemento.ids = ids.join(",");
        if (coluna !== undefined && ordenacao[coluna]) Object.assign(complemento, { ordem: ordenacao[coluna], direcao });
        const params = new URLSearchParams({ ...filtros, ...complemento });
        return `${window.base_url || ""}/realty/property_receipts/exportar/${formato}?${params}`;
    };

    const painel = criarPainelDetalhe({ chave: "recebimentos_imovel", carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoes();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar,
            aoErro: (mensagem) => { if (mensagem) $("#resumo_filtros").addClass("text-danger").text(mensagem); $("#totais_recebimentos").html(""); },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_data_inicio, #filtro_data_fim").on("change", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    // Como o desktop: ao trocar a data inicial, a final vai para o fim daquele mês
    $("#filtro_data_inicio").on("change", function () {
        const v = $(this).val();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        const [a, m] = v.split("-").map(Number);
        $("#filtro_data_fim").val(`${a}-${pad(m)}-${pad(new Date(a, m, 0).getDate())}`);
    });
    LISTAS.forEach((c) => $(SELETORES[c]).on("change", recarregar));

    // Imóvel, locatário e proprietário: buscas compartilhadas (incluem inativos)
    const escolher = (campo, abrir, texto, titulo, extra = {}) => {
        $(`#btnBuscar${BOTOES[campo]}, #filtro_${campo}_texto`).on("click", () => abrir({
            titulo, params: {}, ...extra, temValor: () => !!$(`#filtro_${campo}`).val(),
            aoSelecionar: (r) => { mostrar(campo, r.codigo, texto(r)); recarregar(); },
            aoLimpar: () => { mostrar(campo, "", ""); recarregar(); },
        }));
        $(`#btnLimpar${BOTOES[campo]}`).on("click", () => { mostrar(campo, "", ""); recarregar(); });
    };
    escolher("imovel", buscarImovel, textoImovel, "Selecionar imóvel", { params: () => ($("#filtro_filial").val() ? { filial: $("#filtro_filial").val() } : {}) });
    escolher("locatario", buscarCliente, textoCliente, "Selecionar locatário");
    escolher("proprietario", buscarFornecedor, textoFornecedor, "Selecionar proprietário");

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
            if (tabela) tabela.order([]);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha (ou em "Ver") abre o painel lateral; duplo clique ou Enter abre o título
    ligarPreviaGrid({
        painel, container: "#datatable-list-recebimentos", grid: "#datatable-recebimentos-lista", tabela: () => tabela,
        abrir: (codigo) => { const r = registro(codigo); if (r) abrirTitulo(r); },
    });
    $("#datatable-list-recebimentos").on("click", ".btn-ver-recebimento", function (e) {
        e.preventDefault();
        e.stopPropagation();
        painel.abrir(String($(this).data("id")));
    });

    // Exporta todos os títulos dos filtros (ou só os selecionados) com a ordem atual
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const problema = problemaPeriodo();
        if (problema) return Swal.fire({ icon: "info", title: "Período", text: problema });
        const formato = $(this).data("formato");
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
        return null;
    });

    $("#filtro_texto").trigger("focus");
});
