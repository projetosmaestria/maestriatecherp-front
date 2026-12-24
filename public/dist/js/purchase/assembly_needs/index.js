import { criarListagem, colunaMontar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo, definirFiltrosPrevia } from "./utils/detalhe.js";
import { registro, negado, itensDe, gerarLote, acrescentarLote } from "./utils/lote.js";
import { criarMontagem } from "./utils/criar_montagem.js";
import * as montar from "./utils/montar.js";

/*
 * Compras e Estoque > Montagem > Necessidades de montagem (desktop NecProducao.pas, permissão 335): listagem no padrão
 * das telas (filtros na tela salvos na aba, filtro avançado, colunas, seleção, prévia, Mais ações e exportação). A conta é feita na API
 * (/necessidade_montagem); "Montar" é editável na grid e fica no sessionStorage (utils/montar.js). Com os marcados:
 * gerar um lote novo ou acrescentar a um lote aberto do setor (utils/lote.js), pelo formulário do lote; ou "Criar
 * Montagem", que junta os itens de um pedido num produto montado (utils/criar_montagem.js).
 */

const CHAVE_FILTROS = "necessidade_montagem_filtros";
const CHAVE_AVANCADO = "necessidade_montagem_filtro_avancado";
const PADRAO = {
    texto: "", setor: null, situacao: "aberto,parcial", empresa: "", cliente: "", cliente_nome: "", vendedor: "", vendedor_nome: "",
    data_pedido_inicial: "", data_pedido_final: "", data_cadastro_inicial: "", data_cadastro_final: "", considerar: true, acabados: true, destacados: false,
};
let opcoes = null;
let filtroAvancado = null;

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        setor: $("#filtro_setor").val() || "",
        situacao: $("#filtro_situacao").val() || "aberto,parcial",
        empresa: $("#filtro_empresa").val() || "",
        cliente: $("#filtro_cliente").val() || "",
        cliente_nome: $("#filtro_cliente").val() ? $("#filtro_cliente_texto").text() : "",
        vendedor: $("#filtro_vendedor").val() || "",
        vendedor_nome: $("#filtro_vendedor").val() ? $("#filtro_vendedor_texto").text() : "",
        data_pedido_inicial: $("#filtro_data_pedido_inicial").val() || "",
        data_pedido_final: $("#filtro_data_pedido_final").val() || "",
        data_cadastro_inicial: $("#filtro_data_cadastro_inicial").val() || "",
        data_cadastro_final: $("#filtro_data_cadastro_final").val() || "",
        considerar: $("#filtro_considerar").is(":checked"),
        acabados: $("#filtro_acabados").is(":checked"),
        destacados: $("#filtro_destacados").is(":checked"),
    };
}

/** Parâmetros da API (opções viram S/N). */
function parametros(f = lerFiltrosTela(), comAvancado = true) {
    const avancado = comAvancado && filtroAvancado && filtroAvancado.definicao();
    return {
        texto: f.texto, setor: f.setor, situacao: f.situacao, empresa: f.empresa, cliente: f.cliente, vendedor: f.vendedor,
        data_pedido_inicial: f.data_pedido_inicial, data_pedido_final: f.data_pedido_final, data_cadastro_inicial: f.data_cadastro_inicial, data_cadastro_final: f.data_cadastro_final,
        considerar: f.considerar ? "S" : "N", acabados: f.acabados ? "S" : "N", destacados: f.destacados ? "S" : "",
        avancado: avancado ? JSON.stringify(avancado) : "",
    };
}

const diasAtras = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); return d.toLocaleDateString("sv-SE"); };

/** Marca o atalho de período que corresponde às datas do pedido (Todos, 90 dias, 1 ano ou Datas). */
function sincronizarPeriodo() {
    const inicio = $("#filtro_data_pedido_inicial").val();
    const fim = $("#filtro_data_pedido_final").val();
    const atalho = ["90", "365"].find((d) => !fim && inicio === diasAtras(Number(d)));
    $("#filtro_periodo").val(!inicio && !fim ? "" : atalho || "datas");
}

