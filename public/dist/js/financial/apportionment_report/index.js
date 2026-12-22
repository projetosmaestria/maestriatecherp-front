import { api_get } from "../../helpers/api/get.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas, formatarValor, prioridadeColuna } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { itensMenu, executar, acaoTitulo } from "./utils/acoes.js";

/*
 * Financeiro > Relatórios gerenciais > Relatório de rateios (o "Relatório de Rateios" do desktop). A API
 * (/relatorio_rateios) devolve as linhas do rateio dos títulos a receber e a pagar; no analítico, uma linha por linha do
 * rateio, com a linha de cada grupo e o subtotal; no sintético, uma linha por grupo. Recebimentos e pagamentos nunca
 * são somados um no outro. Esta tela monta os filtros, a grid, os quadros e a exportação.
 */

const TELA = "relatorio_rateios";
const CHAVE_FILTROS = "rat_filtros";
const CHAVE_AVANCADO = "rat_filtro_avancado";
const PADRAO = { tipo: "analitico", agrupar: "nenhum", naturezas: "", situacao: "todas", titulos: "gerados", tipo_data: "lancamento", periodo: "mes", filial: "" };
const SELECTS = Object.keys(PADRAO);
const PESSOAS = {
    cliente: { buscar: buscarCliente, texto: textoCliente, titulo: "Filtrar pelo cliente", natureza: "recebimentos" },
    fornecedor: { buscar: buscarFornecedor, texto: textoFornecedor, titulo: "Filtrar pelo fornecedor", natureza: "pagamentos" },
};
const NATUREZA = { recebimentos: "Recebimentos", pagamentos: "Pagamentos" };
const SITUACAO = { baixado: ["Baixado", "badge-success"], aberto: ["Em aberto", "badge-warning"], perdido: ["Perdido", "badge-danger"] };
const DIREITA = new Set(["moeda", "numero", "percentual", "rateado"]);
const PRIORIDADE = { titulo: 1, nome: 1, valor: 2, percentual: 3, pessoa: 4, plano_financeiro: 5, centro_custo: 6 };
const COLUNAS_SINTETICO = [
    { coluna: "nome", rotulo: "Grupo", tipo: "grupo", ordem: "nome" },
    { coluna: "titulos", rotulo: "Títulos", tipo: "numero", ordem: "titulos" },
    { coluna: "linhas", rotulo: "Linhas do rateio", tipo: "numero", ordem: "linhas" },
    { coluna: "valor", rotulo: "Valor rateado", tipo: "moeda", ordem: "valor" },
    { coluna: "participacao", rotulo: "% do total", tipo: "percentual", ordem: "participacao" },
];

let filtroAvancado = null;
let colunasGrid = null;
let tabela = null;
let ordenacao = {};
let opcoes = {};
let avisoMostrado = "";
let colunasAtuais = [];
// Linhas já carregadas (chave -> valores), para somar as marcadas de qualquer página
const linhasCarregadas = new Map();

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (x) => String(x).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const qtd = (v, um, varios) => `${inteiro(v)} ${Number(v) === 1 ? um : varios}`;
const dataBr = (v) => String(v || "").split("-").reverse().join("/");
const campo = (nome) => $(`#rat_${nome}`);
const analitico = () => campo("tipo").val() !== "sintetico";

// ---------- Filtros ----------

function periodo() {
    const hoje = new Date();
    const mes = (d) => ({ ini: iso(new Date(hoje.getFullYear(), hoje.getMonth() + d, 1)), fim: iso(new Date(hoje.getFullYear(), hoje.getMonth() + d + 1, 0)) });
    switch (campo("periodo").val()) {
        case "mes": return mes(0);
        case "mes_anterior": return mes(-1);
        case "proximo_mes": return mes(1);
        case "ano": return { ini: `${hoje.getFullYear()}-01-01`, fim: `${hoje.getFullYear()}-12-31` };
        case "personalizado": return { ini: campo("data_inicial").val() || "", fim: campo("data_final").val() || "" };
        default: return { ini: "", fim: "" };
    }
}

/** Filtros da tela sem o avançado (os mesmos da exportação). */
function lerFiltrosRapidos() {
    const { ini, fim } = periodo();
    const f = { data_inicial: ini, data_final: fim, nome: campo("nome").val(), texto: campo("texto").val().trim(), cliente: campo("cliente").val(), fornecedor: campo("fornecedor").val() };
    SELECTS.filter((k) => k !== "periodo").forEach((k) => { f[k] = campo(k).val() || PADRAO[k]; });
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}

