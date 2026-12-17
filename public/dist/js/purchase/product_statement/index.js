import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd } from "../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Estoque > Extrato de produtos (desktop u_relExtratoProdutos.pas, permissão 059.01; custos com a 009.11,
 * fornecedor com a 474.01). Dois relatórios, paginados no servidor por setor e produto (API /extrato_produtos):
 *   extrato  saldo anterior, cada movimento do período com o saldo acumulado, totais e, se pedido, os pedidos de venda
 *            a entregar (saldo projetado);
 *   mapa     uma linha por setor e produto: estoque anterior, entradas, saídas, saldo, custos, última entrada e preços.
 */

const CHAVE_FILTROS = "extrato_produtos_filtros";
const BUSCAS = ["produto", "vendedor", "cliente", "fornecedor"];
const LISTAS = ["filtro_setor", "filtro_transacao", "filtro_grupo", "filtro_subgrupo", "filtro_marca"];

const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Padrões da API (opcoes.padroes); estes valem só se as opções não carregarem
const padraoLocal = () => {
    const hoje = dataISO(new Date());
    return { modo: "extrato", data_inicial: `${hoje.slice(0, 8)}01`, data_final: hoje, unidade: "entrada", situacao: "normal", estoque: "movimentou", custo: "medio", agrupar: "nenhum" };
};
const padrao = () => ({
    ...padraoLocal(), ...((opcoes && opcoes.padroes) || {}),
    filial: "", setor: "", tipo: "", ent_sai: "", transacao: "", serie: "", cfop: "", grupo: "", subgrupo: "", marca: "",
    produto: "", produto_texto: "", vendedor: "", vendedor_texto: "", cliente: "", cliente_texto: "", fornecedor: "", fornecedor_texto: "",
    pedidos: false, financeiro_real: false,
});

let opcoes = null;
let tabela = null;
let resposta = null;

const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const casasUnit = () => Math.max((opcoes && opcoes.casas && opcoes.casas.unitario) || 2, 2);
const q = (v) => qtd(v, casasQtd());
const unit = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casasUnit() });
const reais = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const dataBR = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || "")) ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const verCustos = () => !!(opcoes && opcoes.permissoes && opcoes.permissoes.custos);
const verFornecedor = () => !!(opcoes && opcoes.permissoes && opcoes.permissoes.fornecedor);
const comCodigo = (codigo, nome) => (Number(codigo) ? `${codigo} - ${nome || ""}` : nome || "");
const textoSelecionado = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");
const modoMapa = () => $("#filtro_modo").val() === "mapa";

function lerFiltrosTela() {
    const f = {
        modo: $("#filtro_modo").val() || "extrato",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        filial: $("#filtro_filial").val() || "",
        setor: $("#filtro_setor").val() || "",
        tipo: $("#filtro_tipo").val() || "",
        ent_sai: $("#filtro_ent_sai").val() || "",
        estoque: $("#filtro_estoque").val() || "movimentou",
        situacao: $("#filtro_situacao").val() || "normal",
        transacao: $("#filtro_transacao").val() || "",
        serie: $("#filtro_serie").val() || "",
        cfop: $("#filtro_cfop").val().trim(),
        grupo: $("#filtro_grupo").val() || "",
        subgrupo: $("#filtro_subgrupo").val() || "",
        marca: $("#filtro_marca").val() || "",
        unidade: $("#filtro_unidade").val() || "entrada",
        custo: $("#filtro_custo").val() || "medio",
        agrupar: $("#filtro_agrupar").val() || "nenhum",
        pedidos: $("#filtro_pedidos").is(":checked"),
        financeiro_real: $("#filtro_financeiro_real").is(":checked"),
    };
    for (const b of BUSCAS) {
        f[b] = $(`#filtro_${b}`).val() || "";
        f[`${b}_texto`] = f[b] ? $(`#filtro_${b}_texto`).val() : "";
    }
    return f;
}

