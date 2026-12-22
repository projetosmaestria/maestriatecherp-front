import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Estoque e entrega futura (desktop u_relEstoqueEntregaFutura.pas, permissão 051.02; custos com a
 * 009.11). Por produto: estoque dos setores ao fim da data, o que os pedidos de venda em aberto feitos até a data ainda
 * têm a entregar e o saldo, com o custo do saldo (API /estoque_entrega_futura, paginada no servidor). Agrupado, cada
 * grupo ganha uma linha de título e outra de subtotal; com os detalhes, os pedidos de cada produto vêm logo abaixo dele.
 */

const CHAVE_FILTROS = "estoque_entrega_futura_filtros";

const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Como o desktop: todas as empresas, setores que compõem o estoque, data de hoje, agrupado e com custo médio
const padrao = () => ({
    filial: "", setor: "", data: dataISO(new Date()), exibir: "todos",
    texto: "", grupos: [], tipo_pedido: "", unidade: "base", custo: "medio", agrupar: true, detalhes: false,
});

let opcoes = null;
let tabela = null;
let resposta = null;

const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const q = (v) => qtd(v, casasQtd());
const reais = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const verCustos = () => !!(opcoes && opcoes.ver_custos);
const nomeGrupo = (codigo, nome) => (codigo ? `${String(codigo).padStart(3, "0")} - ${nome}` : nome);

function lerFiltrosTela() {
    return {
        filial: $("#filtro_filial").val() || "",
        setor: $("#filtro_setor").val() || "",
        data: $("#filtro_data").val() || "",
        exibir: $("#filtro_exibir").val() || "todos",
        texto: $("#filtro_texto").val().trim(),
        grupos: $("#filtro_grupos").val() || [],
        tipo_pedido: $("#filtro_tipo_pedido").val() || "",
        unidade: $("#filtro_unidade").val() || "base",
        custo: $("#filtro_custo").val() || "medio",
        agrupar: $("#filtro_agrupar").is(":checked"),
        detalhes: $("#filtro_detalhes").is(":checked"),
    };
}

/** Parâmetros da API (vazios saem; agrupar e detalhes sempre vão como S/N). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        filial: f.filial, setor: f.setor, data: f.data, exibir: f.exibir, texto: f.texto, grupos: f.grupos.join(","),
        tipo_pedido: f.tipo_pedido, unidade: f.unidade, custo: verCustos() ? f.custo : "",
        agrupar: f.agrupar ? "S" : "N", detalhes: f.detalhes ? "S" : "N",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

/** O que falta para montar o relatório, ou "" quando os filtros estão completos. */
function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!opcoes || !opcoes.setores.length) return "Você não tem setores liberados para emitir este relatório.";
    if (!f.data) return "Informe a data: o estoque é o do fim do dia e entram os pedidos feitos até ela.";
    if (!f.setor && !setoresDaEmpresa(f.filial).some((s) => s.compoe_atual)) {
        return "A empresa escolhida não tem setores liberados que compõem o estoque atual. Escolha um setor.";
    }
    return "";
}

const setoresDaEmpresa = (filial) => opcoes.setores.filter((s) => !filial || String(s.filial) === String(filial));

/** Lista de setores da empresa escolhida (sem empresa: todos os liberados). */
function preencherSetores(filial, selecionado = "") {
    const variasEmpresas = !filial && opcoes.empresas.length > 1;
    const setores = setoresDaEmpresa(filial);
    $("#filtro_setor").html('<option value=""></option>' + setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}`
        + `${variasEmpresas && s.empresa ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join(""));
    const existe = setores.some((s) => String(s.codigo) === String(selecionado));
    $("#filtro_setor").val(existe ? String(selecionado) : null).trigger("change.select2");
}

