import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, moeda, dataBr, qtd } from "../../helpers/acoes_registro.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarOrdemProducao, textoOrdemProducao } from "../../helpers/buscas/ordem_producao.js";
import { buscarVenda, textoVenda } from "../../helpers/buscas/venda.js";

/*
 * Compras e Estoque > Estoque > Relatório de transferências (desktop VENDAS/RelMvtoInterno.pas, permissão 052.01).
 * Transferências entre setores e requisições do período, na ordem do desktop (situação, data, efetivação, código), com
 * os filtros do desktop, os produtos de cada movimentação e o valor pelo custo médio (053.08) ou pelo preço de uma
 * tabela (053.09). Com uma ordem de produção (OP) ou um pedido escolhido, o período é opcional. Totais do filtro inteiro e grid paginada no servidor (API /relatorio_transferencias).
 */

const CHAVE_FILTROS = "relatorio_transferencias_filtros";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Mês atual, só transferências (como o menu do desktop), sem produtos
const padrao = () => {
    const d = new Date();
    return {
        tipo: "T", data_inicial: iso(new Date(d.getFullYear(), d.getMonth(), 1)), data_final: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
        situacao: "", origem: "", destino: "", centro_custo: "", requerente: "", requerente_texto: "",
        producao: "", producao_texto: "", com_producao: false, pedido: "", pedido_texto: "", produtos: false, valor: "nenhum", tabela: "",
    };
};
// Rótulos dos setores: na requisição, a origem é o setor da baixa e o destino o setor requisitante (como o desktop)
const ROTULOS_SETOR = {
    T: ["Setor de origem", "Setor de destino"],
    Q: ["Setor da baixa", "Setor requisitante"],
    TODOS: ["Origem/baixa", "Destino/requisitante"],
};
const ORIGEM_VALOR = { custo: "custo médio gravado no item", preco: "preço da tabela escolhida" };
const COR_SITUACAO = { A: "badge-warning", R: "badge-info", E: "badge-success", C: "badge-secondary", X: "badge-dark" };

let tabela = null;
let resposta = null;
let erroFiltro = "";

// api_get devolve um texto ("HTTP error: 422") quando a API recusa, em vez de lançar
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const textoSelecionado = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text() : "");

function lerFiltrosTela() {
    return {
        tipo: $("#filtro_tipo").val() || "T",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        situacao: $("#filtro_situacao").val() || "",
        origem: $("#filtro_origem").val() || "",
        destino: $("#filtro_destino").val() || "",
        centro_custo: $("#filtro_centro_custo").val() || "",
        requerente: $("#filtro_requerente").val() || "",
        requerente_texto: $("#filtro_requerente_texto").val() || "",
        producao: $("#filtro_producao").val() || "",
        producao_texto: $("#filtro_producao").data("texto") || "",
        com_producao: $("#filtro_com_producao").is(":checked"),
        pedido: $("#filtro_pedido").val() || "",
        pedido_texto: $("#filtro_pedido").data("texto") || "",
        produtos: $("#filtro_produtos").is(":checked"),
        valor: $("#filtro_valor").val() || "nenhum",
        tabela: $("#filtro_tabela").val() || "",
    };
}