function lerFiltros() {
    const avancado = filtroAvancado && filtroAvancado.definicao();
    return avancado ? { ...lerFiltrosRapidos(), avancado: JSON.stringify(avancado) } : lerFiltrosRapidos();
}

function guardarFiltros() {
    const s = { nome: campo("nome").val(), texto: campo("texto").val(), data_inicial: campo("data_inicial").val(), data_final: campo("data_final").val() };
    SELECTS.forEach((k) => { s[k] = campo(k).val(); });
    Object.keys(PESSOAS).forEach((k) => { s[k] = campo(k).val(); s[`${k}_texto`] = s[k] ? campo(`${k}_texto`).text() : ""; });
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(s));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

/** Grava um select só se a opção existir (filtros salvos de outra sessão podem não valer mais). */
function escolher(nome, valor, padrao) {
    const existe = (v) => v !== undefined && v !== null && campo(nome).find("option").toArray().some((o) => o.value === String(v));
    campo(nome).val(existe(valor) ? valor : padrao);
}

function definirPessoa(qual, codigo, texto) {
    campo(qual).val(codigo || "");
    campo(`${qual}_texto`).text(codigo ? texto : "Todos").toggleClass("text-muted", !codigo);
}

/** Aplica um estado (padrão ou salvo) aos campos da tela. */
function aplicarEstado(s) {
    SELECTS.forEach((k) => escolher(k, s[k], PADRAO[k]));
    escolher("nome", s.nome, opcoes.nome_exibido || "R");
    ["texto", "data_inicial", "data_final"].forEach((k) => campo(k).val(s[k] || ""));
    Object.keys(PESSOAS).forEach((k) => definirPessoa(k, s[k], s[`${k}_texto`]));
}

const opcao = (nome) => campo(nome).find("option:selected").text();

/** Texto dos filtros (resumo da tela e cabeçalho da exportação). */
function textoFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [];
    if (f.data_inicial || f.data_final) {
        const de = f.data_inicial ? dataBr(f.data_inicial) : "o início";
        partes.push(`${opcao("tipo_data")}: ${f.data_final ? `${de} a ${dataBr(f.data_final)}` : `a partir de ${de}`}`);
    }
    if (f.naturezas) partes.push(`Só ${opcao("naturezas").toLowerCase()}`);
    if (f.situacao !== PADRAO.situacao) partes.push(`Situação: ${opcao("situacao").toLowerCase()}`);
    if (f.titulos !== PADRAO.titulos) partes.push(`Títulos agrupados: ${opcao("titulos").toLowerCase()}`);
    if (f.filial) partes.push(`Empresa: ${opcao("filial")}`);
    if (f.cliente) partes.push(`Cliente: ${campo("cliente_texto").text()}`);
    if (f.fornecedor) partes.push(`Fornecedor: ${campo("fornecedor_texto").text()}`);
    return partes;
}

