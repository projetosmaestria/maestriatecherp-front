import { criarListagem, escapar, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, recalcularSaldo } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";

const CHAVE_FILTROS = "creditos_clientes_filtros";
const CHAVE_AVANCADO = "creditos_clientes_filtro_avancado";
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inicioDoMes = () => `${hoje().slice(0, 8)}01`;
// Abre no mês atual (o desktop abria só o dia de hoje)
const PADRAO = () => ({ texto: "", cliente: "", cliente_texto: "", data_inicial: inicioDoMes(), data_final: "", tipo: "", caracteristica: "", origem: "" });
let filtroAvancado = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        cliente: $("#filtro_cliente").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        tipo: $("#filtro_tipo").val() || "",
        caracteristica: $("#filtro_caracteristica").val() || "",
        origem: $("#filtro_origem").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function mostrarCliente(codigo, texto) {
    $("#filtro_cliente").val(codigo || "");
    $("#filtro_cliente_texto").val(codigo ? texto : "");
    $("#btnLimparCliente").toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    mostrarCliente(f.cliente, f.cliente_texto);
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    ["tipo", "caracteristica", "origem"].forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        // Opção que não existe mais volta a "Todos" (os seletores segmentados se acertam ao recarregar a grid)
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), cliente_texto: $("#filtro_cliente_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { salvos = null; }
    aplicarFiltros(salvos || PADRAO());
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.data_inicial || f.data_final) {
        const br = (d) => d.split("-").reverse().join("/");
        partes.push(f.data_inicial && f.data_final ? `${br(f.data_inicial)} a ${br(f.data_final)}` : f.data_inicial ? `desde ${br(f.data_inicial)}` : `até ${br(f.data_final)}`);
    }
    if (f.cliente) partes.push($("#filtro_cliente_texto").val());
    if (f.tipo) partes.push(f.tipo === "C" ? "créditos" : "débitos");
    if (f.caracteristica) partes.push(f.caracteristica === "E" ? "especiais" : "normais");
    if (f.origem) partes.push($("#filtro_origem option:selected").text().toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "lançamento" : "lançamentos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Saldos do período (resumo da API) e, com um cliente escolhido, o saldo dele e a diferença com os lançamentos. */
async function mostrarSaldos(resumo) {
    const r = resumo || {};
    $("#saldo_anterior").text(resumo ? moeda(r.anterior) : "—");
    $("#saldo_creditos").text(resumo ? moeda(r.creditos) : "—");
    $("#saldo_debitos").text(resumo ? moeda(r.debitos) : "—");
    $("#saldo_final").text(resumo ? moeda(r.final) : "—").toggleClass("text-danger", !!resumo && r.final < 0);
    const cliente = $("#filtro_cliente").val();
    const $aviso = $("#saldo_cliente");
    if (!cliente) return $aviso.addClass("d-none").empty();
    const c = await api_get(`/credito_cliente/cliente/${cliente}`).catch(() => null);
    if (!c || String(c.codigo) !== String($("#filtro_cliente").val())) return;
    const diferenca = Math.abs(Number(c.diferenca) || 0) >= 0.005;
    $aviso.removeClass("d-none").html(`
        <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
            <div><b>${escapar(c.codigo)} - ${escapar(c.nome)}</b>: saldo de crédito <b class="${c.saldo < 0 ? "text-danger" : ""}">${moeda(c.saldo)}</b>
                · liberado ${moeda(c.liberado)}${diferenca ? ` · <span class="text-danger">difere em ${moeda(c.diferenca)} da soma dos lançamentos (${moeda(c.saldo_lancamentos)})</span>` : ""}</div>
            ${diferenca ? `<button type="button" class="btn btn-sm btn-outline-primary" id="btnRecalcularCliente"><i class="fas fa-calculator mr-1"></i>Recalcular saldo</button>` : ""}
        </div>`);
}

/** Lançamentos que não podem ser excluídos (409 da API): nenhum dos selecionados foi excluído. */
function avisarBloqueados(resultado) {
    const itens = (resultado.dados && resultado.dados.erros) || [];
    return Swal.fire({
        icon: "warning",
        title: "Nenhum lançamento foi excluído",
        html: `<p class="text-left">Lançamento gerado ou usado numa baixa de recebimento ou gerado por uma nota fiscal não pode ser excluído aqui. Desmarque estes e exclua os demais:</p>`
            + (itens.length ? `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : `<p class="text-left small">${escapar(resultado.mensagem)}</p>`),
        confirmButtonColor: "#758da6",
        confirmButtonText: "Entendi",
    });
}

$(async function () {
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "creditos_clientes",
        catalogo: "/credito_cliente/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/credito_cliente/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("creditos_clientes")]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            aoCarregar: (total, resumo) => { descreverFiltros(total); mostrarSaldos(resumo); },
            colunas: colunasEscolhidas(colunasGrid),
        }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "creditos_clientes", estado: colunasGrid, aoAplicar: montarGrid }));

    // Prévia: clique na linha abre ao lado; duplo clique ou Enter abre o lançamento
    const previa = criarPrevia();
    const abrirLancamento = (codigo) => { location.href = `${window.base_url || ""}/financial/client_credits/view/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-creditos-lista", tabela: () => tabela, abrir: abrirLancamento });

    // Extrato de um cliente: escolhe o cliente no filtro e mostra todos os lançamentos dele
    const filtrarCliente = (codigo, texto) => {
        mostrarCliente(codigo, texto);
        $("#filtro_data_inicial, #filtro_data_final").val("");
        previa.fechar();
        recarregar();
    };
    ligarAcoes({ registro: (codigo) => registros.get(String(codigo)), filtrarCliente, recarregar });

    $("#btnBuscarCliente, #filtro_cliente_texto").on("click", () => buscarCliente({
        titulo: "Filtrar pelo cliente",
        params: {},
        aoSelecionar: (r) => { mostrarCliente(r.codigo, textoCliente(r)); recarregar(); },
        aoLimpar: () => { mostrarCliente("", ""); recarregar(); },
        temValor: () => !!$("#filtro_cliente").val(),
    }));
    $("#btnLimparCliente").on("click", () => { mostrarCliente("", ""); recarregar(); });
    $("#saldo_cliente").on("click", "#btnRecalcularCliente", async () => {
        if (await recalcularSaldo($("#filtro_cliente").val())) recarregar();
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_tipo, #filtro_caracteristica, #filtro_origem").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $("#grid-lista").on("change", "#datatable-creditos-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Exclusão dos selecionados: tudo ou nada (lançamento de baixa ou nota responde 409 com a lista)
    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const resultado = await api_requisicao("DELETE", "/credito_cliente/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) return avisarBloqueados(resultado);
            avisarErroApi(resultado, "Não foi possível excluir");
            return;
        }
        toastr["success"](resultado.mensagem || "Lançamento(s) excluído(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        previa.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os lançamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), cliente_texto: $("#filtro_cliente_texto").val() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data", direcao });
        const url = `${window.base_url || ""}/financial/client_credits/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
