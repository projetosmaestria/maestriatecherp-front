import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd, moeda } from "../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Estoque > Produtos nos setores (desktop VENDAS/RelProdutoSetor.pas, permissão 051.02).
 * Filtros do desktop (setor, produto, marca, grupo, subgrupo, último fornecedor, situação do estoque, lote/série e
 * cadastro ativo/inativo) e a grid em ordem de setor e descrição, com uma linha de cabeçalho por setor que traz o
 * subtotal do setor inteiro (API /produtos_setores, paginada no servidor). Custos e preço só com 009.11.
 */

const CHAVE_FILTROS = "produtos_setores_filtros";
// Como o desktop: todas as situações de estoque, só produtos ativos, sem lote/série
const padrao = () => ({
    texto: "", setores: [], estoque: "todas", lotes: false, filial: "", produto: "", produto_texto: "", cadastro: "ativos",
    marca: [], grupo: [], subgrupo: [], fornecedor: "", fornecedor_texto: "", tabela: "",
});
const MAIS_FILTROS = ["filial", "produto", "marca", "grupo", "subgrupo", "fornecedor"];

let opcoes = null;
let tabela = null;
let resposta = null;

const lista = (id) => ($(id).val() || []).map(String);
const textoSelecionado = (id) => $(`${id} option:selected`).map(function () { return $(this).text(); }).get().join(", ");
const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const q = (v) => qtd(v, casasQtd());
const verCustos = () => !!(opcoes && opcoes.permissoes && opcoes.permissoes.custos);
// api_get devolve um texto ("HTTP error: 403") quando a API recusa, em vez de lançar
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        setores: lista("#filtro_setores"),
        estoque: $("#filtro_estoque").val() || "todas",
        lotes: $("#filtro_lotes").is(":checked"),
        filial: $("#filtro_filial").val() || "",
        produto: $("#filtro_produto").val() || "",
        produto_texto: $("#filtro_produto_texto").val() || "",
        cadastro: $("#filtro_cadastro").val() || "ativos",
        marca: lista("#filtro_marca"),
        grupo: lista("#filtro_grupo"),
        subgrupo: lista("#filtro_subgrupo"),
        fornecedor: $("#filtro_fornecedor").val() || "",
        fornecedor_texto: $("#filtro_fornecedor_texto").val() || "",
        tabela: $("#filtro_tabela").val() || "",
    };
}

