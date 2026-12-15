import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarNota } from "../../helpers/buscas/nota.js";

/*
 * Compras > Arquivos transportadora > Relatório cruzamento de frete (desktop u_relatorioCruzamentoFrete.pas +
 * relatorioCruzamentoFrete.fr3, permissão 486.04). Notas do período com algum frete e os três valores lado a lado
 * (nota, API e CT-e), como o desktop: filtros (empresa, emissão, transportadora, vendedor), nota avulsa ("Incluir nota",
 * entra mesmo cancelada), seleção para imprimir só algumas e os totais do filtro inteiro (API /cruzamento_frete,
 * paginada no servidor).
 */

const CHAVE_FILTROS = "cruzamento_frete_filtros";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Mês atual, todas as empresas liberadas (o desktop começa na empresa logada, que a web não tem)
const padrao = () => {
    const d = new Date();
    return {
        empresa: "", data_inicial: iso(new Date(d.getFullYear(), d.getMonth(), 1)), data_final: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
        transportadora: "", transportadora_texto: "", vendedor: "", vendedor_texto: "", incluidas: [],
    };
};

let tabela = null;
let resposta = null;
let erroFiltro = "";
let limiteLista = 2000;
const nomesEmpresa = new Map(); // código -> nome, das empresas liberadas
// Notas incluídas pelo código (entram além do filtro) e as selecionadas para a exportação (todas as páginas)
let incluidas = [];
const selecionadas = new Set();
let linhasDaPagina = [];

// api_get devolve um texto ("HTTP error: 422") quando a API recusa, em vez de lançar
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;

function lerFiltrosTela() {
    return {
        empresa: $("#filtro_empresa").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        transportadora: $("#filtro_transportadora").val() || "",
        transportadora_texto: $("#filtro_transportadora_texto").val() || "",
        vendedor: $("#filtro_vendedor").val() || "",
        vendedor_texto: $("#filtro_vendedor_texto").val() || "",
        incluidas: incluidas.slice(),
    };
}

/** Parâmetros da API (vazios saem). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        empresa: f.empresa, data_inicial: f.data_inicial, data_final: f.data_final, transportadora: f.transportadora, vendedor: f.vendedor,
        incluir: f.incluidas.join(","),
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

function problemaPeriodo(f) {
    if (!f.data_inicial || !f.data_final) return "Informe a data inicial e a data final da emissão.";
    if (f.data_inicial > f.data_final) return "A data inicial não pode ser depois da data final.";
    return "";
}

const BOTAO_LIMPAR = { transportadora: "#btnLimparTransportadora", vendedor: "#btnLimparVendedor" };
function definirCampo(id, codigo, texto) {
    $(`#filtro_${id}`).val(codigo || "");
    $(`#filtro_${id}_texto`).val(codigo ? texto : "").attr("title", codigo ? texto : "");
    $(BOTAO_LIMPAR[id]).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_empresa").val(f.empresa || "");
    if ($("#filtro_empresa").val() === null) $("#filtro_empresa").val("");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    definirCampo("transportadora", f.transportadora, f.transportadora_texto);
    definirCampo("vendedor", f.vendedor, f.vendedor_texto);
    incluidas = Array.isArray(f.incluidas) ? f.incluidas.map(String) : [];
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/* ---------------------------------------------------------------- resumo, totais e seleção */

function descrever() {
    const f = lerFiltrosTela();
    const partes = [`emissão de ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`];
    partes.push(f.empresa ? $("#filtro_empresa option:selected").text() : "todas as empresas liberadas");
    if (f.transportadora) partes.push(f.transportadora_texto);
    if (f.vendedor) partes.push(f.vendedor_texto);
    if (incluidas.length) partes.push(`+ ${plural(incluidas.length, "nota incluída", "notas incluídas")}`);
    $("#resumo_filtros").text(erroFiltro || `${plural(resposta ? resposta.total : 0, "nota", "notas")} · ${partes.join(" · ")}`)
        .toggleClass("text-danger", !!erroFiltro);

    const t = resposta && resposta.totais;
    $("#totais_frete").html(!t || !t.notas ? "" : [
        `<span>Notas: <b>${t.notas.toLocaleString("pt-BR")}</b></span>`,
        `<span>Frete da nota: <b>${moeda(t.frete_nota)}</b></span>`,
        `<span>Frete da API: <b>${moeda(t.frete_api)}</b></span>`,
        `<span>Frete do CT-e: <b>${moeda(t.frete_cte)}</b></span>`,
    ].join(""));
    atualizarSelecao();
}