const definirBusca = (campo, codigo, texto) => {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).text(codigo ? texto : "Todos");
};

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    const setor = f.setor === null || f.setor === undefined ? String((opcoes && opcoes.padrao_setor) || "") : String(f.setor);
    $("#filtro_setor").val($(`#filtro_setor option[value="${setor}"]`).length ? setor : "");
    $("#filtro_situacao").val(f.situacao || "aberto,parcial");
    $("#filtro_empresa").val($(`#filtro_empresa option[value="${f.empresa || ""}"]`).length ? f.empresa || "" : "");
    definirBusca("cliente", f.cliente, f.cliente_nome);
    definirBusca("vendedor", f.vendedor, f.vendedor_nome);
    ["data_pedido_inicial", "data_pedido_final", "data_cadastro_inicial", "data_cadastro_final"].forEach((c) => $(`#filtro_${c}`).val(f[c] || ""));
    $("#filtro_considerar").prop("checked", f.considerar !== false);
    $("#filtro_acabados").prop("checked", f.acabados !== false);
    $("#filtro_destacados").prop("checked", !!f.destacados);
    $("#filtro_situacao").trigger("change.segmentos");
    sincronizarPeriodo();
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function descreverFiltros(r) {
    const f = lerFiltrosTela();
    const total = r && r.total ? Number(r.total) : 0;
    const t = (r && r.totais) || {};
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    partes.push(f.setor ? $("#filtro_setor option:selected").text() : "todos os setores");
    if (f.empresa) partes.push($("#filtro_empresa option:selected").text());
    if (f.cliente) partes.push(`cliente ${f.cliente_nome}`);
    if (f.vendedor) partes.push(`vendedor ${f.vendedor_nome}`);
    if (f.data_pedido_inicial || f.data_pedido_final) partes.push("data do pedido");
    if (f.data_cadastro_inicial || f.data_cadastro_final) partes.push("data de cadastro");
    if (f.destacados) partes.push("só destacados");
    if (!f.acabados) partes.push("todos os tipos de produto");
    if (!f.considerar) partes.push("sem considerar o estoque");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "item" : "itens"}${t.com_necessidade !== undefined ? ` (${t.com_necessidade} com necessidade)` : ""} · ${partes.join(" · ")}`);
    const n = montar.quantos();
    const avisos = [];
    if (!f.setor) avisos.push('<i class="fas fa-info-circle mr-1"></i>Para gerar um lote, escolha o setor de origem: o lote é de um setor só.');
    if (n) avisos.push(`<i class="fas fa-pen mr-1"></i>${n} ${n === 1 ? "quantidade alterada" : "quantidades alteradas"} na coluna Montar (valem no lote e na exportação). <a href="#" id="desfazer_montar">Voltar todas ao sugerido</a>`);
    $("#aviso_tela").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
}

async function carregarOpcoes() {
    opcoes = await api_get("/necessidade_montagem/opcoes", {}).catch(() => null);
    if (!opcoes) {
        opcoes = { setores: [], empresas: [], padrao_setor: 0 };
        toastr["error"]("Não foi possível carregar os setores. Recarregue a página.");
    }
    const variasEmpresas = opcoes.setores.some((s) => s.filial !== (opcoes.setores[0] || {}).filial);
    $("#filtro_setor").append(opcoes.setores.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}${variasEmpresas ? ` (${escapar(s.empresa || `empresa ${s.filial}`)})` : ""}</option>`).join(""));
    $("#filtro_empresa").append(opcoes.empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome}`)}</option>`).join(""));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };
    const desmarcar = () => { if (tabela) tabela.column(0).checkboxes.deselectAll(); };

    filtroAvancado = criarFiltroAvancado({
        tela: "necessidade_montagem",
        catalogo: "/necessidade_montagem/filtros",
        nomeSingular: "item",
        nomePlural: "itens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/necessidade_montagem/", { ...parametros(lerFiltrosTela(), false), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { desmarcar(); recarregar(); },
    });
    const [, , colunasGrid] = await Promise.all([carregarOpcoes(), filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("necessidade_montagem")]);
    aplicarFiltros({ ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) });
    definirFiltrosPrevia(() => parametros());

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecao = () => {
        const n = selecionados().length;
        $("#qtd_lote").text(n ? `(${n})` : "");
        $("#cabecalho_exportar").text(n ? `Os ${n} ${n === 1 ? "item marcado" : "itens marcados"}` : "Com os filtros e as quantidades da grid");
    };

    let listagem = null;
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = listagem = criarListagem({ getFiltros: () => parametros(), aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecao);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "necessidade_montagem", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-necessidade-montagem").on("change", "#datatable-necessidade-montagem input[type=checkbox]", () => setTimeout(atualizarSelecao));

    let temporizador = null;
    const comPausa = () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); };
    $("#filtro_texto").on("input", comPausa);
    $("#filtro_setor, #filtro_situacao, #filtro_empresa, #filtro_considerar, #filtro_acabados, #filtro_destacados, #filtro_data_pedido_inicial, #filtro_data_pedido_final, #filtro_data_cadastro_inicial, #filtro_data_cadastro_final")
        .on("change", () => { desmarcar(); recarregar(); });
    $("#filtro_data_pedido_inicial, #filtro_data_pedido_final").on("change", sincronizarPeriodo);
    $("#filtro_periodo").on("change", function () {
        const valor = $(this).val();
        if (valor === "datas") { $("#filtro_data_pedido_inicial").trigger("focus"); return; }
        $("#filtro_data_pedido_inicial").val(valor ? diasAtras(Number(valor)) : "");
        $("#filtro_data_pedido_final").val("");
        desmarcar();
        recarregar();
    });

    const escolher = (campo, buscar, texto, titulo) => buscar({
        titulo,
        aoSelecionar: (r) => { definirBusca(campo, r.codigo, texto(r)); recarregar(); },
        aoLimpar: () => { definirBusca(campo, "", ""); recarregar(); },
        temValor: () => !!$(`#filtro_${campo}`).val(),
    });
    const ligarBusca = (campo, fn) => {
        $(`#filtro_${campo}_buscar, #filtro_${campo}_texto`).on("click", fn);
        $(`#filtro_${campo}_texto`).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
    };
    ligarBusca("cliente", () => escolher("cliente", buscarCliente, textoCliente, "Filtrar pelo cliente"));
    ligarBusca("vendedor", () => escolher("vendedor", buscarColaborador, textoColaborador, "Filtrar pelo vendedor"));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        montar.limpar();
        listagem.recalcularNaProxima();
        aplicarFiltros({ ...PADRAO });
        tabela.column(0).checkboxes.deselectAll();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // "Montar" editável: grava ao sair do campo (ou Enter) e redesenha a célula
    const redesenharMontar = (chave) => {
        const o = registro(chave);
        if (o) $(`.nm-montar-campo[data-chave="${chave}"]`).closest(".nm-montar").replaceWith(colunaMontar(o));
        const r = { total: tabela.page.info().recordsDisplay };
        descreverFiltros(r);
    };
    $("#datatable-list-necessidade-montagem").on("change", ".nm-montar-campo", function () {
        const chave = String($(this).data("chave"));
        const o = registro(chave);
        if (!o) return;
        let valor = Math.max(Number(String($(this).val()).replace(",", ".")) || 0, 0);
        if (o.fracionavel === "N" && valor % 1) {
            valor = Math.ceil(valor);
            toastr["info"](`A unidade ${o.unidade} aceita só quantidade inteira: ajustado para ${valor}.`);
        }
        montar.definir(chave, valor, o.montar);
        redesenharMontar(chave);
    });
    $("#datatable-list-necessidade-montagem").on("keydown", ".nm-montar-campo", function (e) { if (e.key === "Enter") { e.preventDefault(); $(this).trigger("change").trigger("blur"); } });
    $("#datatable-list-necessidade-montagem").on("click", ".nm-montar, .nm-montar *", (e) => e.stopPropagation());
    $("#datatable-list-necessidade-montagem").on("click", ".nm-voltar-sugerido", function (e) {
        e.preventDefault();
        montar.voltar($(this).data("chave"));
        redesenharMontar(String($(this).data("chave")));
    });
    $(document).on("click", "#desfazer_montar", (e) => {
        e.preventDefault();
        montar.limpar();
        tabela.ajax.reload(null, false);
    });

    // Prévia: clique na linha (ou "Ver"); duplo clique ou Enter abre o produto
    const painel = criarPainelDetalhe({ chave: "necessidade_montagem", carregar: carregarResumo, desenhar: desenharResumo });
    const abrirProduto = (chave) => {
        const o = registro(chave);
        if (o && !negado("produto")) location.href = `${base()}/general/products/view/${encodeURIComponent(o.produto)}`;
    };
    ligarPreviaGrid({ painel, container: "#datatable-list-necessidade-montagem", grid: "#datatable-necessidade-montagem", tabela: () => tabela, abrir: abrirProduto });
    $("#datatable-list-necessidade-montagem").on("click", ".nm-ver-previa", function (e) {
        e.stopPropagation();
        painel.abrir(String($(this).data("chave")));
    });

    // Lote com os marcados (ou com um item, pelo "Mais ações" e pela prévia)
    const setorFiltro = () => $("#filtro_setor").val() || "";
    $("#btnGerarLote").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        gerarLote(itensDe(selecionados()), setorFiltro());
    });
    $("#btnAcrescentarLote").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        acrescentarLote(itensDe(selecionados()), setorFiltro());
    });
    $("#btnCriarMontagem").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        criarMontagem(selecionados(), {
            setores: opcoes.setores, setor: setorFiltro(),
            aoCriar: () => { desmarcar(); listagem.recalcularNaProxima(); tabela.ajax.reload(null, false); },
        });
    });
    $(document).on("click", "[data-acao-necessidade]", (e) => {
        e.preventDefault();
        const acao = String($(e.currentTarget).data("acao-necessidade"));
        const chave = String($(e.currentTarget).data("codigo"));
        const o = registro(chave);
        if (!o) return;
        // Um item só: o setor do lote é o do pedido
        if (acao === "previa") painel.abrir(chave);
        else if (acao === "gerar") gerarLote(itensDe([chave]), setorFiltro() || o.setor);
        else if (acao === "acrescentar") acrescentarLote(itensDe([chave]), setorFiltro() || o.setor);
        else if (acao === "produto") abrirProduto(chave);
        else if (acao === "lotes" && !negado("lotes")) {
            // Filtro da listagem de lotes (assembly_batch/index.js): abertos com o produto
            try { sessionStorage.setItem("lotes_montagem_filtros", JSON.stringify({ situacao: "A", produto: String(o.produto), produto_texto: `${o.produto} - ${o.descricao}` })); } catch (x) { /* só não filtra */ }
            location.href = `${base()}/purchase/assembly_batch`;
        }
    });

    // Exporta os marcados (ou todos os itens dos filtros) com a ordem e as quantidades editadas
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "asc"];
        const f = lerFiltrosTela();
        const marcados = selecionados();
        const extras = {
            colunas: colunasGrid.atuais.join(","), avancado_texto: filtroAvancado.definicao() ? filtroAvancado.descricao() : "",
            montar: JSON.stringify(montar.editados()), modelo: $(this).data("modelo") || "", linhas: marcados.join(","),
            cliente_nome: f.cliente ? f.cliente_nome : "", vendedor_nome: f.vendedor ? f.vendedor_nome : "",
            empresa_nome: f.empresa && f.empresa !== "qualquer" ? $("#filtro_empresa option:selected").text() : "",
        };
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...parametros(), ...extras, ordem: ordenacao[coluna] || "previsao", direcao }).filter(([, v]) => v !== "" && v !== undefined)));
        abrirExportacao({ url: `${base()}/purchase/assembly_needs/exportar/${formato}?${params}`, formato, total: marcados.length || tabela.page.info().recordsDisplay, titulo: "Necessidades de montagem" });
    });

    $("#filtro_texto").trigger("focus");
});

