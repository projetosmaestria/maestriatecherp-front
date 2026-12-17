import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd } from "../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Compras > Estoque > Movimentação por intervalo (desktop VENDAS/CurvaABC.pas, permissão 030.01). Entradas e saídas de
 * faturamento de cada produto em até seis intervalos de datas, com os totais, o saldo e o estoque atual; paginado no
 * servidor por produto (API /movimentacao_intervalos).
 */

const CHAVE_FILTROS = "movimentacao_intervalos_filtros";
const BUSCAS = ["produto", "fornecedor"];
const LISTAS = ["filtro_transacoes", "filtro_grupo", "filtro_subgrupo", "filtro_marca", "filtro_categoria"];

const padrao = () => ({
    intervalos: (opcoes && opcoes.padroes && opcoes.padroes.intervalos) || [],
    identificacao: "descricao", unidade: "base", filial: "", transacoes: [], grupo: "", subgrupo: "", marca: "", categoria: "",
    produto: "", produto_texto: "", fornecedor: "", fornecedor_texto: "",
});

let opcoes = null;
let tabela = null;
let resposta = null;

const maximoIntervalos = () => (opcoes && opcoes.limites && opcoes.limites.intervalos) || 6;
const q = (v) => qtd(v, (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3);
const respostaValida = (r) => r !== null && typeof r === "object";
const dataBR = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || "")) ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const dataCurta = (iso) => dataBR(iso).slice(0, 5);
const textoSelecionado = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");

/* ---------------------------------------------------------------- intervalos */

function lerIntervalos() {
    return $("#lista_intervalos .mi-intervalo").toArray().map((el) => ({
        inicio: $(el).find(".mi-inicio").val() || "", fim: $(el).find(".mi-fim").val() || "",
    }));
}

function desenharIntervalos(lista) {
    $("#lista_intervalos").html(lista.map((iv, i) => `
        <div class="mi-intervalo">
            <span class="mi-numero">${i + 1}º</span>
            <input type="date" class="form-control form-control-sm mi-inicio" value="${escapar(iv.inicio)}" aria-label="Início do ${i + 1}º intervalo">
            <span class="text-muted">a</span>
            <input type="date" class="form-control form-control-sm mi-fim" value="${escapar(iv.fim)}" aria-label="Fim do ${i + 1}º intervalo">
            <button type="button" class="btn btn-sm btn-link text-danger mi-remover${lista.length > 1 ? "" : " invisible"}" title="Remover o intervalo" aria-label="Remover o ${i + 1}º intervalo">
                <i class="fas fa-times"></i>
            </button>
        </div>`).join(""));
    $("#btnAdicionarIntervalo").prop("disabled", lista.length >= maximoIntervalos());
}

/** Próximo intervalo: do dia seguinte ao fim do último até o fim do mês dele. */
function proximoIntervalo(lista) {
    const ultimo = lista[lista.length - 1];
    const base = ultimo && ultimo.fim ? new Date(`${ultimo.fim}T12:00:00`) : new Date();
    base.setDate(base.getDate() + 1);
    const fim = new Date(base.getFullYear(), base.getMonth() + 1, 0, 12);
    const iso = (d) => d.toISOString().slice(0, 10);
    return { inicio: iso(base), fim: iso(fim) };
}

/** Erro dos intervalos (vazio, ordem, sobreposição) ou "". */
function problemaDosIntervalos(lista) {
    if (!lista.length) return "Informe ao menos um intervalo de datas.";
    for (let i = 0; i < lista.length; i++) {
        const iv = lista[i];
        if (!iv.inicio || !iv.fim) return `Informe as datas do ${i + 1}º intervalo.`;
        if (iv.inicio > iv.fim) return `No ${i + 1}º intervalo a data inicial é depois da final.`;
        if (i > 0 && iv.inicio <= lista[i - 1].fim) return `O ${i + 1}º intervalo começa antes do fim do ${i}º: use intervalos em ordem e sem sobreposição.`;
    }
    return "";
}

/* ---------------------------------------------------------------- filtros */

function lerFiltrosTela() {
    const f = {
        intervalos: lerIntervalos(),
        filial: $("#filtro_filial").val() || "",
        transacoes: $("#filtro_transacoes").val() || [],
        grupo: $("#filtro_grupo").val() || "",
        subgrupo: $("#filtro_subgrupo").val() || "",
        marca: $("#filtro_marca").val() || "",
        categoria: $("#filtro_categoria").val() || "",
        identificacao: $("#filtro_identificacao").val() || "descricao",
        unidade: $("#filtro_unidade").val() || "base",
    };
    for (const b of BUSCAS) {
        f[b] = $(`#filtro_${b}`).val() || "";
        f[`${b}_texto`] = f[b] ? $(`#filtro_${b}_texto`).val() : "";
    }
    return f;
}