function atualizarSelecao() {
    const n = selecionadas.size;
    $("#barra_selecao").toggleClass("d-none", !n);
    $("#qtd_selecionadas").text(plural(n, "nota selecionada", "notas selecionadas"));
    $("#exportar_escopo").text(n ? `Só as ${plural(n, "nota selecionada", "notas selecionadas")}` : "Todas as notas do filtro");
    const marcadas = linhasDaPagina.filter((o) => selecionadas.has(String(o.codigo))).length;
    $("#marcar_pagina").prop("checked", linhasDaPagina.length > 0 && marcadas === linhasDaPagina.length)
        .prop("indeterminate", marcadas > 0 && marcadas < linhasDaPagina.length);
}

/* ---------------------------------------------------------------- grid */

// Diferença do CT-e (o que a transportadora cobrou) para o frete da nota (o que foi cobrado do cliente)
function diferenca(o) {
    if (!o.frete_cte) return "";
    const d = Math.round((o.frete_cte - o.frete_nota) * 100) / 100;
    if (!d) return '<span class="cf-diferenca text-success">igual à nota</span>';
    return `<span class="cf-diferenca ${d > 0 ? "text-danger" : "text-success"}" title="Frete do CT-e menos o frete da nota">${d > 0 ? "+" : ""}${moeda(d)} da nota</span>`;
}

const nomeEmpresa = (codigo) => (nomesEmpresa.has(String(codigo)) ? `${codigo} - ${nomesEmpresa.get(String(codigo))}` : `Empresa ${codigo}`);

function celulaNota(o) {
    const selos = [
        incluidas.includes(String(o.codigo)) ? `<span class="badge badge-info ml-1" title="Incluída pelo botão Incluir nota">Incluída <a href="#" class="text-white ml-1 btn-tirar-nota" data-codigo="${escapar(o.codigo)}" title="Tirar do relatório" aria-label="Tirar a nota do relatório">&times;</a></span>` : "",
        o.cancelada ? '<span class="badge badge-danger ml-1">Cancelada/rejeitada</span>' : "",
    ].join("");
    return `<div class="grid-titulo"><span class="grid-numero">${escapar(o.numero_nf)}</span>${o.serie_nome ? `-${escapar(o.serie_nome)}` : ""}${selos}</div>`
        + `<div class="grid-subtitulo">${escapar(nomeEmpresa(o.filial))}</div>`;
}

const COLUNAS = [
    { rotulo: '<input type="checkbox" id="marcar_pagina" title="Marcar as notas desta página" aria-label="Marcar as notas desta página">', classe: "cf-check", html: true,
        celula: (o) => `<input type="checkbox" class="cf-marcar" data-codigo="${escapar(o.codigo)}"${selecionadas.has(String(o.codigo)) ? " checked" : ""} aria-label="Selecionar a nota ${escapar(o.numero_nf)}">` },
    { rotulo: "Emissão", classe: "text-nowrap", prioridade: 2, celula: (o) => `<span class="grid-numero">${dataBr(o.data_emissao)}</span>` },
    { rotulo: "Nota", classe: "text-nowrap", prioridade: 1, celula: celulaNota },
    { rotulo: "Pedido", classe: "text-nowrap", celula: (o) => (o.pedido ? `<span class="grid-numero">${escapar(o.pedido)}</span>` : "")
        + (o.pedido_externo ? `<div class="grid-subtitulo" title="Pedido externo (marketplace)">${escapar(o.pedido_externo)}</div>` : "") },
    { rotulo: "Vendedor", classe: "grid-quebra", celula: (o) => (o.vendedor ? `${escapar(o.vendedor)} - ${escapar(o.vendedor_apelido || o.vendedor_nome)}` : "") },
    { rotulo: "Localidade", classe: "grid-quebra", celula: (o) => `<div>${escapar([o.cidade, o.uf].filter(Boolean).join(" - "))}</div><div class="grid-subtitulo">${escapar(o.cli_for_nome)}</div>` },
    { rotulo: "Transportadora", classe: "grid-quebra", celula: (o) => escapar(o.transportadora_nome) },
    { rotulo: "Frete da nota", classe: "text-right text-nowrap", prioridade: 1, celula: (o) => `<span class="grid-numero">${moeda(o.frete_nota)}</span>` },
    { rotulo: "Frete da API", classe: "text-right text-nowrap", prioridade: 1, celula: (o) => `<span class="grid-numero">${moeda(o.frete_api)}</span>` },
    { rotulo: "Frete do CT-e", classe: "text-right text-nowrap", prioridade: 1, celula: (o) => `<span class="grid-numero">${moeda(o.frete_cte)}</span>${diferenca(o)}` },
];