function aplicarFiltros(f) {
    const existe = (lista, codigo) => !!codigo && lista.some((o) => String(o.codigo) === String(codigo));
    $("#filtro_filial").val(existe(opcoes.empresas, f.filial) ? String(f.filial) : "");
    preencherSetores($("#filtro_filial").val(), f.setor);
    $("#filtro_data").val(f.data || dataISO(new Date()));
    $("#filtro_exibir").val(f.exibir in (opcoes.exibir || {}) ? f.exibir : "todos");
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_grupos").val((f.grupos || []).filter((g) => existe(opcoes.grupos, g)).map(String)).trigger("change.select2");
    $("#filtro_tipo_pedido").val(existe(opcoes.tipos_pedido, f.tipo_pedido) ? String(f.tipo_pedido) : "");
    $("#filtro_unidade").val(f.unidade === "saida" ? "saida" : "base");
    $("#filtro_custo").val(f.custo === "ultimo" ? "ultimo" : "medio");
    $("#filtro_agrupar").prop("checked", f.agrupar !== false);
    $("#filtro_detalhes").prop("checked", !!f.detalhes);
    contarMaisFiltros();
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = [f.texto, f.grupos.length, f.tipo_pedido, f.unidade !== "base", verCustos() && f.custo !== "medio", !f.agrupar, f.detalhes]
        .filter(Boolean).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Resumo dos filtros e totais (de todos os produtos dos filtros, não só da página). */
function descrever() {
    const f = lerFiltrosTela();
    const problema = problemaDosFiltros(f);
    $("#aviso_entrega_futura").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros").text("");
        $("#totais_entrega_futura").html("");
        return;
    }
    const ctx = resposta && resposta.contexto;
    const setores = ctx && ctx.setores ? ctx.setores : [];
    const partes = [f.setor ? `setor ${f.setor}` : `${plural(setores.length, "setor", "setores")} do estoque atual`, `até ${dataBR(f.data)}`];
    if (f.exibir !== "todos") partes.push($("#filtro_exibir option:selected").text().toLowerCase());
    if (f.grupos.length) partes.push(plural(f.grupos.length, "grupo", "grupos"));
    if (f.tipo_pedido) partes.push($("#filtro_tipo_pedido option:selected").text());
    if (f.unidade !== "base") partes.push("padrão de saída");
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_filtros").text(`${plural(resposta ? resposta.total : 0, "produto", "produtos")} · ${partes.join(" · ")}`)
        .attr("title", setores.map((s) => `${s.codigo} - ${s.nome}`).join("\n"));

    const t = resposta && resposta.totais;
    if (!t) { $("#totais_entrega_futura").html(""); return; }
    $("#totais_entrega_futura").html([
        `<span>Na lista: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        `<span>Com pedidos a entregar: <b>${t.com_pedidos.toLocaleString("pt-BR")}</b></span>`,
        `<span title="Pedidos de venda em aberto com itens a entregar dos produtos da lista">Pedidos: <b>${t.pedidos.toLocaleString("pt-BR")}</b></span>`,
        t.em_falta ? `<span class="text-danger" title="Produtos em que o estoque não cobre os pedidos">Saldo negativo: <b>${t.em_falta.toLocaleString("pt-BR")}</b></span>` : "",
        verCustos() && t.custo_total !== null ? `<span>Custo do saldo: <b>R$ ${reais(t.custo_total)}</b></span>` : "",
    ].filter(Boolean).join(""));
}

/* ---------------------------------------------------------------- grid */

function colunas() {
    const numero = "text-right text-nowrap";
    const valor = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;
    const nomeCusto = $("#filtro_custo").val() === "ultimo" ? "Último custo" : "Custo médio";
    const c = [
        { rotulo: "Código", classe: "text-nowrap", celula: (o) => `<span class="grid-numero">${escapar(o.produto)}</span>` },
        { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Unid.", classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
        { rotulo: "(1) Estoque na data", classe: numero, prioridade: 3, celula: (o) => valor(o.estoque), titulo: "Estoque dos setores ao fim da data" },
        { rotulo: "(2) A entregar", classe: numero, prioridade: 4, celula: celulaAEntregar, titulo: "O que os pedidos de venda em aberto feitos até a data ainda têm a entregar" },
        { rotulo: "(3) Saldo", classe: numero, prioridade: 2, celula: (o) => valor(o.saldo, true), titulo: "Estoque na data menos os pedidos a entregar" },
    ];
    if (verCustos()) {
        c.push({ rotulo: nomeCusto, classe: numero, celula: (o) => `<span class="grid-numero">${reais(o.custo)}</span>`, titulo: `${nomeCusto} na unidade exibida` });
        c.push({ rotulo: "Custo do saldo", classe: numero, prioridade: 5, celula: (o) => `<span class="grid-numero${o.custo_total < 0 ? " text-danger" : ""}">${reais(o.custo_total)}</span>`, titulo: "Saldo × custo" });
    }
    return c;
}

function celulaProduto(o) {
    const avisos = o.ativo ? "" : ' <span class="badge badge-secondary">Inativo</span>';
    const sub = [o.identificacao_1, lerFiltrosTela().agrupar ? "" : nomeGrupo(o.grupo, o.grupo_nome)].filter(Boolean).map(escapar).join(" · ");
    return `<div class="grid-titulo">${escapar(o.descricao)}${avisos}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;
}

function celulaAEntregar(o) {
    const pedidos = o.pedidos_qtd ? `<div class="grid-subtitulo">${plural(o.pedidos_qtd, "pedido", "pedidos")}</div>` : "";
    return `<span class="grid-numero">${q(o.a_entregar)}</span>${pedidos}`;
}

/** Linha que ocupa a largura toda da grid (título e subtotal do grupo, pedidos do produto). */
const linhaInteira = (classe, html) => `<tr class="${classe}"><td colspan="${tabela.columns(":visible").count()}">${html}</td></tr>`;

function htmlSubtotal(g) {
    const itens = [
        `<span>${plural(g.produtos, "produto", "produtos")}</span>`,
        `<span>Estoque: ${q(g.estoque)}</span>`,
        `<span>A entregar: ${q(g.a_entregar)}</span>`,
        `<span class="${g.saldo < 0 ? "text-danger" : ""}">Saldo: ${q(g.saldo)}</span>`,
        verCustos() && g.custo_total !== null ? `<span>Custo do saldo: R$ ${reais(g.custo_total)}</span>` : "",
    ];
    return `<div class="ef-subtotal-valores"><span class="mr-auto">Total do grupo</span>${itens.filter(Boolean).join("")}</div>`;
}

function htmlPedidos(o) {
    return `<div class="ef-lista-pedidos">${o.pedidos.map((p) => `<div class="ef-pedido">`
        + `<span>Pedido <b>${p.pedido}</b> de ${dataBR(p.data)}</span>`
        + `<span>${escapar(p.situacao_nome)}${p.tipo_pedido_nome ? ` · ${escapar(p.tipo_pedido_nome)}` : ""}</span>`
        + (p.cliente ? `<span>${escapar(p.cliente)}</span>` : "")
        + (p.previsao ? `<span>Previsão: ${dataBR(p.previsao)}</span>` : "")
        + `<span>Pedido: ${q(p.pedida)} · Entregue: ${q(p.entregue)} · <b>A entregar: ${q(p.a_entregar)}</b></span>`
        + `</div>`).join("")}</div>`;
}

/**
 * Depois de desenhar a página: título do grupo antes do primeiro produto de cada grupo (ou do primeiro da página,
 * "continuação"), subtotal depois do último produto do grupo e pedidos de cada produto (com os detalhes).
 */
function decorarLinhas() {
    if (!tabela || !resposta || !Array.isArray(resposta.data)) return;
    const linhas = tabela.rows({ page: "current" }).nodes().toArray();
    const inicio = tabela.page.info().start;
    // Posição (na lista toda) do último produto de cada grupo, pela ordem dos subtotais
    const fimDoGrupo = new Map();
    let acumulado = 0;
    for (const g of resposta.grupos || []) { acumulado += g.produtos; fimDoGrupo.set(g.grupo, { ...g, fim: acumulado - 1 }); }

    resposta.data.forEach((o, i) => {
        const tr = linhas[i];
        if (!tr) return;
        const g = fimDoGrupo.get(o.grupo);
        if (g && (i === 0 || resposta.data[i - 1].grupo !== o.grupo)) {
            const continua = i === 0 && inicio + i > g.fim - g.produtos + 1;
            $(tr).before(linhaInteira("ef-grupo", `Grupo: ${escapar(nomeGrupo(o.grupo, o.grupo_nome))}${continua ? " <small>(continuação)</small>" : ""}`));
        }
        let depois = tr;
        if (Array.isArray(o.pedidos) && o.pedidos.length) {
            const linha = $(linhaInteira("ef-pedidos", htmlPedidos(o)));
            $(depois).after(linha);
            depois = linha;
        }
        if (g && inicio + i === g.fim) $(depois).after(linhaInteira("ef-subtotal", htmlSubtotal(g)));
    });
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const cols = colunas();
    $("#datatable-list-entrega-futura").html(`
        <table id="datatable-entrega-futura" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-entrega-futura").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório: grupo e descrição (agrupado) ou descrição
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Apurando estoque e pedidos…", emptyTable: "Nenhum produto com os filtros escolhidos." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            if (problemaDosFiltros()) { resposta = null; vazio(); return; }
            api_get("/estoque_entrega_futura/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(String(r || "").includes("403") ? "Você não tem permissão para o setor escolhido." : "");
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Estoque e entrega futura:", erro);
                    resposta = null;
                    vazio();
                    toastr["error"]((erro && erro.message) || "Não foi possível montar o relatório agora. Tente novamente.");
                });
        },
        // Na opção (e não em .on("draw")): o primeiro desenho pode acontecer ainda dentro da criação da grid
        drawCallback: () => { descrever(); decorarLinhas(); },
    });
    // Colunas escondidas/mostradas pelo responsive mudam o colspan das linhas extras
    tabela.on("responsive-resize", () => { $("#datatable-entrega-futura tr.ef-grupo, #datatable-entrega-futura tr.ef-subtotal, #datatable-entrega-futura tr.ef-pedidos").remove(); decorarLinhas(); });
}

/* ---------------------------------------------------------------- grupos da empresa */

/**
 * Como o desktop: a empresa com grupos parametrizados (Parâmetros > Grupos de produtos por empresa) oferece marcar esses
 * grupos no filtro. Sem parâmetros, ou se a consulta falhar, o filtro fica como está.
 */
async function oferecerGruposDaEmpresa(filial) {
    if (!filial) return;
    const r = await api_get(`/empresas_grupos/${encodeURIComponent(filial)}`, {}).catch(() => null);
    const existentes = new Set(opcoes.grupos.map((g) => String(g.codigo)));
    const grupos = (respostaValida(r) && Array.isArray(r.grupos) ? r.grupos : []).filter((g) => existentes.has(String(g.codigo)));
    if (!grupos.length || $("#filtro_filial").val() !== filial) return;
    const confirmacao = await Swal.fire({
        icon: "question", title: "Marcar os grupos desta empresa?", html: `Grupos parametrizados: <b>${grupos.map((g) => escapar(g.nome)).join(", ")}</b>.`,
        showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Não", confirmButtonColor: "#375265",
    });
    if (confirmacao.isConfirmed) $("#filtro_grupos").val(grupos.map((g) => String(g.codigo))).trigger("change");
}

/* ---------------------------------------------------------------- opções */

const opcoesDe = (objeto) => Object.entries(objeto || {}).map(([valor, nome]) => `<option value="${valor}">${escapar(nome)}</option>`).join("");

async function carregarOpcoes() {
    const r = await api_get("/estoque_entrega_futura/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"]("Não foi possível carregar as opções da tela.");
    opcoes = respostaValida(r) ? r : {
        empresas: [], setores: [], grupos: [], tipos_pedido: [], exibir: { todos: "Com estoque ou pedidos a entregar" },
        unidades: { base: "Unidade base" }, custos: { medio: "Custo médio" }, casas: { quantidade: 3 }, ver_custos: false,
    };
    $("#filtro_filial").html('<option value="">(Todas)</option>' + opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#filtro_exibir").html(opcoesDe(opcoes.exibir));
    $("#filtro_unidade").html(opcoesDe(opcoes.unidades));
    $("#filtro_custo").html(opcoesDe(opcoes.custos));
    $(".ef-custo").toggleClass("d-none", !verCustos());
    $("#filtro_tipo_pedido").html('<option value="">Todos</option>' + opcoes.tipos_pedido.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    $("#filtro_grupos").html(opcoes.grupos.map((g) => `<option value="${g.codigo}">${escapar(nomeGrupo(g.codigo, g.nome))}</option>`).join(""));
    $("#filtro_setor, #filtro_grupos").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $(this).data("placeholder"), allowClear: true });
    });
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });

    const recarregar = () => {
        guardarFiltros();
        contarMaisFiltros();
        if (tabela) tabela.ajax.reload();
    };
    // Custo e agrupamento mudam colunas e linhas: a grid é remontada
    const remontar = () => { guardarFiltros(); contarMaisFiltros(); montarGrid(); };
    montarGrid();

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#filtro_filial").on("change", () => {
        const filial = $("#filtro_filial").val();
        preencherSetores(filial, $("#filtro_setor").val());
        recarregar();
        oferecerGruposDaEmpresa(filial);
    });
    $("#filtro_setor, #filtro_data, #filtro_exibir, #filtro_grupos, #filtro_tipo_pedido, #filtro_unidade, #filtro_detalhes").on("change", recarregar);
    $("#filtro_custo, #filtro_agrupar").on("change", remontar);

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém empresa e setor; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), filial: atual.filial, setor: atual.setor });
        remontar();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const problema = problemaDosFiltros();
        if (problema) { toastr["warning"](problema); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams(parametros());
        abrirExportacao({ url: `${base()}/purchase/future_delivery_stock/exportar/${formato}?${params}`, formato, tabela, titulo: "Estoque e entrega futura" });
    });
});