/** Parâmetros da API (vazios saem). O valor só vale com os produtos. */
function parametros(f = lerFiltrosTela()) {
    const valor = f.produtos ? f.valor : "nenhum";
    const p = {
        tipo: f.tipo, data_inicial: f.data_inicial, data_final: f.data_final, situacao: f.situacao, origem: f.origem, destino: f.destino,
        centro_custo: f.centro_custo, requerente: f.requerente, producao: f.producao,
        com_producao: f.com_producao && !f.producao ? "1" : "", pedido: f.pedido, produtos: f.produtos ? "1" : "", valor, tabela: valor === "preco" ? f.tabela : "",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

function problemaFiltro(f) {
    if (!f.producao && !f.pedido && (!f.data_inicial || !f.data_final)) return "Informe a data inicial e a data final do movimento, ou escolha uma OP ou um pedido.";
    if (f.data_inicial && f.data_final && f.data_inicial > f.data_final) return "A data inicial não pode ser depois da data final.";
    if (f.produtos && f.valor === "preco" && !f.tabela) return "Escolha a tabela de preços.";
    return "";
}

function definirRequerente(codigo, texto) {
    $("#filtro_requerente").val(codigo || "");
    $("#filtro_requerente_texto").val(codigo ? texto : "").attr("title", codigo ? texto : "");
    $("#btnLimparRequerente").toggleClass("d-none", !codigo);
}

/** OP ou pedido: o campo aceita o número digitado ou o escolhido na busca (o texto da busca descreve o filtro). */
function definirNumero(campo, codigo, texto = "") {
    const numero = String(codigo || "").replace(/\D/g, "").replace(/^0+/, "");
    $(`#filtro_${campo}`).val(numero).data("texto", numero ? texto : "").attr("title", numero ? texto : "");
    $(campo === "producao" ? "#btnLimparProducao" : "#btnLimparPedido").toggleClass("d-none", !numero);
}

/** Valor do select só quando a opção existe (filtro salvo com um setor que saiu da lista volta para "Todos"). */
function selecionar(id, valor) {
    $(`#${id}`).val(valor || "");
    if ($(`#${id}`).val() === null) $(`#${id}`).val($(`#${id} option:first`).val());
}

function aplicarFiltros(f) {
    selecionar("filtro_tipo", f.tipo);
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    ["situacao", "origem", "destino", "centro_custo", "valor", "tabela"].forEach((c) => selecionar(`filtro_${c}`, f[c]));
    definirRequerente(f.requerente, f.requerente_texto);
    definirNumero("producao", f.producao, f.producao_texto);
    definirNumero("pedido", f.pedido, f.pedido_texto);
    $("#filtro_com_producao").prop("checked", !!f.com_producao);
    $("#filtro_produtos").prop("checked", !!f.produtos);
    ajustarCampos();
}

/** Rótulos dos setores pelo tipo e os campos do valor (só com os produtos; tabela só com o preço). */
function ajustarCampos() {
    const [origem, destino] = ROTULOS_SETOR[$("#filtro_tipo").val()] || ROTULOS_SETOR.T;
    $("#rotulo_origem").text(origem);
    $("#rotulo_destino").text(destino);
    const produtos = $("#filtro_produtos").is(":checked");
    const temValor = $("#filtro_valor option").length > 1;
    $(".rt-com-produtos").toggleClass("d-none", !produtos || !temValor);
    $(".rt-com-preco").toggleClass("d-none", !produtos || $("#filtro_valor").val() !== "preco");
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/* ---------------------------------------------------------------- resumo e totais */

function textoPeriodo(f) {
    if (f.data_inicial && f.data_final) return `movimento de ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`;
    if (f.data_inicial) return `movimento a partir de ${dataBr(f.data_inicial)}`;
    return f.data_final ? `movimento até ${dataBr(f.data_final)}` : "todas as datas";
}

function descrever() {
    const f = lerFiltrosTela();
    const partes = [$("#filtro_tipo option:selected").text().toLowerCase(), textoPeriodo(f)];
    [["situacao", ""], ["origem", $("#rotulo_origem").text()], ["destino", $("#rotulo_destino").text()], ["centro_custo", "Centro de custo"]].forEach(([c, rotulo]) => {
        if (f[c]) partes.push(rotulo ? `${rotulo.toLowerCase()}: ${textoSelecionado(`filtro_${c}`)}` : textoSelecionado(`filtro_${c}`).toLowerCase());
    });
    if (f.requerente) partes.push(`requerente: ${f.requerente_texto}`);
    if (f.producao) partes.push(f.producao_texto || `OP ${f.producao}`);
    else if (f.com_producao) partes.push("só com OP");
    if (f.pedido) partes.push((f.pedido_texto || `Pedido ${f.pedido}`));
    $("#resumo_filtros").text(erroFiltro || `${plural(resposta ? resposta.total : 0, "movimentação", "movimentações")} · ${partes.join(" · ")}`)
        .toggleClass("text-danger", !!erroFiltro);

    const t = resposta && resposta.totais;
    const valor = resposta && resposta.valor !== "nenhum" ? resposta.valor : "";
    $("#totais_transferencias").html(!t || !t.movimentos ? "" : [
        `<span>Movimentações: <b>${t.movimentos.toLocaleString("pt-BR")}</b></span>`,
        `<span>Itens: <b>${t.itens.toLocaleString("pt-BR")}</b></span>`,
        valor ? `<span>Total ${valor === "custo" ? "pelo custo médio" : `pelo preço (${escapar(textoSelecionado("filtro_tabela"))})`}: <b>${moeda(t.valor)}</b></span>` : "",
    ].join(""));
    $("#legenda_valor").toggleClass("d-none", !valor);
    $("#legenda_valor_origem").text(ORIGEM_VALOR[valor] || "");
}

/* ---------------------------------------------------------------- grid */

const comCodigo = (codigo, nome) => (Number(codigo) ? `${escapar(codigo)} - ${escapar(nome)}` : "");

/** OP com o produto fabricado (a excluída fica só com o número) e o pedido da movimentação. */
function opEPedido(o) {
    const op = Number(o.producao) ? `<div>OP ${escapar(o.producao)}</div>${o.producao_descricao ? `<div class="grid-subtitulo">${comCodigo(o.producao_produto, o.producao_descricao)}</div>` : ""}` : "";
    return `${op}${Number(o.pedido) ? `<div${op ? ' class="grid-subtitulo"' : ""}>Pedido ${escapar(o.pedido)}</div>` : ""}` || "-";
}

/** Com os produtos na grid não sobra largura para a coluna: a OP e o pedido ficam abaixo da origem e do destino. */
function linhaOpEPedido(o) {
    const partes = [Number(o.producao) ? `OP ${escapar(o.producao)}` : "", Number(o.pedido) ? `Pedido ${escapar(o.pedido)}` : ""].filter(Boolean);
    return partes.length ? `<div class="grid-subtitulo" title="${escapar(o.producao_descricao || "")}">${partes.join(" · ")}</div>` : "";
}

function listaProdutos(o) {
    if (!o.produtos) return "";
    if (!o.produtos.length) return '<span class="text-muted">Sem produtos</span>';
    const comValor = resposta && resposta.valor !== "nenhum";
    const itens = o.produtos.map((p) => {
        const ident = [p.referencia, p.codigo_barras].filter(Boolean).join(" · ");
        const conta = comValor ? ` × ${moeda(p.unitario)} = <b>${moeda(p.total)}</b>` : "";
        // Unidade com fator (caixa com 10, por exemplo): o valor é da unidade base, então o fator aparece na conta
        const fator = Number(p.fator) > 1 ? ` <small class="text-muted" title="Fator da unidade">(× ${qtd(p.fator, 4)})</small>` : "";
        return `<li><span>${escapar(p.produto)} - ${escapar(p.descricao)}${ident ? ` <small class="text-muted">(${escapar(ident)})</small>` : ""}</span>`
            + `<span class="rt-valor">${qtd(p.quantidade, 4)} ${escapar(p.unidade)}${fator}${conta}</span></li>`;
    }).join("");
    const total = comValor ? `<li class="rt-total"><span>${plural(o.total_itens, "item", "itens")}</span><span>${moeda(o.total_valor)}</span></li>` : "";
    return `<ul class="rt-lista">${itens}${total}</ul>`;
}

const COLUNAS = [
    { rotulo: "Código", classe: "text-nowrap", prioridade: 1, celula: (o) => `<span class="grid-numero">${escapar(o.codigo)}</span><div class="grid-subtitulo">${escapar(o.tipo_texto)}</div>` },
    { rotulo: "Movimento", classe: "text-nowrap", prioridade: 2, celula: (o) => `<span class="grid-numero">${dataBr(o.data_mov)}</span>`
        + (o.data_efetuacao ? `<div class="grid-subtitulo" title="Data da efetivação ou do cancelamento">Efet./canc. ${dataBr(o.data_efetuacao)}</div>` : "") },
    { rotulo: "Origem → destino", classe: "grid-quebra", prioridade: 1, celula: (o) => `<div>${comCodigo(o.origem, o.origem_nome) || "-"}</div><div class="grid-subtitulo">→ ${comCodigo(o.destino, o.destino_nome) || "-"}</div>${o.produtos ? linhaOpEPedido(o) : ""}` },
    { rotulo: "Requerente", classe: "grid-quebra", celula: (o) => comCodigo(o.requerente, o.requerente_nome)
        + (o.responsavel ? `<div class="grid-subtitulo" title="Responsável">Resp.: ${comCodigo(o.responsavel, o.responsavel_nome)}</div>` : "") },
    { rotulo: "OP / pedido", classe: "grid-quebra", prioridade: 2, celula: opEPedido },
    { rotulo: "Centro de custo", classe: "grid-quebra", celula: (o) => comCodigo(o.centro_custo, o.centro_custo_nome) },
    { rotulo: "Situação", classe: "text-nowrap", prioridade: 2, celula: (o) => `<span class="badge ${COR_SITUACAO[o.situacao] || "badge-light"}">${escapar(o.situacao_texto)}</span>` },
    { rotulo: "Produtos", classe: "rt-col-produtos", prioridade: 3, celula: listaProdutos },
];

/** Mensagem da recusa da API: o api_get só devolve "HTTP error: N". */
function mensagemDaApi(r) {
    const texto = String(r || "");
    if (texto.includes("403")) return "Você não tem acesso ao relatório, ao valor escolhido ou à tabela de preços.";
    if (texto.includes("422")) return "Confira o período e a tabela de preços.";
    return "";
}

function montarGrid() {
    const comProdutos = $("#filtro_produtos").is(":checked");
    const colunas = COLUNAS.filter((c) => c.rotulo !== (comProdutos ? "OP / pedido" : "Produtos"));
    if (tabela) { tabela.destroy(); tabela = null; }
    $("#datatable-list-transferencias").html(`
        <table id="datatable-transferencias" class="table grid-padrao">
            <thead><tr>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-transferencias").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório do desktop
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Buscando as movimentações…", emptyTable: "Nenhuma movimentação no período." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: colunas.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 4 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            erroFiltro = problemaFiltro(lerFiltrosTela());
            if (erroFiltro) { resposta = null; vazio(); return; }
            api_get("/relatorio_transferencias/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(mensagemDaApi(r));
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => colunas.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Relatório de transferências:", erro);
                    resposta = null;
                    erroFiltro = (erro && erro.message) || "Não foi possível buscar as movimentações agora. Tente novamente.";
                    vazio();
                    toastr["error"](erroFiltro);
                });
        },
    });
    tabela.on("draw", descrever);
}

function recarregar({ refazerGrid = false } = {}) {
    guardarFiltros();
    ajustarCampos();
    if (refazerGrid || !tabela) montarGrid();
    else tabela.ajax.reload();
}

/* ---------------------------------------------------------------- opções e eventos */

const opcao = (codigo, nome) => `<option value="${escapar(codigo)}">${escapar(nome)}</option>`;

async function carregarOpcoes() {
    const r = await api_get("/relatorio_transferencias/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) { toastr["error"]("Não foi possível carregar as opções da tela."); return; }
    $("#filtro_situacao").append((r.situacoes || []).map((s) => opcao(s.codigo, s.nome)).join(""));
    const setores = (r.setores || []).map((s) => opcao(s.codigo, `${s.codigo} - ${s.nome}${s.ativo === "N" ? " (inativo)" : ""}`)).join("");
    $("#filtro_origem, #filtro_destino").append(setores);
    $("#filtro_centro_custo").append((r.centros_custo || []).map((c) => opcao(c.codigo, `${c.codigo} - ${c.nome}${c.ativo === "N" ? " (inativo)" : ""}`)).join(""));
    if (r.pode_custo) $("#filtro_valor").append(opcao("custo", "Custo médio"));
    if (r.pode_preco && (r.tabelas || []).length) {
        $("#filtro_valor").append(opcao("preco", "Preço de venda"));
        $("#filtro_tabela").append(r.tabelas.map((t) => opcao(t.codigo, `${t.codigo} - ${t.descricao}`)).join(""));
    }
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });
    montarGrid();

    $("#filtro_tipo, #filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_origem, #filtro_destino, #filtro_centro_custo, #filtro_valor, #filtro_tabela, #filtro_com_producao")
        .on("change", () => recarregar());
    // Mostrar ou esconder os produtos muda as colunas da grid
    $("#filtro_produtos").on("change", () => recarregar({ refazerGrid: true }));

    $("#btnBuscarRequerente, #filtro_requerente_texto").on("click", () => buscarColaborador({
        titulo: "Requerente",
        params: {},
        aoSelecionar: (c) => { definirRequerente(c.codigo, textoColaborador(c)); recarregar(); },
        aoLimpar: () => { definirRequerente("", ""); recarregar(); },
        temValor: () => !!$("#filtro_requerente").val(),
    }));
    $("#btnLimparRequerente").on("click", () => { definirRequerente("", ""); recarregar(); });

    ["producao", "pedido"].forEach((campo) => $(`#filtro_${campo}`).on("change", function () { definirNumero(campo, this.value); recarregar(); }));
    $("#btnBuscarProducao").on("click", () => buscarOrdemProducao({
        situacao: "",
        aoSelecionar: (o) => { definirNumero("producao", o.codigo, textoOrdemProducao(o)); recarregar(); },
        aoLimpar: () => { definirNumero("producao", ""); recarregar(); },
        temValor: () => !!$("#filtro_producao").val(),
    }));
    $("#btnBuscarPedido").on("click", () => buscarVenda({
        tela: "pedidos",
        aoSelecionar: (r) => { definirNumero("pedido", r.codigo, textoVenda(r)); recarregar(); },
        aoLimpar: () => { definirNumero("pedido", ""); recarregar(); },
        temValor: () => !!$("#filtro_pedido").val(),
    }));
    $("#btnLimparProducao").on("click", () => { definirNumero("producao", ""); recarregar(); });
    $("#btnLimparPedido").on("click", () => { definirNumero("pedido", ""); recarregar(); });

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(padrao());
        recarregar({ refazerGrid: true });
    });

    // Exporta todas as movimentações do filtro (PDF agrupado como o desktop, Excel e CSV)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const atual = lerFiltrosTela();
        const problema = problemaFiltro(atual);
        if (problema) { toastr["warning"](problema); return; }
        const params = {
            ...parametros(atual),
            situacao_nome: textoSelecionado("filtro_situacao"),
            origem_nome: textoSelecionado("filtro_origem"),
            destino_nome: textoSelecionado("filtro_destino"),
            centro_custo_nome: textoSelecionado("filtro_centro_custo"),
            producao_nome: atual.producao_texto,
            pedido_nome: atual.pedido_texto,
            requerente_nome: atual.requerente ? atual.requerente_texto : "",
            tabela_nome: atual.produtos && atual.valor === "preco" ? textoSelecionado("filtro_tabela") : "",
        };
        const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/transfer_report/exportar/${formato}?${busca}`, formato, tabela, titulo: "Relatório de transferências" });
    });
});