function parametros(f = lerFiltrosTela()) {
    const p = {
        intervalos: f.intervalos.map((iv) => `${iv.inicio}:${iv.fim}`).join(","), filial: f.filial, transacoes: f.transacoes.join(","),
        produto: f.produto, grupo: f.grupo, subgrupo: f.subgrupo, marca: f.marca, categoria: f.categoria, fornecedor: f.fornecedor,
        identificacao: f.identificacao, unidade: f.unidade,
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!opcoes || !opcoes.empresas.length) return "Você não tem empresas liberadas para emitir este relatório.";
    return problemaDosIntervalos(f.intervalos);
}

/** Transações da empresa escolhida (sem empresa: todas as liberadas). */
function preencherTransacoes(filial, selecionadas = []) {
    const varias = !filial && opcoes.empresas.length > 1;
    const lista = opcoes.transacoes.filter((t) => !filial || String(t.filial) === String(filial));
    $("#filtro_transacoes").html(lista.map((t) => `<option value="${escapar(t.valor)}">${t.codigo} - ${escapar(t.nome)}`
        + `${t.ent_sai ? ` (${t.ent_sai === "E" ? "entrada" : t.ent_sai === "S" ? "saída" : escapar(t.ent_sai)})` : ""}${varias ? ` · empresa ${t.filial}` : ""}</option>`).join(""));
    const validas = selecionadas.filter((v) => lista.some((t) => t.valor === v));
    $("#filtro_transacoes").val(validas).trigger("change.select2");
}

function preencherSubgrupos(grupo, selecionado = "") {
    const lista = (opcoes.subgrupos || []).filter((s) => !grupo || String(s.valor).split(":")[0] === String(grupo));
    $("#filtro_subgrupo").html('<option value=""></option>' + lista.map((s) => `<option value="${escapar(s.valor)}">${escapar(s.texto)}</option>`).join(""));
    $("#filtro_subgrupo").val(lista.some((s) => String(s.valor) === String(selecionado)) ? String(selecionado) : "").trigger("change.select2");
}

function definirBusca(nome, codigo, texto) {
    $(`#filtro_${nome}`).val(codigo || "");
    $(`#filtro_${nome}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${nome.charAt(0).toUpperCase()}${nome.slice(1)}`).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    const temOpcao = (lista, valor) => valor !== "" && valor !== undefined && valor !== null && (lista || []).some((o) => String(o.valor) === String(valor));
    const escolher = (id, lista, valor, reserva) => $(`#${id}`).val(temOpcao(lista, valor) ? String(valor) : reserva);
    const intervalos = Array.isArray(f.intervalos) && f.intervalos.length ? f.intervalos.slice(0, maximoIntervalos()) : padrao().intervalos;
    desenharIntervalos(intervalos);
    $("#filtro_filial").val(opcoes.empresas.some((e) => String(e.codigo) === String(f.filial)) ? String(f.filial) : "");
    preencherTransacoes($("#filtro_filial").val(), Array.isArray(f.transacoes) ? f.transacoes : []);
    escolher("filtro_grupo", opcoes.grupos, f.grupo, "").trigger("change.select2");
    preencherSubgrupos($("#filtro_grupo").val(), f.subgrupo);
    escolher("filtro_marca", opcoes.marcas, f.marca, "").trigger("change.select2");
    escolher("filtro_categoria", opcoes.categorias, f.categoria, "").trigger("change.select2");
    escolher("filtro_identificacao", opcoes.identificacoes, f.identificacao, "descricao");
    escolher("filtro_unidade", opcoes.unidades, f.unidade, "base");
    for (const b of BUSCAS) definirBusca(b, f[b], f[`${b}_texto`]);
    contarMaisFiltros();
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = [f.transacoes.length, f.fornecedor, f.grupo, f.subgrupo, f.marca, f.categoria, f.unidade !== "base"].filter(Boolean).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

function descrever() {
    const f = lerFiltrosTela();
    const problema = problemaDosFiltros(f);
    $("#aviso_intervalos").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros").text("");
        $("#totais_intervalos").html("");
        return;
    }
    const partes = [`${f.intervalos.length} ${f.intervalos.length === 1 ? "intervalo" : "intervalos"}: ${dataBR(f.intervalos[0].inicio)} a ${dataBR(f.intervalos[f.intervalos.length - 1].fim)}`,
        f.filial ? textoSelecionado("filtro_filial") : "todas as empresas liberadas"];
    if (f.produto) partes.push(f.produto_texto);
    if (f.transacoes.length) partes.push(`${f.transacoes.length} ${f.transacoes.length === 1 ? "transação" : "transações"}`);
    if (f.unidade !== "base") partes.push(textoSelecionado("filtro_unidade").toLowerCase());
    $("#resumo_filtros").text(partes.join(" · "));

    const t = resposta && resposta.totais_base;
    $("#totais_intervalos").html(resposta ? [
        `<span>Produtos: <b>${Number(resposta.total).toLocaleString("pt-BR")}</b></span>`,
        t ? `<span title="Soma de todos os produtos na unidade base">Entradas: <b>${q(t.entradas)}</b></span>` : "",
        t ? `<span title="Soma de todos os produtos na unidade base">Saídas: <b>${q(t.saidas)}</b></span>` : "",
        t ? `<span title="Entradas − saídas na unidade base">Saldo: <b class="${t.saldo < 0 ? "text-danger" : ""}">${q(t.saldo)}</b></span>` : "",
        t && f.unidade !== "base" ? '<span class="text-muted">(totais na unidade base)</span>' : "",
    ].filter(Boolean).join("") : "");
}