function descreverResumo(d) {
    const partes = [d.tipo === "analitico" ? qtd(d.total, "linha de rateio", "linhas de rateio") : qtd(d.total, "grupo", "grupos")];
    if (d.agrupar !== "nenhum") partes[0] += ` por ${String(d.agrupamento || "").toLowerCase()}`;
    partes.push(...textoFiltros().map((t) => t.charAt(0).toLowerCase() + t.slice(1)));
    if (campo("texto").val().trim()) partes.push(`"${campo("texto").val().trim()}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    campo("resumo").text(partes.join(" · "));
}

// ---------- Quadros ----------

function kpi(icone, nome, valor, extra, cor) {
    return `<div class="kpi">
        <div class="kpi-topo"><span class="kpi-icone" aria-hidden="true" style="background:${cor}"><i class="fas ${icone}"></i></span><span class="kpi-titulo">${nome}</span></div>
        <div class="kpi-valor">${valor}</div><div class="kpi-var kpi-neutro">${extra}</div>
    </div>`;
}

function desenharQuadros(d) {
    if (!d) return campo("kpis").empty();
    const quadros = d.naturezas.map((nat) => {
        const s = d.resumo[nat];
        return kpi(nat === "recebimentos" ? "fa-hand-holding-usd" : "fa-money-check-alt", `${NATUREZA[nat]} rateados`, brl(s.valor),
            `${qtd(s.titulos, "título", "títulos")} · ${qtd(s.linhas, "linha", "linhas")}`, nat === "recebimentos" ? "#15803d" : "#1e1d3f");
    });
    const diferentes = d.naturezas.reduce((t, nat) => t + d.resumo[nat].diferentes, 0);
    if (diferentes) quadros.push(kpi("fa-exclamation-triangle", "Rateio diferente do título", inteiro(diferentes), diferentes === 1 ? "título em que a soma não fecha" : "títulos em que a soma não fecha", "#b45309"));
    campo("kpis").html(quadros.join(""));
}

// ---------- Grid ----------

const numero = (v, casas = 2) => `<span class="grid-numero">${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}</span>`;
const comSub = (titulo, sub, classe = "") => `<div class="grid-titulo ${classe}">${escapar(titulo)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
const DESENHOS = {
    grupo: (l) => comSub(l.nome, l.sub),
    titulo: (l) => comSub(l.documento || `Título ${l.codigo}`, [l.parcela ? `Parcela ${l.parcela}` : "", l.agrupado_em ? "agrupado em outro" : ""].filter(Boolean).join(" · "), "grid-numero"),
    pessoa: (l) => comSub(l.pessoa_nome, l.pessoa_sub),
    rateado: (l) => `<span class="font-weight-bold">${numero(l.valor)}</span>${l.diferente
        ? `<div class="rat-diferente" title="Soma do rateio: ${brl(l.soma_rateio)} · valor do título: ${brl(l.valor_titulo)}"><i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>rateio diferente do título</div>` : ""}`,
    percentual: (l, c) => (l[c.dado] === null || l[c.dado] === undefined ? '<span class="grid-subtitulo">—</span>' : `${numero(l[c.dado])}<span class="grid-subtitulo">%</span>`),
    situacao_titulo: (l) => `<span class="badge ${SITUACAO[l.situacao][1]}">${SITUACAO[l.situacao][0]}</span>`,
};

function desenharCelula(c, l) {
    const dado = c.dado || c.coluna;
    return DESENHOS[c.tipo] ? DESENHOS[c.tipo](l, { ...c, dado }) : formatarValor(c, l[dado]);
}

/** Colunas da grid: fixas no sintético; as escolhidas pelo usuário no analítico. */
function colunasDoTipo() {
    if (analitico()) return colunasEscolhidas(colunasGrid);
    return COLUNAS_SINTETICO.map((c) => (c.coluna === "nome" && campo("agrupar").val() !== "nenhum" ? { ...c, rotulo: opcao("agrupar") } : c));
}

/** A linha do grupo ocupa todas as colunas que estão aparecendo no cabeçalho. */
function ajustarGrupos() {
    const visiveis = $("#rat_tabela thead th:visible").length;
    // Troca a célula em vez de só mudar o colspan: o Chrome não recalcula a largura da célula já desenhada
    $("#rat_tabela tr.rat-grupo td").each(function () {
        if (this.colSpan !== visiveis) $(this).replaceWith($(this).clone().attr("colspan", visiveis));
    });
}

/** Linha que abre cada grupo da página: "Recebimentos · Energia" com o subtotal; no sintético, só a natureza com o total. */
function desenharGrupos(d) {
    if (!d) return;
    let anterior = null;
    tabela.rows({ page: "current" }).every(function (indice, t, posicao) {
        const l = d.data[posicao];
        if (!l) return;
        const chave = d.tipo === "analitico" ? `${l.natureza}|${l.grupo_chave}` : l.natureza;
        if (chave === anterior) return;
        anterior = chave;
        const s = d.tipo === "analitico" ? d.subtotais[chave] : d.resumo[l.natureza];
        const nome = d.tipo === "analitico" && d.agrupar !== "nenhum" ? `${NATUREZA[l.natureza]} · ${l.grupo_nome}` : NATUREZA[l.natureza];
        $(this.node()).before(`<tr class="dtrg-group rat-grupo"><td><div>${escapar(nome)}${d.tipo === "analitico" && s.sub ? ` <span class="grid-subtitulo">${escapar(s.sub)}</span>` : ""}</div>`
            + `<div class="rat-grupo-totais">${qtd(s.titulos, "título", "títulos")} · ${qtd(s.linhas, "linha", "linhas")} · <b>valor rateado ${brl(s.valor)}</b></div></td></tr>`);
    });
    ajustarGrupos();
    // O modo responsivo decide as colunas visíveis depois do desenho
    setTimeout(ajustarGrupos, 0);
}

async function consultar(params) {
    const busca = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
    const resposta = await fetch(`${api_url}/relatorio_rateios/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function montarGrid() {
    const colunas = colunasDoTipo();
    colunasAtuais = colunas;
    if (tabela) tabela.destroy();
    campo("grid").html(`
        <table id="rat_tabela" class="table grid-padrao w-100">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    linhasCarregadas.clear();
    let pagina = null;

    tabela = $("#rat_tabela").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o relatório…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        // Coluna 0: caixa de seleção com a chave da linha (soma e exportação das marcadas)
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2, className: "all" },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["grupo", "pessoa"].includes(c.tipo) ? "rat-largo" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 4, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (linha, dados, indice) => {
            const l = pagina && pagina.data[indice];
            if (l && pagina.tipo === "analitico") $(linha).attr({ "data-acao-linha": acaoTitulo(l), "data-codigo": l.codigo, title: "Dois cliques abrem o título" });
        },
        drawCallback: () => desenharGrupos(pagina),
        ajax: (data, callback) => {
            const vazio = () => { pagina = null; desenharQuadros(null); campo("resumo").empty(); callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); };
            const ordem = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (analitico()) params.colunas = colunas.map((c) => c.coluna).join(",");
            if (ordem && ordenacao[ordem.column]) Object.assign(params, { ordem: ordenacao[ordem.column], direcao: ordem.dir });
            consultar(params).then((r) => {
                if (!r.ok) {
                    avisarErroApi(r, "Não foi possível montar o relatório");
                    return vazio();
                }
                const d = r.dados;
                // Visibilidade (ex.: usuário sem empresa liberada): a API avisa por que nada aparece
                if (d.aviso && d.aviso !== avisoMostrado) toastr["warning"](d.aviso);
                avisoMostrado = d.aviso || "";
                pagina = d;
                desenharQuadros(d);
                callback({
                    draw: data.draw,
                    recordsTotal: d.total,
                    recordsFiltered: d.total,
                    data: d.data.map((l) => {
                        const chave = d.tipo === "analitico" ? l.linha : l.id;
                        linhasCarregadas.set(chave, l);
                        const menu = itensMenu(l, d.tipo, d.agrupar);
                        return [escapar(chave), ...colunas.map((c) => desenharCelula(c, l)), menu ? botaoMaisAcoes(menu) : ""];
                    }),
                });
                descreverResumo(d);
                resumirSelecionadas();
            }).catch(() => {
                vazio();
                toastr["error"]("Não foi possível carregar o relatório. Tente novamente.");
            });
        },
    });
    // O modo responsivo esconde/mostra colunas: a linha do grupo acompanha a quantidade de colunas visíveis
    tabela.on("responsive-resize", ajustarGrupos);
}

const selecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

/** Soma das linhas marcadas, por natureza, e a quantidade no menu Exportar (a exportação usa só elas). */
function resumirSelecionadas() {
    const chaves = selecionadas();
    $(".qtd-selecionados").text(chaves.length ? `(${chaves.length})` : "");
    const linhas = chaves.map((k) => linhasCarregadas.get(k)).filter(Boolean);
    if (!linhas.length) return campo("selecao").addClass("d-none").empty();
    const somas = Object.keys(NATUREZA).map((nat) => [nat, linhas.filter((l) => l.natureza === nat)]).filter(([, l]) => l.length)
        .map(([nat, l]) => `${NATUREZA[nat].toLowerCase()} ${brl(l.reduce((t, x) => t + Number(x.valor || 0), 0))}`);
    campo("selecao").removeClass("d-none").html(`<b>${qtd(linhas.length, "linha marcada", "linhas marcadas")}:</b> ${somas.join(" · ")}`
        + ' <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="btnLimparSelecao">limpar seleção</button>');
}

/** Consulta de novo com os filtros da tela; `remontar` quando as colunas mudam (tipo ou agrupamento). */
function recarregar({ remontar = false, voltarOrdem = false } = {}) {
    campo("datas").toggleClass("d-none", campo("periodo").val() !== "personalizado");
    guardarFiltros();
    if (!tabela) return;
    if (remontar) {
        montarGrid();
        return resumirSelecionadas();
    }
    // Filtros novos: as linhas mudam, então a seleção começa de novo
    tabela.column(0).checkboxes.deselectAll();
    linhasCarregadas.clear();
    resumirSelecionadas();
    if (voltarOrdem) tabela.order([]);
    tabela.ajax.reload();
}

// ---------- Início ----------