/** Mensagem da recusa da API: o api_get só devolve "HTTP error: N". */
function mensagemDaApi(r) {
    const texto = String(r || "");
    if (texto.includes("403")) return "Você não tem acesso a esta empresa ou ao relatório.";
    if (texto.includes("422")) return "Confira o período e as notas incluídas.";
    return "";
}

function montarGrid() {
    $("#datatable-list-cruzamento").html(`
        <table id="datatable-cruzamento" class="table grid-padrao">
            <thead><tr>${COLUNAS.map((c) => `<th class="${c.classe.includes("text-right") ? "text-right" : ""} ${c.classe === "cf-check" ? "cf-check" : ""}">${c.html ? c.rotulo : escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-cruzamento").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório: emissão mais recente primeiro
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Buscando as notas…", emptyTable: "Nenhuma nota com frete no período." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: COLUNAS.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 3 })),
        ajax: (data, callback) => {
            const vazio = () => { linhasDaPagina = []; callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); };
            erroFiltro = problemaPeriodo(lerFiltrosTela());
            if (erroFiltro) { resposta = null; vazio(); return; }
            api_get("/cruzamento_frete/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(mensagemDaApi(r));
                    resposta = r;
                    linhasDaPagina = Array.isArray(r.data) ? r.data : [];
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhasDaPagina.map((o) => COLUNAS.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Cruzamento de frete:", erro);
                    resposta = null;
                    erroFiltro = (erro && erro.message) || "Não foi possível buscar as notas agora. Tente novamente.";
                    vazio();
                    toastr["error"](erroFiltro);
                });
        },
    });
    tabela.on("draw", descrever);
    // O "+" das colunas recolhidas fica na 1ª célula, a mesma da caixa de seleção: marcar a nota não abre o detalhe
    tabela.on("draw", () => $("#datatable-cruzamento tbody .cf-marcar").on("click", (e) => e.stopPropagation()));
}

/* ---------------------------------------------------------------- nota avulsa */

async function incluirNota(nota) {
    const r = await api_get(`/cruzamento_frete/nota/${encodeURIComponent(nota.codigo)}`, {}).catch(() => null);
    if (!respostaValida(r) || !r.data) {
        toastr["warning"](String(r || "").includes("403") ? "Você não tem permissão para emitir este relatório." : "Nota não encontrada, sem valor de frete ou de empresa não liberada para você.");
        return;
    }
    const codigo = String(r.data.codigo);
    if (incluidas.includes(codigo)) { toastr["info"]("Esta nota já está na lista."); return; }
    if (incluidas.length >= limiteLista) { toastr["warning"](`Inclua no máximo ${limiteLista.toLocaleString("pt-BR")} notas.`); return; }
    incluidas.push(codigo);
    if (r.aviso) toastr["warning"](r.aviso);
    else toastr["success"](`Nota ${r.data.numero_nf} incluída no relatório.`);
    recarregar();
}

function recarregar() {
    guardarFiltros();
    if (tabela) tabela.ajax.reload();
}

/* ---------------------------------------------------------------- opções e eventos */