/* ---------------------------------------------------------------- grid */

const numero = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;
const entradaSaida = (iv) => `<span class="mi-es"><span class="${iv.entradas ? "mi-e" : "mi-zero"}" title="Entradas">↑ ${q(iv.entradas)}</span></span>`
    + `<span class="mi-es"><span class="${iv.saidas ? "mi-s" : "mi-zero"}" title="Saídas">↓ ${q(iv.saidas)}</span></span>`;

/** Primeira coluna conforme a identificação escolhida (como o desktop), com o resto embaixo. */
function celulaProduto(o) {
    const ident = lerFiltrosTela().identificacao;
    const principal = { codigo: `${o.produto} - ${o.descricao}`, codigo_barras: `${o.codigo_barras || "(sem código de barras)"} · ${o.descricao}`,
        referencia: `${o.referencia || "(sem referência)"} · ${o.descricao}` }[ident] || `${o.descricao}`;
    const sub = [ident !== "codigo" ? `Cód. ${o.produto}` : "", ident !== "referencia" && o.referencia ? `Ref. ${o.referencia}` : "",
        ident !== "codigo_barras" && o.codigo_barras ? `Cód. barras ${o.codigo_barras}` : "", o.unidade ? `Unid. ${o.unidade}` : ""].filter(Boolean);
    return `<div class="grid-titulo">${escapar(principal)}</div>${sub.length ? `<div class="grid-subtitulo">${escapar(sub.join(" · "))}</div>` : ""}`;
}