$(async function () {
    opcoes = (await api_get("/relatorio_rateios/opcoes").catch(() => null)) || {};
    if (!opcoes.agrupamentos) {
        avisarErroApi({ status: Number(String(opcoes || "").replace(/\D/g, "")) || 0, dados: null, mensagem: "" }, "Não foi possível abrir o relatório");
        return;
    }
    const encher = (nome, lista) => lista.forEach((o) => campo(nome).append(new Option(o.texto, o.valor)));
    encher("agrupar", opcoes.agrupamentos);
    if (opcoes.naturezas.length > 1) campo("naturezas").append(new Option("Os dois", ""));
    encher("naturezas", opcoes.naturezas);
    if (opcoes.naturezas.length === 1) PADRAO.naturezas = opcoes.naturezas[0].valor;
    encher("situacao", opcoes.situacoes);
    encher("titulos", opcoes.titulos);
    encher("tipo_data", opcoes.tipos_data);
    encher("filial", opcoes.empresas);
    // Cliente só para quem vê os recebimentos, e fornecedor só para quem vê os pagamentos (o outro lado não tem linhas)
    Object.entries(PESSOAS).forEach(([k, p]) => $(`[data-pessoa=${k}]`).toggleClass("d-none", !opcoes.naturezas.some((x) => x.valor === p.natureza)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/relatorio_rateios/filtros",
        nomeSingular: "linha",
        nomePlural: "linhas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/relatorio_rateios/", { ...lerFiltrosRapidos(), tipo: "analitico", avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid(TELA)]);
    aplicarEstado(lerSalvo(CHAVE_FILTROS) || {});
    campo("datas").toggleClass("d-none", campo("periodo").val() !== "personalizado");
    montarGrid();

    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: TELA,
        estado: colunasGrid,
        textos: { titulo: "Colunas do relatório analítico", ajuda: "Marque as colunas das linhas do rateio e use as setas para mudar a ordem. O sintético tem colunas fixas. A escolha vale só para você." },
        aoAplicar: () => {
            if (analitico()) recarregar({ remontar: true });
            else toastr["info"]("As colunas escolhidas aparecem no relatório analítico.");
        },
    }));

    campo("grid").on("change", "input[type=checkbox]", () => setTimeout(resumirSelecionadas));
    campo("grid").on("select.dt deselect.dt", "table", () => setTimeout(resumirSelecionadas));
    $(document).on("click", "#btnLimparSelecao", () => { tabela.column(0).checkboxes.deselectAll(); resumirSelecionadas(); });

    // Ações da linha: menu e dois cliques (abre o título)
    campo("grid").on("click", "[data-acao-relatorio]", function (e) {
        e.preventDefault();
        executar($(this).data("acao-relatorio"), $(this).data("codigo"));
    });
    campo("grid").on("dblclick", "tr[data-acao-linha] td:not(:first-child)", function (e) {
        if ($(e.target).closest("button, a, .dropdown-menu").length) return;
        const linha = $(this).closest("tr");
        executar(linha.data("acao-linha"), linha.data("codigo"));
    });

    // Filtros
    $("#rat_tipo, #rat_agrupar").on("change", () => recarregar({ remontar: true }));
    campo("periodo").on("change", () => {
        if (campo("periodo").val() === "personalizado") {
            if (!campo("data_inicial").val()) campo("data_inicial").val(opcoes.padroes.data_inicial);
            if (!campo("data_final").val()) campo("data_final").val(opcoes.padroes.data_final);
        }
        recarregar();
    });
    $("#rat_naturezas, #rat_situacao, #rat_titulos, #rat_tipo_data, #rat_data_inicial, #rat_data_final, #rat_filial, #rat_nome").on("change", () => recarregar());

    let temporizador = null;
    campo("texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 400); });

    Object.entries(PESSOAS).forEach(([k, p]) => {
        const abrir = () => p.buscar({
            titulo: p.titulo,
            params: {},
            aoSelecionar: (r) => { definirPessoa(k, r.codigo, p.texto(r)); recarregar(); },
            aoLimpar: () => { definirPessoa(k, "", ""); recarregar(); },
            temValor: () => !!campo(k).val(),
        });
        $(`#rat_${k}_buscar, #rat_${k}_texto`).on("click", abrir);
        campo(`${k}_texto`).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        const antes = [campo("tipo").val(), campo("agrupar").val()].join();
        aplicarEstado({});
        recarregar({ remontar: antes !== [campo("tipo").val(), campo("agrupar").val()].join(), voltarOrdem: true });
    });

    // Exporta todas as linhas (ou só as marcadas) com os filtros e a ordem atuais
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const params = { ...lerFiltros(), descricao: textoFiltros().join(" · ") };
        if (analitico()) params.colunas = colunasAtuais.map((c) => c.coluna).join(",");
        const ordem = tabela.order()[0];
        if (ordem && ordenacao[ordem[0]]) Object.assign(params, { ordem: ordenacao[ordem[0]], direcao: ordem[1] });
        if (params.avancado) params.avancado_texto = filtroAvancado.descricao();
        const marcadas = selecionadas();
        if (marcadas.length) params.selecionados = marcadas.join("~");
        abrirExportacao({ url: `${window.base_url || ""}/financial/apportionment_report/exportar/${formato}?${new URLSearchParams(params)}`, formato, tabela, titulo: "Relatório de rateios" });
    });
});