async function carregarOpcoes() {
    const r = await api_get("/cruzamento_frete/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) { toastr["error"]("Não foi possível carregar as empresas da tela."); return; }
    limiteLista = Number(r.limite_lista) || limiteLista;
    (r.empresas || []).forEach((e) => nomesEmpresa.set(String(e.codigo), e.nome));
    $("#filtro_empresa").append((r.empresas || []).map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.codigo)} - ${escapar(e.nome)}</option>`).join(""));
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });
    montarGrid();

    // A seleção vale para o filtro atual: trocar o filtro limpa a seleção
    const aoMudarFiltro = () => { selecionadas.clear(); recarregar(); };
    $("#filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", aoMudarFiltro);

    $("#btnBuscarTransportadora, #filtro_transportadora_texto").on("click", () => buscarFornecedor({
        titulo: "Transportadora",
        params: {},
        aoSelecionar: (f) => { definirCampo("transportadora", f.codigo, textoFornecedor(f)); aoMudarFiltro(); },
        aoLimpar: () => { definirCampo("transportadora", "", ""); aoMudarFiltro(); },
        temValor: () => !!$("#filtro_transportadora").val(),
    }));
    $("#btnLimparTransportadora").on("click", () => { definirCampo("transportadora", "", ""); aoMudarFiltro(); });
    $("#btnBuscarVendedor, #filtro_vendedor_texto").on("click", () => buscarColaborador({
        titulo: "Vendedor da nota",
        params: {},
        aoSelecionar: (c) => { definirCampo("vendedor", c.codigo, textoColaborador(c)); aoMudarFiltro(); },
        aoLimpar: () => { definirCampo("vendedor", "", ""); aoMudarFiltro(); },
        temValor: () => !!$("#filtro_vendedor").val(),
    }));
    $("#btnLimparVendedor").on("click", () => { definirCampo("vendedor", "", ""); aoMudarFiltro(); });

    // Nota avulsa: qualquer nota com frete, mesmo fora do filtro ou cancelada (como o desktop)
    $("#btnIncluirNota").on("click", () => buscarNota({ titulo: "Incluir nota no relatório", params: {}, aoSelecionar: incluirNota }));
    $("#datatable-list-cruzamento").on("click", ".btn-tirar-nota", function (e) {
        e.preventDefault();
        e.stopPropagation();
        const codigo = String($(this).data("codigo"));
        incluidas = incluidas.filter((c) => c !== codigo);
        selecionadas.delete(codigo);
        recarregar();
    });

    // Seleção (todas as páginas) para exportar só algumas notas
    $("#datatable-list-cruzamento").on("change", ".cf-marcar", function () {
        const codigo = String($(this).data("codigo"));
        if (this.checked) selecionadas.add(codigo); else selecionadas.delete(codigo);
        atualizarSelecao();
    });
    $("#datatable-list-cruzamento").on("change", "#marcar_pagina", function () {
        const marcar = this.checked;
        linhasDaPagina.forEach((o) => (marcar ? selecionadas.add(String(o.codigo)) : selecionadas.delete(String(o.codigo))));
        $("#datatable-cruzamento .cf-marcar").prop("checked", marcar);
        atualizarSelecao();
    });
    $("#btnLimparSelecao").on("click", () => {
        selecionadas.clear();
        $("#datatable-cruzamento .cf-marcar").prop("checked", false);
        atualizarSelecao();
    });

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(padrao());
        aoMudarFiltro();
    });

    // Exporta as selecionadas ou, sem seleção, todas as notas do filtro (+ as incluídas)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const atual = lerFiltrosTela();
        let params;
        if (selecionadas.size) {
            params = { notas: [...selecionadas].join(",") };
        } else {
            const problema = problemaPeriodo(atual);
            if (problema) { toastr["warning"](problema); return; }
            params = {
                ...parametros(atual),
                empresa_nome: atual.empresa ? $("#filtro_empresa option:selected").text() : "",
                transportadora_nome: atual.transportadora ? atual.transportadora_texto : "",
                vendedor_nome: atual.vendedor ? atual.vendedor_texto : "",
            };
        }
        const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
        const url = `${base()}/purchase/freight_crossing/exportar/${formato}?${busca}`;
        if (selecionadas.size) abrirExportacao({ url, formato, total: selecionadas.size, titulo: "Cruzamento de frete" });
        else abrirExportacao({ url, formato, tabela, titulo: "Cruzamento de frete" });
    });
});