/** Parâmetros da API (vazios saem). Fornecedor só com a 474.01, custo só com a 009.11, pedidos só no extrato. */
function parametros(f = lerFiltrosTela()) {
    const p = {
        modo: f.modo, data_inicial: f.data_inicial, data_final: f.data_final, filial: f.filial, setor: f.setor, tipo: f.tipo,
        ent_sai: f.ent_sai, estoque: f.estoque, situacao: f.situacao, transacao: f.transacao, serie: f.serie, cfop: f.cfop,
        grupo: f.grupo, subgrupo: f.subgrupo, marca: f.marca, unidade: f.unidade, custo: verCustos() ? f.custo : "", agrupar: f.agrupar,
        produto: f.produto, vendedor: f.vendedor, cliente: f.cliente, fornecedor: verFornecedor() ? f.fornecedor : "",
        pedidos: f.modo === "extrato" && f.pedidos ? "S" : "", financeiro_real: f.financeiro_real ? "S" : "",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

/** O que falta (ou está errado) para montar o relatório, ou "" quando os filtros estão completos. */
function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!opcoes || !opcoes.setores.length) return "Você não tem setores liberados para emitir este relatório.";
    if (!f.data_inicial || !f.data_final) return "Informe o período do movimento.";
    if (f.data_inicial > f.data_final) return "A data inicial do período é depois da data final.";
    if (f.cfop && !/^\d\.?\d{3}$/.test(f.cfop)) return "CFOP inválido: use quatro dígitos, como 5.102.";
    if (!f.setor && !setoresDaEmpresa(f.filial).length) return "A empresa escolhida não tem setores liberados para você.";
    return "";
}

const setoresDaEmpresa = (filial) => opcoes.setores.filter((s) => !filial || String(s.filial) === String(filial));
const variasEmpresas = (filial) => !filial && opcoes.empresas.length > 1;

/** Setores, transações e séries da empresa escolhida (sem empresa: todos os liberados). */
function preencherDaEmpresa(filial, f = {}) {
    const varias = variasEmpresas(filial);
    const daEmpresa = (lista) => lista.filter((o) => !filial || String(o.filial) === String(filial));
    const setores = daEmpresa(opcoes.setores);
    $("#filtro_setor").html('<option value=""></option>' + setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}`
        + `${varias && s.empresa ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join(""));
    const transacoes = daEmpresa(opcoes.transacoes);
    $("#filtro_transacao").html('<option value=""></option>' + transacoes.map((t) => `<option value="${t.valor}">${t.codigo} - ${escapar(t.nome)}`
        + `${t.ent_sai ? ` (${t.ent_sai === "E" ? "entrada" : t.ent_sai === "S" ? "saída" : escapar(t.ent_sai)})` : ""}${varias ? ` · empresa ${t.filial}` : ""}</option>`).join(""));
    const series = daEmpresa(opcoes.series);
    // A série é filtrada pelo código: com várias empresas, a mesma série pode aparecer em mais de uma
    const vistas = new Set();
    $("#filtro_serie").html('<option value="">Todas</option>' + series.filter((s) => !vistas.has(s.codigo) && vistas.add(s.codigo))
        .map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}</option>`).join(""));
    const manter = (id, valor) => {
        const existe = !!valor && $(`#${id} option`).filter(function () { return this.value === String(valor); }).length > 0;
        $(`#${id}`).val(existe ? String(valor) : "").trigger("change.select2");
    };
    manter("filtro_setor", f.setor);
    manter("filtro_transacao", f.transacao);
    manter("filtro_serie", f.serie);
}

/** Subgrupos do grupo escolhido (sem grupo: todos). */
function preencherSubgrupos(grupo, selecionado = "") {
    const lista = (opcoes.subgrupos || []).filter((s) => !grupo || String(s.valor).split(":")[0] === String(grupo));
    $("#filtro_subgrupo").html('<option value=""></option>' + lista.map((s) => `<option value="${escapar(s.valor)}">${escapar(s.texto)}</option>`).join(""));
    const existe = lista.some((s) => String(s.valor) === String(selecionado));
    $("#filtro_subgrupo").val(existe ? String(selecionado) : "").trigger("change.select2");
}