/** Parâmetros da API (listas viram "1,2"; vazios saem). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        texto: f.texto, setores: f.setores.join(","), estoque: f.estoque, lotes: f.lotes ? "S" : "", filial: f.filial, produto: f.produto,
        cadastro: f.cadastro, marca: f.marca.join(","), grupo: f.grupo.join(","), subgrupo: f.subgrupo.join(","), fornecedor: f.fornecedor,
        tabela: verCustos() ? f.tabela : "",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

function definirCampo(id, codigo, texto) {
    $(`#filtro_${id}`).val(codigo || "");
    $(`#filtro_${id}_texto`).val(codigo ? texto : "").attr("title", codigo ? texto : "");
    $(`#btnLimpar${id === "produto" ? "Produto" : "Fornecedor"}`).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_filial").val(f.filial || "");
    filtrarSetores();
    $("#filtro_setores").val(f.setores || []).trigger("change.select2");
    $("#filtro_estoque").val(f.estoque || "todas");
    $("#filtro_lotes").prop("checked", !!f.lotes);
    definirCampo("produto", f.produto, f.produto_texto);
    $("#filtro_cadastro").val(f.cadastro || "ativos");
    $("#filtro_marca").val(f.marca || []).trigger("change.select2");
    $("#filtro_grupo").val(f.grupo || []).trigger("change.select2");
    $("#filtro_subgrupo").val(f.subgrupo || []).trigger("change.select2");
    definirCampo("fornecedor", f.fornecedor, f.fornecedor_texto);
    if (verCustos()) $("#filtro_tabela").val(f.tabela || String(opcoes.tabela_padrao || ""));
    contarMaisFiltros();
}

/** Setores da empresa escolhida (todas as liberadas: todos), mantendo os já marcados que continuam valendo. */
function filtrarSetores() {
    if (!opcoes) return;
    const filial = $("#filtro_filial").val();
    const marcados = lista("#filtro_setores");
    const setores = opcoes.setores.filter((s) => !filial || String(s.filial) === String(filial));
    const variasEmpresas = !filial && new Set(opcoes.setores.map((s) => s.filial)).size > 1;
    $("#filtro_setores").html(setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}${variasEmpresas ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join(""))
        .val(marcados.filter((c) => setores.some((s) => String(s.codigo) === c))).trigger("change.select2");
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => (Array.isArray(f[k]) ? f[k].length : f[k])).length + (f.cadastro !== "ativos" ? 1 : 0);
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Resumo dos filtros e totais gerais (de tudo o que está filtrado, não só da página). */
function descrever() {
    const f = lerFiltrosTela();
    const total = resposta ? resposta.total : 0;
    const partes = [];
    partes.push(f.setores.length ? plural(f.setores.length, "setor", "setores") : "todos os setores liberados");
    if (f.estoque !== "todas") partes.push(`estoque ${textoSelecionado("#filtro_estoque").toLowerCase()}`);
    if (f.lotes) partes.push("com lotes/séries");
    if (f.filial) partes.push(textoSelecionado("#filtro_filial"));
    if (f.produto) partes.push(f.produto_texto);
    if (f.cadastro !== "ativos") partes.push(`cadastro: ${textoSelecionado("#filtro_cadastro").toLowerCase()}`);
    if (f.marca.length) partes.push(plural(f.marca.length, "marca", "marcas"));
    if (f.grupo.length) partes.push(plural(f.grupo.length, "grupo", "grupos"));
    if (f.subgrupo.length) partes.push(plural(f.subgrupo.length, "subgrupo", "subgrupos"));
    if (f.fornecedor) partes.push(`último fornecedor ${f.fornecedor_texto}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_filtros").text(`${plural(total, "registro", "registros")} · ${partes.join(" · ")}`);

    const t = resposta && resposta.totais;
    if (!t || !t.registros) { $("#totais_produtos_setores").html(""); return; }
    const custos = resposta.contexto && resposta.contexto.ver_custos;
    $("#totais_produtos_setores").html([
        `<span>Setores: <b>${(resposta.subtotais || []).length}</b></span>`,
        `<span>Registros: <b>${t.registros.toLocaleString("pt-BR")}</b></span>`,
        `<span title="Soma dos saldos, cada um na unidade ligada ao setor">Estoque: <b>${q(t.estoque)}</b></span>`,
        custos ? `<span>Custo médio: <b>${moeda(t.custo_medio_total)}</b></span>` : "",
        custos ? `<span>Último custo: <b>${moeda(t.ult_custo_total)}</b></span>` : "",
        custos ? `<span title="Tabela ${escapar(textoSelecionado("#filtro_tabela"))}">Preço de venda: <b>${moeda(t.preco_total)}</b></span>` : "",
    ].filter(Boolean).join(""));
}

/* ---------------------------------------------------------------- grid */