function colunas(intervalos) {
    const num = "text-right text-nowrap";
    return [
        { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        ...intervalos.map((iv, i) => ({
            rotulo: `${dataCurta(iv.inicio)} a ${dataCurta(iv.fim)}`, titulo: `${i + 1}º intervalo: ${dataBR(iv.inicio)} a ${dataBR(iv.fim)} (↑ entradas, ↓ saídas)`,
            classe: num, prioridade: 10 + intervalos.length - i, celula: (o) => entradaSaida(o.intervalos[i] || { entradas: 0, saidas: 0 }),
        })),
        { rotulo: "Total", classe: num, prioridade: 4, celula: (o) => entradaSaida(o), titulo: "Entradas e saídas de todos os intervalos" },
        { rotulo: "Saldo", classe: num, prioridade: 2, celula: (o) => numero(o.saldo, true), titulo: "Entradas − saídas" },
        { rotulo: "Estoque atual", classe: num, prioridade: 3, celula: (o) => numero(o.estoque_atual), titulo: "Estoque de hoje nos setores que compõem o estoque atual" },
    ];
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const f = lerFiltrosTela();
    const cols = colunas(problemaDosIntervalos(f.intervalos) ? [] : f.intervalos);
    $("#datatable-list-intervalos").html(`
        <table id="datatable-intervalos" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-intervalos").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem da identificação escolhida
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: {
            ...IDIOMA_DATATABLE,
            processing: "Somando os intervalos…",
            emptyTable: "Nenhum produto faturado nos intervalos escolhidos.",
            lengthMenu: "_MENU_ produtos por página",
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            if (problemaDosFiltros()) { resposta = null; vazio(); return; }
            api_get("/movimentacao_intervalos/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) {
                        const texto = String(r || "");
                        throw new Error(texto.includes("403") ? "Você não tem permissão para a empresa ou a transação escolhida."
                            : texto.includes("422") ? "Confira os intervalos e os filtros: algum valor não foi aceito." : "");
                    }
                    resposta = r;
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: (r.data || []).map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Movimentação por intervalo:", erro);
                    resposta = null;
                    vazio();
                    toastr["error"]((erro && erro.message) || "Não foi possível montar a movimentação por intervalo agora. Tente novamente.");
                });
        },
        drawCallback: () => descrever(),
    });
}

/* ---------------------------------------------------------------- opções */

const opcoesDe = (lista) => (lista || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

async function carregarOpcoes() {
    const r = await api_get("/movimentacao_intervalos/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"](String(r || "").includes("403") ? "Você não tem permissão para emitir a movimentação por intervalo (030.01)." : "Não foi possível carregar as opções da tela.");
    opcoes = respostaValida(r) ? r : {
        empresas: [], transacoes: [], grupos: [], subgrupos: [], marcas: [], categorias: [],
        identificacoes: [{ valor: "descricao", texto: "Descrição do produto" }], unidades: [{ valor: "base", texto: "Unidade base (fator 1)" }],
        padroes: { intervalos: [] }, casas: { quantidade: 3 }, limites: { intervalos: 6 },
    };
    $("#filtro_filial").html('<option value="">(Todas)</option>' + opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join(""));
    $("#filtro_identificacao").html(opcoesDe(opcoes.identificacoes));
    $("#filtro_unidade").html(opcoesDe(opcoes.unidades));
    $("#filtro_grupo").html('<option value=""></option>' + opcoesDe(opcoes.grupos));
    $("#filtro_marca").html('<option value=""></option>' + opcoesDe(opcoes.marcas));
    $("#filtro_categoria").html('<option value=""></option>' + opcoesDe(opcoes.categorias));
    LISTAS.forEach((id) => {
        const $s = $(`#${id}`);
        $s.select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $s.data("placeholder"), allowClear: true, closeOnSelect: id !== "filtro_transacoes" });
    });
}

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
    ligar("produto", buscarProduto, "Produto", textoProduto);
    ligar("fornecedor", buscarFornecedor, "Fornecedor do produto", textoFornecedor);
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });

    const recarregar = () => { guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(); };
    // Os intervalos são as colunas da grid: mudar um deles remonta a grid
    const remontar = () => { guardarFiltros(); contarMaisFiltros(); montarGrid(); };
    montarGrid();
    ligarBuscas(recarregar);

    $("#lista_intervalos").on("change", "input", remontar);
    $("#lista_intervalos").on("click", ".mi-remover", function () {
        const lista = lerIntervalos();
        lista.splice($(this).closest(".mi-intervalo").index(), 1);
        desenharIntervalos(lista);
        remontar();
    });
    $("#btnAdicionarIntervalo").on("click", () => {
        const lista = lerIntervalos();
        if (lista.length >= maximoIntervalos()) return;
        desenharIntervalos([...lista, proximoIntervalo(lista)]);
        remontar();
    });
    $("#btnIntervalosPadrao").on("click", () => { desenharIntervalos(padrao().intervalos); remontar(); });

    $("#filtro_filial").on("change", () => { preencherTransacoes($("#filtro_filial").val(), $("#filtro_transacoes").val() || []); recarregar(); });
    $("#filtro_grupo").on("change", () => { preencherSubgrupos($("#filtro_grupo").val(), $("#filtro_subgrupo").val()); recarregar(); });
    $("#filtro_transacoes, #filtro_subgrupo, #filtro_marca, #filtro_categoria, #filtro_identificacao, #filtro_unidade").on("change", recarregar);

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém os intervalos e a empresa; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), intervalos: atual.intervalos, filial: atual.filial });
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
            filial_nome: textoSelecionado("filtro_filial"), grupo_nome: textoSelecionado("filtro_grupo"), subgrupo_nome: textoSelecionado("filtro_subgrupo"),
            marca_nome: textoSelecionado("filtro_marca"), categoria_nome: textoSelecionado("filtro_categoria"),
            transacoes_nome: $("#filtro_transacoes option:selected").toArray().map((o) => o.text.trim()).join("; ").slice(0, 300),
            produto_nome: atual.produto_texto, fornecedor_nome: atual.fornecedor_texto,
        };
        const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/interval_movement/exportar/${formato}?${busca}`, formato, tabela, titulo: "Movimentação por intervalo" });
    });
});