function definirBusca(nome, codigo, texto) {
    $(`#filtro_${nome}`).val(codigo || "");
    $(`#filtro_${nome}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${nome.charAt(0).toUpperCase()}${nome.slice(1)}`).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    const temOpcao = (lista, valor) => valor !== "" && valor !== undefined && valor !== null && (lista || []).some((o) => String(o.valor) === String(valor));
    $("#filtro_modo").val(temOpcao(opcoes.modos, f.modo) ? f.modo : "extrato");
    $("#filtro_data_inicial").val(f.data_inicial || padrao().data_inicial);
    $("#filtro_data_final").val(f.data_final || padrao().data_final);
    const existeEmpresa = opcoes.empresas.some((e) => String(e.codigo) === String(f.filial));
    $("#filtro_filial").val(existeEmpresa ? String(f.filial) : "");
    preencherDaEmpresa($("#filtro_filial").val(), f);
    $("#filtro_tipo").val(temOpcao(opcoes.tipos, f.tipo) ? f.tipo : "");
    $("#filtro_ent_sai").val(["E", "S"].includes(f.ent_sai) ? f.ent_sai : "");
    $("#filtro_estoque").val(temOpcao(opcoes.estoque, f.estoque) ? f.estoque : "movimentou");
    $("#filtro_situacao").val(temOpcao(opcoes.situacoes, f.situacao) ? f.situacao : "normal");
    $("#filtro_cfop").val(f.cfop || "");
    $("#filtro_grupo").val(temOpcao(opcoes.grupos, f.grupo) ? String(f.grupo) : "").trigger("change.select2");
    preencherSubgrupos($("#filtro_grupo").val(), f.subgrupo);
    $("#filtro_marca").val(temOpcao(opcoes.marcas, f.marca) ? String(f.marca) : "").trigger("change.select2");
    $("#filtro_unidade").val(temOpcao(opcoes.unidades, f.unidade) ? f.unidade : "entrada");
    $("#filtro_custo").val(f.custo === "ultimo" ? "ultimo" : "medio");
    $("#filtro_agrupar").val(temOpcao(opcoes.agrupamentos, f.agrupar) ? f.agrupar : "nenhum");
    $("#filtro_pedidos").prop("checked", !!f.pedidos);
    $("#filtro_financeiro_real").prop("checked", !!f.financeiro_real);
    for (const b of BUSCAS) definirBusca(b, b === "fornecedor" && !verFornecedor() ? "" : f[b], f[`${b}_texto`]);
    ajustarModo();
    contarMaisFiltros();
}