function colunas() {
    const r = (opcoes && opcoes.rotulos) || {};
    const c = [
        { rotulo: "Código", classe: "text-nowrap", celula: (o) => `<span class="grid-numero">${escapar(o.produto)}</span>` },
        { rotulo: r.id1 || "Identificação 1", classe: "grid-quebra", celula: (o) => escapar(o.identificacao_1) },
        { rotulo: r.id2 || "Identificação 2", classe: "grid-quebra", celula: (o) => escapar(o.identificacao_2) },
        { rotulo: "Descrição", classe: "grid-quebra", prioridade: 1, celula: celulaDescricao },
        { rotulo: "Unidade", classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
        { rotulo: "Estoque", classe: "text-right text-nowrap", prioridade: 2, celula: celulaEstoque },
    ];
    if (verCustos()) {
        c.push(
            { rotulo: "Custo médio", classe: "text-right text-nowrap", celula: (o) => moeda(o.custo_medio) },
            { rotulo: "Custo médio total", classe: "text-right text-nowrap", celula: (o) => moeda(o.custo_medio_total) },
            { rotulo: "Último custo", classe: "text-right text-nowrap", celula: (o) => moeda(o.ult_custo) },
            { rotulo: "Último custo total", classe: "text-right text-nowrap", celula: (o) => moeda(o.ult_custo_total) },
            { rotulo: "Preço venda", classe: "text-right text-nowrap", celula: (o) => moeda(o.preco) },
            { rotulo: "Preço venda total", classe: "text-right text-nowrap", celula: (o) => moeda(o.preco_total) },
        );
    }
    return c;
}

function celulaDescricao(o) {
    const detalhes = [o.num_fabricante, o.local ? `Local ${o.local}` : ""].filter(Boolean).map(escapar).join(" · ");
    const inativo = o.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>';
    const lotes = (o.lotes || []).length
        ? `<ul class="ps-lotes">${o.lotes.map((l) => `<li><i class="fas fa-tag text-muted mr-1"></i>${escapar(l.lote_serie)}: <b>${q(l.estoque)}</b> ${escapar(l.unidade)}</li>`).join("")}</ul>`
        : (o.lote_serie && lerFiltrosTela().lotes ? '<ul class="ps-lotes"><li>Sem lote/série nesta situação de estoque</li></ul>' : "");
    return `<div class="grid-titulo">${escapar(o.descricao)}${inativo}</div>${detalhes ? `<div class="grid-subtitulo">${detalhes}</div>` : ""}${lotes}`;
}

function celulaEstoque(o) {
    const negativo = Number(o.estoque) < 0 ? " text-danger" : "";
    return `<span class="grid-numero font-weight-bold${negativo}">${q(o.estoque)}</span>`;
}

function textoSubtotal(s, custos) {
    const partes = [plural(s.registros, "registro", "registros"), `estoque ${q(s.estoque)}`];
    if (custos) partes.push(`custo médio ${moeda(s.custo_medio_total)}`, `último custo ${moeda(s.ult_custo_total)}`, `preço de venda ${moeda(s.preco_total)}`);
    return partes.join(" · ");
}

function montarGrid(aoCarregar) {
    const cols = colunas();
    $("#datatable-list-produtos-setores").html(`
        <table id="datatable-produtos-setores" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th${c.classe.includes("text-right") ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let setorDaLinha = [];
    tabela = $("#datatable-produtos-setores").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem fixa do relatório: setor e descrição
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Montando o relatório…" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 3 })),
        ajax: (data, callback) => {
            api_get("/produtos_setores/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(String(r || "").includes("403")
                        ? "Você não tem permissão para um ou mais setores escolhidos." : "");
                    resposta = r;
                    const linhas = r && Array.isArray(r.data) ? r.data : [];
                    setorDaLinha = linhas.map((o) => o.setor);
                    const total = r ? Number(r.total) || 0 : 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Produtos nos setores:", erro);
                    resposta = null;
                    setorDaLinha = [];
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]((erro && erro.message) || "Não foi possível montar o relatório agora. Tente novamente.");
                });
        },
        // "Setor: código - nome" (como o fr3) antes da primeira linha de cada setor na página, com o subtotal do setor inteiro
        drawCallback: function () {
            const $corpo = $(this).find("tbody");
            $corpo.find("tr.ps-setor").remove();
            if (!resposta || !resposta.subtotais) return;
            const subtotal = new Map(resposta.subtotais.map((s) => [s.setor, s]));
            const custos = resposta.contexto && resposta.contexto.ver_custos;
            const colspan = $(this).find("thead th:visible").length || cols.length;
            const variasEmpresas = new Set(resposta.subtotais.map((s) => s.filial)).size > 1;
            let anterior = null;
            $corpo.children("tr").not(".child").each(function () {
                const indice = tabela.row(this).index();
                const setor = indice === undefined ? null : setorDaLinha[indice];
                if (setor === null || setor === undefined || setor === anterior) return;
                anterior = setor;
                const s = subtotal.get(setor);
                if (!s) return;
                const empresa = variasEmpresas && s.empresa ? ` (${s.empresa})` : "";
                $(this).before(`<tr class="ps-setor dtrg-group"><td colspan="${colspan}">Setor: ${escapar(`${s.setor} - ${s.setor_nome}${empresa}`)}<span class="ps-setor-totais">${escapar(textoSubtotal(s, custos))}</span></td></tr>`);
            });
        },
    });
    tabela.on("draw", aoCarregar);
}

/* ---------------------------------------------------------------- opções */

async function carregarOpcoes() {
    const r = await api_get("/produtos_setores/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"]("Não foi possível carregar os setores e as listas da tela.");
    opcoes = respostaValida(r) ? r : { setores: [], empresas: [], tabelas: [], grupos: [], subgrupos: [], marcas: [], casas: { quantidade: 3 }, rotulos: {}, permissoes: {} };
    const opcoesDe = (itens) => (itens || []).map((x) => `<option value="${escapar(x.valor)}">${escapar(x.texto)}</option>`).join("");
    $("#filtro_filial").append(opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#filtro_marca").html(opcoesDe(opcoes.marcas));
    $("#filtro_grupo").html(opcoesDe(opcoes.grupos));
    $("#filtro_subgrupo").html(opcoesDe(opcoes.subgrupos));
    if (opcoes.rotulos && opcoes.rotulos.marca) $("#rotulo_marca").text(opcoes.rotulos.marca);
    if (verCustos() && opcoes.tabelas.length) {
        $("#filtro_tabela").html(opcoes.tabelas.map((t) => `<option value="${t.codigo}">${t.codigo} - ${escapar(t.descricao)}</option>`).join(""));
        $("#grupo_tabela").removeClass("d-none");
    }
    $("#filtro_setores, #filtro_marca, #filtro_grupo, #filtro_subgrupo").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), closeOnSelect: false });
    });
    filtrarSetores();
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });

    const recarregar = () => {
        guardarFiltros();
        contarMaisFiltros();
        if (tabela) tabela.ajax.reload();
    };
    montarGrid(descrever);

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#filtro_setores, #filtro_estoque, #filtro_lotes, #filtro_cadastro, #filtro_marca, #filtro_grupo, #filtro_subgrupo, #filtro_tabela").on("change", recarregar);
    $("#filtro_filial").on("change", () => { filtrarSetores(); recarregar(); });

    $("#btnBuscarProduto, #filtro_produto_texto").on("click", () => buscarProduto({
        params: {},
        aoSelecionar: (p) => { definirCampo("produto", p.codigo, textoProduto(p)); recarregar(); },
        aoLimpar: () => { definirCampo("produto", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_produto").val(),
    }));
    $("#btnLimparProduto").on("click", () => { definirCampo("produto", "", ""); recarregar(); });
    $("#btnBuscarFornecedor, #filtro_fornecedor_texto").on("click", () => buscarFornecedor({
        titulo: "Último fornecedor",
        params: {},
        aoSelecionar: (r) => { definirCampo("fornecedor", r.codigo, textoFornecedor(r)); recarregar(); },
        aoLimpar: () => { definirCampo("fornecedor", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_fornecedor").val(),
    }));
    $("#btnLimparFornecedor").on("click", () => { definirCampo("fornecedor", "", ""); recarregar(); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    // Com algum filtro do painel em uso (voltando à tela), o painel já abre
    const f = lerFiltrosTela();
    if (MAIS_FILTROS.some((k) => (Array.isArray(f[k]) ? f[k].length : f[k])) || f.cadastro !== "ativos") $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta todos os registros dos filtros (ordem do relatório)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const atual = lerFiltrosTela();
        const extras = {
            filial_nome: atual.filial ? textoSelecionado("#filtro_filial") : "",
            produto_nome: atual.produto ? atual.produto_texto : "",
            marca_nome: atual.marca.length ? textoSelecionado("#filtro_marca") : "",
            grupo_nome: atual.grupo.length ? textoSelecionado("#filtro_grupo") : "",
            subgrupo_nome: atual.subgrupo.length ? textoSelecionado("#filtro_subgrupo") : "",
            fornecedor_nome: atual.fornecedor ? atual.fornecedor_texto : "",
            tabela_nome: verCustos() ? textoSelecionado("#filtro_tabela") : "",
        };
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...parametros(atual), ...extras }).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/products_by_sector/exportar/${formato}?${params}`, formato, tabela, titulo: "Produtos nos setores" });
    });

    $("#filtro_texto").trigger("focus");
});
