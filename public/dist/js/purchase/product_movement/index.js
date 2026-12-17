import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd } from "../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Estoque > Movimentação de produtos (desktop VENDAS/RELMOVIMENTACAO.pas, permissão 059.01; custos com a
 * 009.11). Três relatórios, paginados no servidor (API /movimentacao_produtos):
 *   analitico  por produto: saldo anterior, cada movimento com o saldo acumulado e o responsável, totais e estoque atual;
 *   sintetico  uma linha por produto: entradas e saídas do período (com o custo);
 *   nenhum     a lista de movimentos, uma linha por movimento com o produto.
 */

const CHAVE_FILTROS = "movimentacao_produtos_filtros";
const BUSCAS = ["produto", "fornecedor"];
const LISTAS = ["filtro_setor", "filtro_movimento", "filtro_transacao", "filtro_grupo", "filtro_subgrupo", "filtro_marca", "filtro_categoria"];

const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Padrões da API (opcoes.padroes); estes valem só se as opções não carregarem
const padraoLocal = () => {
    const hoje = dataISO(new Date());
    return {
        agrupar: "analitico", ordem: "descricao", data_inicial: `${hoje.slice(0, 8)}01`, data_final: hoje, unidade: "saida",
        situacao: "normal", estoque: "movimentou", custo: "medio", situacao_lote: "ativo",
    };
};
const padrao = () => ({
    ...padraoLocal(), ...((opcoes && opcoes.padroes) || {}),
    filial: "", setor: "", movimento: "", ent_sai: "", transacao: "", serie: "", lote: "", grupo: "", subgrupo: "", marca: "", categoria: "",
    produto: "", produto_texto: "", fornecedor: "", fornecedor_texto: "", somente_lote: false, lotes: false,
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
const comCodigo = (codigo, nome) => (Number(codigo) ? `${codigo} - ${nome || ""}` : nome || "");
const textoSelecionado = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");
const agrupamento = () => $("#filtro_agrupar").val() || "analitico";
const controleLote = () => (opcoes && opcoes.controle_lote) || "Lote/série";
// Transação e série são da nota: só sem movimento escolhido ou com o faturamento (como o desktop)
const aceitaNota = (movimento) => !movimento || movimento === "faturamento";

function lerFiltrosTela() {
    const f = {
        agrupar: agrupamento(),
        ordem: $("#filtro_ordem").val() || "descricao",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        filial: $("#filtro_filial").val() || "",
        setor: $("#filtro_setor").val() || "",
        movimento: $("#filtro_movimento").val() || "",
        ent_sai: $("#filtro_ent_sai").val() || "",
        estoque: $("#filtro_estoque").val() || "movimentou",
        situacao: $("#filtro_situacao").val() || "normal",
        transacao: $("#filtro_transacao").val() || "",
        serie: $("#filtro_serie").val() || "",
        lote: ($("#filtro_lote").val() || "").trim(),
        grupo: $("#filtro_grupo").val() || "",
        subgrupo: $("#filtro_subgrupo").val() || "",
        marca: $("#filtro_marca").val() || "",
        categoria: $("#filtro_categoria").val() || "",
        unidade: $("#filtro_unidade").val() || "saida",
        custo: $("#filtro_custo").val() || "medio",
        somente_lote: $("#filtro_somente_lote").is(":checked"),
        lotes: $("#filtro_lotes").is(":checked"),
        situacao_lote: $("#filtro_situacao_lote").val() || "ativo",
    };
    for (const b of BUSCAS) {
        f[b] = $(`#filtro_${b}`).val() || "";
        f[`${b}_texto`] = f[b] ? $(`#filtro_${b}_texto`).val() : "";
    }
    return f;
}

/** Parâmetros da API (vazios saem). Custo só com a 009.11; lotes não existem no sintético. */
function parametros(f = lerFiltrosTela()) {
    const nota = aceitaNota(f.movimento);
    const lotes = f.agrupar !== "sintetico" && f.lotes;
    const p = {
        agrupar: f.agrupar, ordem: f.ordem, data_inicial: f.data_inicial, data_final: f.data_final, filial: f.filial, setor: f.setor,
        produto: f.produto, lote: f.lote, grupo: f.grupo, subgrupo: f.subgrupo, marca: f.marca, categoria: f.categoria, fornecedor: f.fornecedor,
        movimento: f.movimento, ent_sai: f.ent_sai, estoque: f.estoque, situacao: f.situacao,
        transacao: nota ? f.transacao : "", serie: nota ? f.serie : "", unidade: f.unidade, custo: verCustos() ? f.custo : "",
        somente_lote: f.somente_lote ? "S" : "", lotes: lotes ? "S" : "", situacao_lote: lotes || f.lote ? f.situacao_lote : "",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

const setoresDaEmpresa = (filial) => opcoes.setores.filter((s) => !filial || String(s.filial) === String(filial));
const variasEmpresas = (filial) => !filial && opcoes.empresas.length > 1;

/** O que falta (ou está errado) para montar o relatório, ou "" quando os filtros estão completos. */
function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!opcoes || !opcoes.setores.length) return "Você não tem setores liberados para emitir este relatório.";
    if (!f.data_inicial || !f.data_final) return "Informe o período do movimento.";
    if (f.data_inicial > f.data_final) return "A data inicial do período é depois da data final.";
    const dias = (Date.parse(f.data_final) - Date.parse(f.data_inicial)) / 86400000;
    const maximo = (opcoes.limites && opcoes.limites.dias) || 732;
    if (dias > maximo) return "Use um período de até 2 anos.";
    if (!f.setor && !setoresDaEmpresa(f.filial).length) return "A empresa escolhida não tem setores liberados para você.";
    return "";
}

/** Setores, transações e séries da empresa escolhida (sem empresa: todos os liberados). */
function preencherDaEmpresa(filial, f = {}) {
    const varias = variasEmpresas(filial);
    const daEmpresa = (lista) => lista.filter((o) => !filial || String(o.filial) === String(filial));
    $("#filtro_setor").html('<option value=""></option>' + daEmpresa(opcoes.setores).map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}`
        + `${varias && s.empresa ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join(""));
    $("#filtro_transacao").html('<option value=""></option>' + daEmpresa(opcoes.transacoes).map((t) => `<option value="${escapar(t.valor)}">${t.codigo} - ${escapar(t.nome)}`
        + `${t.ent_sai ? ` (${t.ent_sai === "E" ? "entrada" : t.ent_sai === "S" ? "saída" : escapar(t.ent_sai)})` : ""}${varias ? ` · empresa ${t.filial}` : ""}</option>`).join(""));
    // A série é filtrada pelo código: com várias empresas, a mesma série pode aparecer em mais de uma
    const vistas = new Set();
    $("#filtro_serie").html('<option value="">Todas</option>' + daEmpresa(opcoes.series).filter((s) => !vistas.has(s.codigo) && vistas.add(s.codigo))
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
    const escolher = (id, lista, valor, reserva) => $(`#${id}`).val(temOpcao(lista, valor) ? String(valor) : reserva);
    escolher("filtro_agrupar", opcoes.agrupamentos, f.agrupar, "analitico");
    $("#filtro_data_inicial").val(f.data_inicial || padrao().data_inicial);
    $("#filtro_data_final").val(f.data_final || padrao().data_final);
    const existeEmpresa = opcoes.empresas.some((e) => String(e.codigo) === String(f.filial));
    $("#filtro_filial").val(existeEmpresa ? String(f.filial) : "");
    preencherDaEmpresa($("#filtro_filial").val(), f);
    escolher("filtro_movimento", opcoes.movimentos, f.movimento, "").trigger("change.select2");
    $("#filtro_ent_sai").val(["E", "S"].includes(f.ent_sai) ? f.ent_sai : "");
    escolher("filtro_estoque", opcoes.estoque, f.estoque, "movimentou");
    escolher("filtro_situacao", opcoes.situacoes, f.situacao, "normal");
    $("#filtro_lote").val(f.lote || "");
    escolher("filtro_grupo", opcoes.grupos, f.grupo, "").trigger("change.select2");
    preencherSubgrupos($("#filtro_grupo").val(), f.subgrupo);
    escolher("filtro_marca", opcoes.marcas, f.marca, "").trigger("change.select2");
    escolher("filtro_categoria", opcoes.categorias, f.categoria, "").trigger("change.select2");
    escolher("filtro_unidade", opcoes.unidades, f.unidade, "saida");
    $("#filtro_custo").val(f.custo === "ultimo" ? "ultimo" : "medio");
    escolher("filtro_ordem", opcoes.ordens, f.ordem, "descricao");
    $("#filtro_somente_lote").prop("checked", !!f.somente_lote);
    $("#filtro_lotes").prop("checked", !!f.lotes);
    escolher("filtro_situacao_lote", opcoes.situacoes_lote, f.situacao_lote, "ativo");
    for (const b of BUSCAS) definirBusca(b, f[b], f[`${b}_texto`]);
    ajustarCampos();
    contarMaisFiltros();
}

/** Campos que dependem de outros: nota só com faturamento, lotes fora do sintético, situação do lote. */
function ajustarCampos() {
    const f = lerFiltrosTela();
    const nota = aceitaNota(f.movimento);
    $("#filtro_transacao, #filtro_serie").prop("disabled", !nota);
    $(".mp-nota").toggleClass("text-muted", !nota).attr("title", nota ? null : "Só com o movimento Faturamento");
    $(".mp-nao-sintetico").toggleClass("d-none", f.agrupar === "sintetico");
    $(".mp-situacao-lote").toggleClass("d-none", !((f.agrupar !== "sintetico" && f.lotes) || f.lote));
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const nota = aceitaNota(f.movimento);
    const n = [f.movimento, f.ent_sai, f.estoque !== "movimentou", f.situacao !== "normal", nota && f.transacao, nota && f.serie, f.lote, f.fornecedor,
        f.grupo, f.subgrupo, f.marca, f.categoria, f.unidade !== "saida", verCustos() && f.custo !== "medio", f.ordem !== "descricao",
        f.somente_lote, f.agrupar !== "sintetico" && f.lotes].filter(Boolean).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Produto vindo de outra tela (?produto=código&produto_texto=...): abre a movimentação dele. */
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
    $("#aviso_movimentacao").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros, #notas_movimentacao").text("");
        $("#totais_movimentacao").html("");
        return;
    }
    const partes = [`${dataBR(f.data_inicial)} a ${dataBR(f.data_final)}`, f.setor ? `setor ${textoSelecionado("filtro_setor")}` : "todos os setores liberados"];
    if (f.produto) partes.push(f.produto_texto);
    if (f.movimento) partes.push(textoSelecionado("filtro_movimento"));
    if (f.ent_sai) partes.push(f.ent_sai === "E" ? "só entradas" : "só saídas");
    if (f.lote) partes.push(`${controleLote().toLowerCase()} ${f.lote}`);
    if (f.unidade !== "saida") partes.push(textoSelecionado("filtro_unidade").toLowerCase());
    $("#resumo_filtros").text(partes.join(" · "));

    const t = resposta && resposta.totais;
    $("#totais_movimentacao").html(t ? [
        `<span>Produtos: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        `<span>Movimentos: <b>${t.movimentos.toLocaleString("pt-BR")}</b></span>`,
        t.custo_entradas !== undefined ? `<span>Custo das entradas: <b>${reais(t.custo_entradas)}</b></span>` : "",
        t.custo_saidas !== undefined ? `<span>Custo das saídas: <b>${reais(t.custo_saidas)}</b></span>` : "",
    ].filter(Boolean).join("") : "");

    const ctx = resposta && resposta.contexto;
    const notas = [];
    if (f.agrupar === "analitico") notas.push("Saldo anterior = estoque atual dos setores menos os movimentos de estoque desde a data inicial.");
    if (f.agrupar !== "sintetico") notas.push("Movimentos cancelados ou que não mexem no estoque aparecem em cinza e não mudam o saldo.");
    if (ctx && ctx.lotes && f.situacao_lote !== "todos") notas.push(`Exibindo ${controleLote().toLowerCase()}: só entram os movimentos com ${controleLote().toLowerCase()} na situação escolhida.`);
    if (ctx && ctx.filtro_de_nota) notas.push("Com transação ou série, só entram os movimentos de faturamento.");
    if (ctx && !ctx.ver_custos) notas.push("Custos ocultos: falta a permissão 009.11.");
    $("#notas_movimentacao").text(notas.join(" "));
}

/* ---------------------------------------------------------------- grid */

const numero = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;
const valor = (v, formatar = unit) => `<span class="grid-numero">${formatar(v)}</span>`;

function celulaProduto(o) {
    const sub = [o.referencia ? `Ref. ${o.referencia}` : "", o.codigo_barras ? `Cód. barras ${o.codigo_barras}` : "", o.unidade ? `Unid. ${o.unidade}` : ""]
        .filter(Boolean).map(escapar).join(" · ");
    return `<div class="grid-titulo">${escapar(o.produto)} - ${escapar(o.descricao)}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
}

function marcasDoMovimento(m) {
    if (m.cancelada) return ' <span class="badge badge-secondary">Cancelado</span>';
    if (!m.movimenta_estoque) return ' <span class="badge badge-light border" title="Não mexe no estoque">Sem estoque</span>';
    return "";
}

const textoLotes = (m) => (m.lotes || []).map((l) => `${[l.lote, l.serie].map((t) => String(t || "").trim()).filter(Boolean).join(" / ") || "sem número"}: ${q(l.quantidade)}`).join("; ");
const htmlLotes = (m) => (m.lotes && m.lotes.length ? `<div class="mp-lotes">${escapar(controleLote())}: ${escapar(textoLotes(m))}</div>` : "");
const observacao = (m) => [m.participante, m.transacao].filter(Boolean).join(" · ");

function colunas() {
    const num = "text-right text-nowrap";
    const agrupar = agrupamento();
    if (agrupar === "analitico") {
        return [
            { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
            { rotulo: "Saldo anterior", classe: num, prioridade: 4, celula: (o) => numero(o.saldo_anterior), titulo: "Estoque nos setores antes do período" },
            { rotulo: "Entradas", classe: num, prioridade: 5, celula: (o) => numero(o.totais.entradas) },
            { rotulo: "Saídas", classe: num, prioridade: 5, celula: (o) => numero(o.totais.saidas) },
            { rotulo: "Saldo", classe: num, prioridade: 2, celula: (o) => numero(o.totais.saldo, true), titulo: "Saldo anterior + entradas − saídas que mexeram no estoque" },
            { rotulo: "Estoque atual", classe: num, prioridade: 3, celula: (o) => numero(o.totais.estoque_atual), titulo: "Estoque de hoje nos setores" },
        ];
    }
    if (agrupar === "sintetico") {
        const c = [
            { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
            { rotulo: "Entradas", classe: num, prioridade: 3, celula: (o) => numero(o.entradas) },
        ];
        if (verCustos()) {
            c.push({ rotulo: "Custo unit. entradas", classe: num, prioridade: 8, celula: (o) => valor(o.custo_unitario_entradas) });
            c.push({ rotulo: "Custo entradas", classe: num, prioridade: 6, celula: (o) => valor(o.custo_entradas, reais) });
        }
        c.push({ rotulo: "Saídas", classe: num, prioridade: 3, celula: (o) => numero(o.saidas) });
        if (verCustos()) {
            c.push({ rotulo: "Custo unit. saídas", classe: num, prioridade: 8, celula: (o) => valor(o.custo_unitario_saidas) });
            c.push({ rotulo: "Custo saídas", classe: num, prioridade: 6, celula: (o) => valor(o.custo_saidas, reais) });
        }
        c.push({ rotulo: "Saldo", classe: num, prioridade: 2, celula: (o) => numero(o.saldo, true), titulo: "Entradas − saídas do período" });
        return c;
    }
    const c = [
        { rotulo: "Data", classe: "text-nowrap", prioridade: 2, celula: (m) => `${dataBR(m.data)}<div class="grid-subtitulo">${escapar(m.hora || "")}</div>` },
        { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Movimento", classe: "", prioridade: 4, celula: (m) => `${escapar(m.tipo_nome)}${marcasDoMovimento(m)}<div class="grid-subtitulo">${escapar(m.documento ? m.documento.texto : "")}</div>` },
        { rotulo: "Cliente/fornecedor · transação", classe: "grid-quebra", prioridade: 9, celula: (m) => `${escapar(observacao(m))}${htmlLotes(m)}` },
        { rotulo: "Setor", classe: "", prioridade: 8, celula: (m) => escapar(comCodigo(m.setor, m.setor_nome)) },
        { rotulo: "Entrada", classe: num, prioridade: 3, celula: (m) => (m.entrada ? numero(m.entrada) : "") },
        { rotulo: "Saída", classe: num, prioridade: 3, celula: (m) => (m.saida ? numero(m.saida) : "") },
    ];
    if (verCustos()) {
        c.push({ rotulo: "Custo unit.", classe: num, prioridade: 10, celula: (m) => (m.custo_unitario !== undefined ? valor(m.custo_unitario) : "") });
        c.push({ rotulo: "Custo total", classe: num, prioridade: 7, celula: (m) => (m.custo_total !== undefined ? valor(m.custo_total, reais) : "") });
    }
    c.push({ rotulo: "Responsável", classe: "", prioridade: 6, celula: (m) => escapar(m.responsavel || "") });
    return c;
}

/** Linha que ocupa a largura toda da grid (movimentos do produto). */
const linhaInteira = (classe, html) => `<tr class="${classe}"><td colspan="${tabela.columns(":visible").count()}">${html}</td></tr>`;

/** Tabela dos movimentos de um produto (analítico): saldo anterior, movimentos e total. */
function htmlMovimentos(o) {
    const custos = verCustos();
    const colsCusto = custos ? 2 : 0;
    const vazio = (n) => "<td></td>".repeat(n);
    const linhas = [`<tr class="mp-saldo-anterior"><td colspan="5">Saldo anterior em ${dataBR(lerFiltrosTela().data_inicial)}</td>${vazio(2 + colsCusto + 1)}<td class="num">${q(o.saldo_anterior)}</td></tr>`];
    for (const m of o.movimentos) {
        linhas.push(`<tr class="${m.movimenta_estoque ? "" : "mp-sem-estoque"}">`
            + `<td class="text-nowrap">${dataBR(m.data)}</td>`
            + `<td>${escapar(m.tipo_nome)}${marcasDoMovimento(m)}</td>`
            + `<td class="text-nowrap">${escapar(m.documento ? m.documento.texto : "")}</td>`
            + `<td>${escapar(observacao(m))}${htmlLotes(m)}</td>`
            + `<td class="text-nowrap">${escapar(comCodigo(m.setor, m.setor_nome))}</td>`
            + `<td class="num">${m.entrada ? q(m.entrada) : ""}</td><td class="num">${m.saida ? q(m.saida) : ""}</td>`
            + (custos ? `<td class="num">${m.custo_unitario !== undefined ? unit(m.custo_unitario) : ""}</td><td class="num">${m.custo_total !== undefined ? reais(m.custo_total) : ""}</td>` : "")
            + `<td>${escapar(m.responsavel || "")}</td>`
            + `<td class="num">${m.movimenta_estoque ? q(m.saldo) : ""}</td></tr>`);
    }
    const t = o.totais;
    const custoTotal = custos && t.custo_entradas !== undefined
        ? ` · Custo: entradas ${reais(t.custo_entradas)} · saídas ${reais(t.custo_saidas)}` : "";
    linhas.push(`<tr class="mp-total"><td colspan="5">${plural(t.movimentos, "movimento", "movimentos")} · Estoque atual: ${q(t.estoque_atual)}${custoTotal}</td>`
        + `<td class="num">${q(t.entradas)}</td><td class="num">${q(t.saidas)}</td>${vazio(colsCusto + 1)}<td class="num">${q(t.saldo)}</td></tr>`);
    return `<div class="mp-rolagem"><table class="mp-tabela-mov"><thead><tr><th>Data</th><th>Movimento</th><th>Documento</th><th>Cliente/fornecedor · transação</th><th>Setor</th>`
        + `<th class="num">Entrada</th><th class="num">Saída</th>${custos ? '<th class="num">Custo unit.</th><th class="num">Custo total</th>' : ""}<th>Responsável</th><th class="num">Saldo</th></tr></thead>`
        + `<tbody>${linhas.join("")}</tbody></table></div>`;
}

/** Depois de desenhar a página do analítico: os movimentos abaixo de cada produto. */
function decorarLinhas() {
    if (!tabela || !resposta || !Array.isArray(resposta.data) || agrupamento() !== "analitico") return;
    const linhas = tabela.rows({ page: "current" }).nodes().toArray();
    resposta.data.forEach((o, i) => {
        if (linhas[i] && Array.isArray(o.movimentos)) $(linhas[i]).after(linhaInteira("mp-movimentos", htmlMovimentos(o)));
    });
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const cols = colunas();
    const agrupar = agrupamento();
    $("#datatable-list-movimentacao").html(`
        <table id="datatable-movimentacao" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const tamanhos = agrupar === "analitico" ? [10, 25, 50] : [25, 50, 100, 200];
    tabela = $("#datatable-movimentacao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório: a escolhida nos filtros (descrição ou código), data e hora
        pageLength: agrupar === "analitico" ? 10 : 50,
        lengthMenu: [tamanhos, tamanhos],
        language: {
            ...IDIOMA_DATATABLE,
            processing: "Apurando a movimentação…",
            emptyTable: "Nenhum movimento nos filtros escolhidos.",
            lengthMenu: agrupar === "nenhum" ? "_MENU_ movimentos por página" : "_MENU_ produtos por página",
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            if (problemaDosFiltros()) { resposta = null; vazio(); return; }
            api_get("/movimentacao_produtos/", { ...parametros(), offset: data.start, limit: data.length })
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
                    console.error("Movimentação de produtos:", erro);
                    resposta = null;
                    vazio();
                    toastr["error"]((erro && erro.message) || "Não foi possível montar a movimentação agora. Tente novamente.");
                });
        },
        // Na opção (e não em .on("draw")): o primeiro desenho pode acontecer ainda dentro da criação da grid
        drawCallback: () => { descrever(); decorarLinhas(); },
    });
    // Colunas escondidas/mostradas pelo responsive mudam o colspan das linhas extras
    tabela.on("responsive-resize", () => { $("#datatable-movimentacao tr.mp-movimentos").remove(); decorarLinhas(); });
}

/* ---------------------------------------------------------------- opções */

const opcoesDe = (lista) => (lista || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

async function carregarOpcoes() {
    const r = await api_get("/movimentacao_produtos/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"](String(r || "").includes("403") ? "Você não tem permissão para emitir a movimentação de produtos (059.01)." : "Não foi possível carregar as opções da tela.");
    opcoes = respostaValida(r) ? r : {
        empresas: [], setores: [], movimentos: [], transacoes: [], series: [], grupos: [], subgrupos: [], marcas: [], categorias: [],
        agrupamentos: [{ valor: "analitico", texto: "Analítico (por produto)" }], ordens: [{ valor: "descricao", texto: "Descrição do produto" }],
        unidades: [{ valor: "saida", texto: "Unidade padrão de saída" }], situacoes: [{ valor: "normal", texto: "Normal" }],
        estoque: [{ valor: "movimentou", texto: "Só o que movimentou estoque" }], custos: [{ valor: "medio", texto: "Custo médio" }],
        situacoes_lote: [{ valor: "ativo", texto: "Ativos" }], controle_lote: "Lote/série",
        padroes: padraoLocal(), casas: { quantidade: 3, unitario: 2 }, permissoes: { custos: false }, limites: { dias: 732 },
    };
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_filial").html('<option value="">(Todas)</option>' + opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#filtro_movimento").html('<option value=""></option>' + opcoesDe(opcoes.movimentos));
    $("#filtro_estoque").html(opcoesDe(opcoes.estoque));
    $("#filtro_situacao").html(opcoesDe(opcoes.situacoes));
    $("#filtro_unidade").html(opcoesDe(opcoes.unidades));
    $("#filtro_custo").html(opcoesDe(opcoes.custos));
    $("#filtro_ordem").html(opcoesDe(opcoes.ordens));
    $("#filtro_situacao_lote").html(opcoesDe(opcoes.situacoes_lote));
    $("#filtro_grupo").html('<option value=""></option>' + opcoesDe(opcoes.grupos));
    $("#filtro_marca").html('<option value=""></option>' + opcoesDe(opcoes.marcas));
    $("#filtro_categoria").html('<option value=""></option>' + opcoesDe(opcoes.categorias));
    $(".mp-custo").toggleClass("d-none", !verCustos());
    // Nome do controle conforme o parâmetro da empresa (lote, série ou série/lote)
    $("#rotulo_lote").text(controleLote());
    const artigo = { Lote: "do lote", "Série": "da série" }[controleLote()] || "do lote/série";
    $("label[for='filtro_situacao_lote']").text(`Situação ${artigo}`);
    LISTAS.forEach((id) => {
        const $s = $(`#${id}`);
        $s.select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $s.data("placeholder") || "Todos", allowClear: true });
    });
}

/** Configuração das buscas (produto e fornecedor): abrir o modal e limpar. */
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
    ligar("produto", buscarProduto, "Produto da movimentação", textoProduto);
    ligar("fornecedor", buscarFornecedor, "Fornecedor do produto", textoFornecedor);
}

$(async function () {
    await carregarOpcoes();
    const daUrl = filtrosDaUrl();
    aplicarFiltros({ ...padrao(), ...(daUrl ? {} : lerSalvo() || {}), ...(daUrl || {}) });

    const recarregar = () => { ajustarCampos(); guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(); };
    // Relatório, custo e lotes mudam colunas ou linhas: a grid é remontada
    const remontar = () => { ajustarCampos(); guardarFiltros(); contarMaisFiltros(); montarGrid(); };
    montarGrid();
    ligarBuscas(recarregar);

    $("#filtro_filial").on("change", () => { preencherDaEmpresa($("#filtro_filial").val(), lerFiltrosTela()); recarregar(); });
    $("#filtro_grupo").on("change", () => { preencherSubgrupos($("#filtro_grupo").val(), $("#filtro_subgrupo").val()); recarregar(); });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_setor, #filtro_movimento, #filtro_ent_sai, #filtro_estoque, #filtro_situacao, "
        + "#filtro_transacao, #filtro_serie, #filtro_lote, #filtro_subgrupo, #filtro_marca, #filtro_categoria, #filtro_unidade, #filtro_ordem, "
        + "#filtro_somente_lote, #filtro_lotes, #filtro_situacao_lote, #filtro_custo").on("change", recarregar);
    $("#filtro_agrupar").on("change", remontar);

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém relatório, período, empresa e setor; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), agrupar: atual.agrupar, data_inicial: atual.data_inicial, data_final: atual.data_final, filial: atual.filial, setor: atual.setor });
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
            filial_nome: textoSelecionado("filtro_filial"), setor_nome: textoSelecionado("filtro_setor"), movimento_nome: textoSelecionado("filtro_movimento"),
            ent_sai_nome: textoSelecionado("filtro_ent_sai"), transacao_nome: textoSelecionado("filtro_transacao"), serie_nome: textoSelecionado("filtro_serie"),
            grupo_nome: textoSelecionado("filtro_grupo"), subgrupo_nome: textoSelecionado("filtro_subgrupo"), marca_nome: textoSelecionado("filtro_marca"),
            categoria_nome: textoSelecionado("filtro_categoria"), produto_nome: atual.produto_texto, fornecedor_nome: atual.fornecedor_texto,
        };
        const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/product_movement/exportar/${formato}?${busca}`, formato, tabela, titulo: "Movimentação de produtos" });
    });
});