/** Campos que só valem num dos relatórios. */
function ajustarModo() {
    $(".xp-so-extrato").toggleClass("d-none", modoMapa());
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = [f.tipo, f.ent_sai, f.estoque !== "movimentou", f.situacao !== "normal", f.transacao, f.serie, f.cfop, f.vendedor, f.cliente,
        verFornecedor() && f.fornecedor, f.grupo, f.subgrupo, f.marca, f.unidade !== "entrada", verCustos() && f.custo !== "medio",
        f.agrupar !== "nenhum", f.modo === "extrato" && f.pedidos, f.financeiro_real].filter(Boolean).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Produto vindo de outra tela (?produto=código&produto_texto=...): abre o extrato dele. */
function filtrosDaUrl() {
    const p = new URLSearchParams(window.location.search);
    const produto = (p.get("produto") || "").trim();
    if (!/^[0-9A-Za-z_\-]{1,40}$/.test(produto)) return null;
    return { produto, produto_texto: (p.get("produto_texto") || `Produto ${produto}`).slice(0, 120) };
}

/** Resumo dos filtros, totais e notas de rodapé. */
function descrever() {
    const f = lerFiltrosTela();
    const problema = problemaDosFiltros(f);
    $("#aviso_extrato").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros, #notas_extrato").text("");
        $("#totais_extrato").html("");
        return;
    }
    const partes = [`${dataBR(f.data_inicial)} a ${dataBR(f.data_final)}`, f.setor ? `setor ${textoSelecionado("filtro_setor")}` : "todos os setores liberados"];
    if (f.produto) partes.push(f.produto_texto);
    if (f.tipo) partes.push(textoSelecionado("filtro_tipo"));
    if (f.ent_sai) partes.push(f.ent_sai === "E" ? "só entradas" : "só saídas");
    if (f.unidade !== "entrada") partes.push(textoSelecionado("filtro_unidade").toLowerCase());
    $("#resumo_filtros").text(partes.join(" · "));

    const t = resposta && resposta.totais;
    $("#totais_extrato").html(t ? [
        `<span>Produtos: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        t.blocos !== t.produtos ? `<span title="Cada produto aparece uma vez por setor">Produto/setor: <b>${t.blocos.toLocaleString("pt-BR")}</b></span>` : "",
        `<span>Movimentos: <b>${t.movimentos.toLocaleString("pt-BR")}</b></span>`,
    ].filter(Boolean).join("") : "");

    const ctx = resposta && resposta.contexto;
    const notas = [];
    if (!modoMapa()) notas.push("Notas canceladas e movimentos que não mexem no estoque aparecem em cinza e não mudam o saldo.");
    if (ctx && ctx.filtro_de_nota) notas.push("Com filtro de nota (transação, série, CFOP, vendedor, cliente, fornecedor ou situação), só entram os movimentos de faturamento.");
    if (ctx && !ctx.ver_custos) notas.push("Custos ocultos: falta a permissão 009.11.");
    if (ctx && ctx.financeiro_real) notas.push("Financeiro real: no faturamento ligado a um pedido, o valor é a média das notas do pedido que geraram financeiro.");
    $("#notas_extrato").text(notas.join(" "));
}

/* ---------------------------------------------------------------- grid */

const numero = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;

function celulaProduto(o) {
    const sub = [o.referencia ? `Ref. ${o.referencia}` : "", o.marca_nome, o.unidade ? `Unid. ${o.unidade}` : ""].filter(Boolean).map(escapar).join(" · ");
    return `<div class="grid-titulo">${escapar(o.produto)} - ${escapar(o.descricao)}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
}
const celulaSetor = (o) => `<span class="text-nowrap">${escapar(comCodigo(o.setor, o.setor_nome))}</span>`;

function colunas() {
    const num = "text-right text-nowrap";
    if (!modoMapa()) {
        return [
            { rotulo: "Setor", classe: "", prioridade: 6, celula: celulaSetor },
            { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
            { rotulo: "Saldo anterior", classe: num, prioridade: 4, celula: (o) => numero(o.saldo_anterior), titulo: "Estoque no setor antes do período" },
            { rotulo: "Entradas", classe: num, prioridade: 5, celula: (o) => numero(o.totais.entradas) },
            { rotulo: "Saídas", classe: num, prioridade: 5, celula: (o) => numero(o.totais.saidas) },
            { rotulo: "Saldo", classe: num, prioridade: 2, celula: (o) => numero(o.totais.saldo, true), titulo: "Saldo anterior + entradas − saídas que mexeram no estoque" },
            { rotulo: "Estoque atual", classe: num, prioridade: 3, celula: (o) => numero(o.totais.estoque_atual), titulo: "Estoque de hoje no setor" },
        ];
    }
    const c = [
        { rotulo: "Setor", classe: "", prioridade: 8, celula: celulaSetor },
        { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Estoque anterior", classe: num, prioridade: 4, celula: (o) => numero(o.saldo_anterior) },
        { rotulo: "Entradas", classe: num, prioridade: 5, celula: (o) => numero(o.entradas) },
        { rotulo: "Saídas", classe: num, prioridade: 5, celula: (o) => numero(o.saidas) },
        { rotulo: "Saldo", classe: num, prioridade: 2, celula: (o) => numero(o.saldo, true), titulo: "Estoque no fim do período" },
        { rotulo: "Estoque atual", classe: num, prioridade: 3, celula: (o) => numero(o.estoque_atual), titulo: "Estoque de hoje no setor" },
    ];
    if (verCustos()) {
        c.push({ rotulo: "Custo médio compras", classe: num, prioridade: 9, celula: (o) => `<span class="grid-numero">${unit(o.custo_medio_compras)}</span>`, titulo: "Custo médio das compras do período" });
        c.push({ rotulo: "Último custo", classe: num, prioridade: 7, celula: (o) => `<span class="grid-numero">${unit(o.ultimo_custo)}</span>`, titulo: "Custo da última compra até a data final" });
    }
    c.push({ rotulo: "Preço médio venda", classe: num, prioridade: 9, celula: (o) => `<span class="grid-numero">${unit(o.preco_medio_venda)}</span>${o.financeiro_real ? ' <i class="fas fa-coins text-muted" title="Com o financeiro real"></i>' : ""}` });
    c.push({ rotulo: "Última entrada", classe: "text-nowrap", prioridade: 10, celula: (o) => dataBR(o.ultima_entrada) || "—" });
    c.push({ rotulo: "Preço tabela", classe: num, prioridade: 10, celula: (o) => `<span class="grid-numero">${unit(o.preco_tabela)}</span>`, titulo: "Preço na tabela padrão" });
    return c;
}

/** Linha que ocupa a largura toda da grid (título de grupo, movimentos do produto). */
const linhaInteira = (classe, html) => `<tr class="${classe}"><td colspan="${tabela.columns(":visible").count()}">${html}</td></tr>`;

function marcasDoMovimento(m) {
    const marcas = [];
    if (m.cancelada) marcas.push('<span class="badge badge-secondary">Cancelada</span>');
    else if (!m.movimenta_estoque) marcas.push('<span class="badge badge-light border" title="Não mexe no estoque">Sem estoque</span>');
    if (m.financeiro_real) marcas.push('<span class="badge badge-info" title="Valor das notas do pedido que geraram financeiro">Fin. real</span>');
    return marcas.length ? ` ${marcas.join(" ")}` : "";
}

/** Tabela dos movimentos de um produto no setor: saldo anterior, movimentos, pedidos e total. */
function htmlMovimentos(o) {
    const temValor = o.movimentos.some((m) => m.valor_unitario !== undefined);
    const colsValor = temValor ? 2 : 0;
    const vazio = (n) => "<td></td>".repeat(n);
    const linhas = [`<tr class="xp-saldo-anterior"><td colspan="4">Saldo anterior em ${dataBR(lerFiltrosTela().data_inicial)}</td>${vazio(2 + colsValor)}<td class="num">${q(o.saldo_anterior)}</td></tr>`];
    for (const m of o.movimentos) {
        const obs = m.participante || m.transacao || "";
        const semDirecao = m.sem_direcao ? `<div class="text-muted">Sem entrada/saída: ${q(m.sem_direcao)}</div>` : "";
        linhas.push(`<tr class="${m.movimenta_estoque ? "" : "xp-sem-estoque"}">`
            + `<td class="text-nowrap">${dataBR(m.data)}</td>`
            + `<td>${escapar(m.tipo_nome)}${marcasDoMovimento(m)}${semDirecao}</td>`
            + `<td class="text-nowrap">${escapar(m.documento ? m.documento.texto : "")}</td>`
            + `<td>${escapar(obs)}${m.cfop ? ` <span class="text-muted">· CFOP ${escapar(m.cfop)}</span>` : ""}</td>`
            + `<td class="num">${m.entrada ? q(m.entrada) : ""}</td><td class="num">${m.saida ? q(m.saida) : ""}</td>`
            + (temValor ? `<td class="num">${m.valor_unitario !== undefined ? unit(m.valor_unitario) : ""}</td><td class="num">${m.valor_total !== undefined ? reais(m.valor_total) : ""}</td>` : "")
            + `<td class="num">${m.movimenta_estoque ? q(m.saldo) : ""}</td></tr>`);
    }
    for (const p of o.pedidos || []) {
        linhas.push(`<tr class="xp-pedido"><td class="text-nowrap">${dataBR(p.data)}</td><td>Pedido a entregar</td><td class="text-nowrap">Pedido nº ${p.pedido}</td>`
            + `<td>${escapar(comCodigo(p.cliente, p.cliente_nome))}</td><td></td><td class="num">${q(p.quantidade)}</td>${vazio(colsValor)}<td class="num">${q(p.saldo)}</td></tr>`);
    }
    const t = o.totais;
    const projetado = (o.pedidos || []).length ? ` · Pedidos: ${q(t.pedidos)} · Saldo projetado: <span class="${t.saldo_projetado < 0 ? "text-danger" : ""}">${q(t.saldo_projetado)}</span>` : "";
    linhas.push(`<tr class="xp-total"><td colspan="4">${plural(t.movimentos, "movimento", "movimentos")} · Estoque atual no setor: ${q(t.estoque_atual)}${projetado}</td>`
        + `<td class="num">${q(t.entradas)}</td><td class="num">${q(t.saidas)}</td>${vazio(colsValor)}<td class="num">${q(t.saldo)}</td></tr>`);
    const custos = verCustos() && o.custo_medio_atual !== undefined
        ? `<div class="text-muted small mt-1">Custo médio atual: ${unit(o.custo_medio_atual)} · Último custo: ${unit(o.ult_custo_atual)} (por ${escapar(o.unidade)})</div>` : "";
    return `<div class="xp-rolagem"><table class="xp-tabela-mov"><thead><tr><th>Data</th><th>Movimento</th><th>Documento</th><th>Cliente/fornecedor · observação</th>`
        + `<th class="num">Entrada</th><th class="num">Saída</th>${temValor ? '<th class="num">Unitário</th><th class="num">Total</th>' : ""}<th class="num">Saldo</th></tr></thead>`
        + `<tbody>${linhas.join("")}</tbody></table></div>${custos}`;
}

/** Título do agrupamento (grupo ou grupo › subgrupo) de uma linha, ou "" sem agrupamento. */
function tituloDoGrupo(o) {
    const agrupar = resposta && resposta.contexto ? resposta.contexto.agrupar : "nenhum";
    if (agrupar === "grupo") return `Grupo: ${comCodigo(o.grupo, o.grupo_nome || "(sem grupo)")}`;
    if (agrupar === "subgrupo") return `Grupo: ${comCodigo(o.grupo, o.grupo_nome || "(sem grupo)")} › ${comCodigo(o.subgrupo, o.subgrupo_nome || "(sem subgrupo)")}`;
    return "";
}

/** Depois de desenhar a página: título do setor/grupo quando muda e, no extrato, os movimentos abaixo de cada produto. */
function decorarLinhas() {
    if (!tabela || !resposta || !Array.isArray(resposta.data)) return;
    const linhas = tabela.rows({ page: "current" }).nodes().toArray();
    const varios = !lerFiltrosTela().setor;
    let anterior = null;
    resposta.data.forEach((o, i) => {
        const tr = linhas[i];
        if (!tr) return;
        const titulo = [varios ? `Setor: ${comCodigo(o.setor, o.setor_nome)}` : "", tituloDoGrupo(o)].filter(Boolean).join(" · ");
        if (titulo && titulo !== anterior && (varios || tituloDoGrupo(o))) $(tr).before(linhaInteira("xp-grupo", escapar(titulo)));
        anterior = titulo;
        if (!modoMapa() && Array.isArray(o.movimentos)) $(tr).after(linhaInteira("xp-movimentos", htmlMovimentos(o)));
    });
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const cols = colunas();
    const mapa = modoMapa();
    $("#datatable-list-extrato").html(`
        <table id="datatable-extrato" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const tamanhos = mapa ? [25, 50, 100, 200] : [10, 25, 50];
    tabela = $("#datatable-extrato").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório: empresa, setor, agrupamento e produto
        pageLength: mapa ? 50 : 10,
        lengthMenu: [tamanhos, tamanhos],
        language: {
            ...IDIOMA_DATATABLE,
            processing: "Apurando o extrato…",
            emptyTable: "Nenhum produto com movimento nos filtros escolhidos.",
            lengthMenu: mapa ? "_MENU_ linhas por página" : "_MENU_ produtos por página",
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            if (problemaDosFiltros()) { resposta = null; vazio(); return; }
            api_get("/extrato_produtos/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) {
                        const texto = String(r || "");
                        throw new Error(texto.includes("403") ? "Você não tem permissão para o setor ou o filtro escolhido."
                            : texto.includes("422") ? "Confira os filtros: algum valor não foi aceito." : "");
                    }
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Extrato de produtos:", erro);
                    resposta = null;
                    vazio();
                    toastr["error"]((erro && erro.message) || "Não foi possível montar o extrato agora. Tente novamente.");
                });
        },
        // Na opção (e não em .on("draw")): o primeiro desenho pode acontecer ainda dentro da criação da grid
        drawCallback: () => { descrever(); decorarLinhas(); },
    });
    // Colunas escondidas/mostradas pelo responsive mudam o colspan das linhas extras
    tabela.on("responsive-resize", () => { $("#datatable-extrato tr.xp-grupo, #datatable-extrato tr.xp-movimentos").remove(); decorarLinhas(); });
}

/* ---------------------------------------------------------------- opções */

const opcoesDe = (lista) => (lista || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

async function carregarOpcoes() {
    const r = await api_get("/extrato_produtos/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"](String(r || "").includes("403") ? "Você não tem permissão para emitir o extrato de produtos (059.01)." : "Não foi possível carregar as opções da tela.");
    opcoes = respostaValida(r) ? r : {
        empresas: [], setores: [], tipos: [], transacoes: [], series: [], grupos: [], subgrupos: [], marcas: [],
        modos: [{ valor: "extrato", texto: "Extrato" }], unidades: [{ valor: "entrada", texto: "Unidade padrão de entrada" }],
        situacoes: [{ valor: "normal", texto: "Normais" }], estoque: [{ valor: "movimentou", texto: "Movimentou estoque" }],
        custos: [{ valor: "medio", texto: "Custo médio" }], agrupamentos: [{ valor: "nenhum", texto: "Sem agrupamento" }],
        padroes: padraoLocal(), casas: { quantidade: 3, unitario: 2 }, permissoes: { custos: false, fornecedor: false },
    };
    $("#filtro_modo").html(opcoesDe(opcoes.modos));
    $("#filtro_filial").html('<option value="">(Todas)</option>' + opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#filtro_tipo").html('<option value="">Todos</option>' + opcoesDe(opcoes.tipos));
    $("#filtro_estoque").html(opcoesDe(opcoes.estoque));
    $("#filtro_situacao").html(opcoesDe(opcoes.situacoes));
    $("#filtro_unidade").html(opcoesDe(opcoes.unidades));
    $("#filtro_custo").html(opcoesDe(opcoes.custos));
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_grupo").html('<option value=""></option>' + opcoesDe(opcoes.grupos));
    $("#filtro_marca").html('<option value=""></option>' + opcoesDe(opcoes.marcas));
    $(".xp-custo").toggleClass("d-none", !verCustos());
    $(".xp-fornecedor").toggleClass("d-none", !verFornecedor());
    LISTAS.forEach((id) => {
        const $s = $(`#${id}`);
        $s.select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $s.data("placeholder"), allowClear: true });
    });
}

/** Configuração das buscas (produto, vendedor, cliente, fornecedor): abrir o modal e limpar. */
function ligarBuscas(recarregar) {
    const ligar = (nome, abrir, titulo, texto) => {
        const sufixo = nome.charAt(0).toUpperCase() + nome.slice(1);
        $(`#btnBuscar${sufixo}, #filtro_${nome}_texto`).on("click", () => abrir({
            titulo,
            params: {},
            aoSelecionar: (r) => { definirBusca(nome, r.codigo, texto(r)); recarregar(); },
            aoLimpar: () => { definirBusca(nome, "", ""); recarregar(); },
            temValor: () => !!$(`#filtro_${nome}`).val(),
        }));
        $(`#btnLimpar${sufixo}`).on("click", () => { definirBusca(nome, "", ""); recarregar(); });
    };
    ligar("produto", buscarProduto, "Produto do extrato", textoProduto);
    ligar("vendedor", buscarColaborador, "Vendedor da nota", textoColaborador);
    ligar("cliente", buscarCliente, "Cliente da nota", textoCliente);
    if (verFornecedor()) ligar("fornecedor", buscarFornecedor, "Fornecedor da nota", textoFornecedor);
}

$(async function () {
    await carregarOpcoes();
    const daUrl = filtrosDaUrl();
    aplicarFiltros({ ...padrao(), ...(daUrl ? {} : lerSalvo() || {}), ...(daUrl || {}) });

    const recarregar = () => { guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(); };
    // Relatório, unidade, custo e agrupamento mudam colunas ou linhas: a grid é remontada
    const remontar = () => { ajustarModo(); guardarFiltros(); contarMaisFiltros(); montarGrid(); };
    montarGrid();
    ligarBuscas(recarregar);

    $("#filtro_filial").on("change", () => { preencherDaEmpresa($("#filtro_filial").val(), lerFiltrosTela()); recarregar(); });
    $("#filtro_grupo").on("change", () => { preencherSubgrupos($("#filtro_grupo").val(), $("#filtro_subgrupo").val()); recarregar(); });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_setor, #filtro_tipo, #filtro_ent_sai, #filtro_estoque, #filtro_situacao, "
        + "#filtro_transacao, #filtro_serie, #filtro_subgrupo, #filtro_marca, #filtro_unidade, #filtro_pedidos, #filtro_financeiro_real").on("change", recarregar);
    $("#filtro_cfop").on("change", recarregar);
    $("#filtro_modo, #filtro_custo, #filtro_agrupar").on("change", remontar);

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém relatório, período, empresa e setor; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), modo: atual.modo, data_inicial: atual.data_inicial, data_final: atual.data_final, filial: atual.filial, setor: atual.setor });
        remontar();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const atual = lerFiltrosTela();
        const problema = problemaDosFiltros(atual);
        if (problema) { toastr["warning"](problema); return; }
        const formato = $(this).data("formato");
        const params = {
            ...parametros(atual),
            filial_nome: textoSelecionado("filtro_filial"), setor_nome: textoSelecionado("filtro_setor"), tipo_nome: textoSelecionado("filtro_tipo"),
            ent_sai_nome: textoSelecionado("filtro_ent_sai"), transacao_nome: textoSelecionado("filtro_transacao"), serie_nome: textoSelecionado("filtro_serie"),
            grupo_nome: textoSelecionado("filtro_grupo"), subgrupo_nome: textoSelecionado("filtro_subgrupo"), marca_nome: textoSelecionado("filtro_marca"),
            produto_nome: atual.produto_texto, vendedor_nome: atual.vendedor_texto, cliente_nome: atual.cliente_texto,
            fornecedor_nome: verFornecedor() ? atual.fornecedor_texto : "",
        };
        const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/product_statement/exportar/${formato}?${busca}`, formato, tabela, titulo: "Extrato de produtos" });
    });
});
