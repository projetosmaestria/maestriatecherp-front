import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Comparativo de estoque entre setores (desktop uRelEstoqueComparativoSetores.pas, permissão 051.02).
 * Setor de origem (quem repõe) e situação do estoque dele, setor de destino (quem vendeu) e o período das saídas do
 * destino; a grid traz, por produto, as saídas do destino, estoque atual, pedidos de venda e estoque real dos dois
 * setores e o saldo a transferir (API /comparativo_setores, paginada no servidor, em ordem de descrição).
 */

const CHAVE_FILTROS = "comparativo_setores_filtros";
const DIAS_PADRAO = 30;

const dataISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dataISO(d); };
// Como o desktop: todas as situações, sem saldo zero e sem os já transferidos; período: últimos 30 dias
const padrao = () => ({
    origem: "", destino: "", situacao: "todas", data_inicial: diasAtras(DIAS_PADRAO), data_final: dataISO(new Date()),
    texto: "", unidade: "base", exibir_zero: false, incluir_transferidos: false,
});

let opcoes = null;
let tabela = null;
let resposta = null;

const casasQtd = () => (opcoes && opcoes.casas && opcoes.casas.quantidade) || 3;
const q = (v) => qtd(v, casasQtd());
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const textoSelecionado = (id) => $(`${id} option:selected`).text();
const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

function lerFiltrosTela() {
    return {
        origem: $("#filtro_origem").val() || "",
        destino: $("#filtro_destino").val() || "",
        situacao: $("#filtro_situacao").val() || "todas",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        texto: $("#filtro_texto").val().trim(),
        unidade: $("#filtro_unidade").val() || "base",
        exibir_zero: $("#filtro_exibir_zero").is(":checked"),
        incluir_transferidos: $("#filtro_incluir_transferidos").is(":checked"),
    };
}

/** Parâmetros da API (vazios e opções desligadas saem). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        origem: f.origem, destino: f.destino, situacao: f.situacao, data_inicial: f.data_inicial, data_final: f.data_final,
        texto: f.texto, unidade: f.unidade, exibir_zero: f.exibir_zero ? "S" : "", incluir_transferidos: f.incluir_transferidos ? "S" : "",
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

/** O que falta para montar o relatório (mesmas regras da API), ou "" quando os filtros estão completos. */
function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!f.origem || !f.destino) return "Escolha o setor de origem (quem repõe) e o setor de destino (quem vendeu) para montar o comparativo.";
    if (f.origem === f.destino) return "O setor de origem não pode ser igual ao setor de destino.";
    if (!f.data_inicial || !f.data_final) return "Informe o período de movimentação do destino.";
    if (f.data_inicial > f.data_final) return "A data inicial do período é maior que a data final.";
    const dias = (new Date(f.data_final) - new Date(f.data_inicial)) / 86400000;
    const maximo = (opcoes && opcoes.limites && opcoes.limites.dias_periodo) || 731;
    if (dias > maximo) return "O período de movimentação pode ter no máximo 2 anos.";
    return "";
}

function aplicarFiltros(f) {
    const existe = (codigo) => !!codigo && opcoes.setores.some((s) => String(s.codigo) === String(codigo));
    $("#filtro_origem").val(existe(f.origem) ? String(f.origem) : null).trigger("change.select2");
    $("#filtro_destino").val(existe(f.destino) ? String(f.destino) : null).trigger("change.select2");
    $("#filtro_situacao").val(f.situacao || "todas");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_unidade").val(f.unidade || "base");
    $("#filtro_exibir_zero").prop("checked", !!f.exibir_zero);
    $("#filtro_incluir_transferidos").prop("checked", !!f.incluir_transferidos);
    contarMaisFiltros();
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = [f.texto, f.unidade !== "base", f.exibir_zero, f.incluir_transferidos].filter(Boolean).length;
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
    $("#aviso_comparativo").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros").text("");
        $("#totais_comparativo").html("");
        return;
    }
    const partes = [`${dataBR(f.data_inicial)} a ${dataBR(f.data_final)}`];
    if (f.situacao !== "todas") partes.push(`estoque da origem ${textoSelecionado("#filtro_situacao").toLowerCase()}`);
    if (f.unidade !== "base") partes.push("padrão de saída");
    if (f.exibir_zero) partes.push("com saldo zero");
    if (f.incluir_transferidos) partes.push("com já transferidos");
    if (f.texto) partes.push(`"${f.texto}"`);
    $("#resumo_filtros").text(`${plural(resposta ? resposta.total : 0, "produto", "produtos")} · ${partes.join(" · ")}`);

    const t = resposta && resposta.totais;
    if (!t) { $("#totais_comparativo").html(""); return; }
    $("#totais_comparativo").html([
        `<span title="Produtos com saída (faturamento ou transferência) no destino no período">Com saída no destino: <b>${t.com_saida.toLocaleString("pt-BR")}</b></span>`,
        `<span>Na lista: <b>${t.produtos.toLocaleString("pt-BR")}</b></span>`,
        `<span>Com saldo a transferir: <b>${t.com_saldo.toLocaleString("pt-BR")}</b></span>`,
        t.ja_transferidos ? `<span>Já transferidos no período: <b>${t.ja_transferidos.toLocaleString("pt-BR")}</b></span>` : "",
        t.sem_cadastro_origem ? `<span class="text-warning">Sem cadastro na origem: <b>${t.sem_cadastro_origem.toLocaleString("pt-BR")}</b></span>` : "",
    ].filter(Boolean).join(""));
}

/* ---------------------------------------------------------------- grid */

function colunas() {
    const bloco = (nome) => `<span class="cs-bloco">${nome}</span>`;
    const numero = (classe) => `text-right text-nowrap ${classe}`;
    const valor = (v, destaque = false) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}${destaque ? " font-weight-bold" : ""}">${q(v)}</span>`;
    const c = [
        { rotulo: "Código", classe: "text-nowrap", celula: (o) => `<span class="grid-numero">${escapar(o.produto)}</span>` },
        { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: celulaProduto },
        { rotulo: "Unid.", classe: "text-nowrap", celula: (o) => escapar(o.unidade) },
        { rotulo: `${bloco("Destino")}Saídas`, classe: numero("cs-col-destino"), prioridade: 3, celula: (o) => valor(o.saidas, true), titulo: "Faturamento e transferências de saída do destino no período" },
        { rotulo: `${bloco("Destino")}Atual`, classe: numero("cs-col-destino"), celula: (o) => valor(o.destino.atual) },
        { rotulo: `${bloco("Destino")}Pedidos`, classe: numero("cs-col-destino"), celula: (o) => valor(o.destino.pedidos), titulo: "Pedidos de venda a entregar" },
        { rotulo: `${bloco("Destino")}Real`, classe: numero("cs-col-destino"), celula: (o) => valor(o.destino.real), titulo: "Estoque real pela fórmula de Parâmetros" },
        { rotulo: `${bloco("Origem")}Atual`, classe: numero("cs-col-origem"), celula: (o) => valor(o.origem.atual) },
        { rotulo: `${bloco("Origem")}Pedidos`, classe: numero("cs-col-origem"), celula: (o) => valor(o.origem.pedidos), titulo: "Pedidos de venda a entregar" },
        { rotulo: `${bloco("Origem")}Real`, classe: numero("cs-col-origem"), prioridade: 4, celula: (o) => valor(o.origem.real), titulo: "Estoque real pela fórmula de Parâmetros" },
    ];
    if (lerFiltrosTela().incluir_transferidos) {
        c.push({ rotulo: "Já transferido", classe: "text-right text-nowrap", celula: (o) => valor(o.transferido), titulo: "Transferido da origem para o destino no período (transferências efetuadas)" });
    }
    c.push({ rotulo: "A transferir", classe: numero("cs-col-transferir"), prioridade: 2, celula: (o) => valor(o.a_transferir, true), titulo: "O menor entre as saídas do destino e o estoque real da origem" });
    return c;
}

function celulaProduto(o) {
    const avisos = [];
    if (!o.ativo) avisos.push('<span class="badge badge-secondary">Inativo</span>');
    if (!o.origem.cadastrado) avisos.push('<span class="badge badge-warning" title="O produto não tem linha no setor de origem">Sem cadastro na origem</span>');
    const id = o.identificacao_1 ? `<div class="grid-subtitulo">${escapar(o.identificacao_1)}</div>` : "";
    return `<div class="grid-titulo">${escapar(o.descricao)} ${avisos.join(" ")}</div>${id}`;
}

function montarGrid(aoCarregar) {
    if (tabela) { tabela.destroy(); tabela = null; }
    const cols = colunas();
    $("#datatable-list-comparativo").html(`
        <table id="datatable-comparativo" class="table grid-padrao">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${c.rotulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-comparativo").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem do relatório: descrição do produto
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Apurando o estoque dos setores…", emptyTable: "Nenhum produto com os filtros escolhidos." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 5 })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            if (problemaDosFiltros()) { resposta = null; vazio(); return; }
            api_get("/comparativo_setores/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(String(r || "").includes("403")
                        ? "Você não tem permissão para o setor de origem ou o de destino escolhido." : "");
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Comparativo entre setores:", erro);
                    resposta = null;
                    vazio();
                    toastr["error"]((erro && erro.message) || "Não foi possível montar o comparativo agora. Tente novamente.");
                });
        },
        // Na opção (e não em .on("draw")): sem setores o primeiro desenho acontece ainda dentro da criação da grid
        drawCallback: aoCarregar,
    });
}

/* ---------------------------------------------------------------- opções */

async function carregarOpcoes() {
    const r = await api_get("/comparativo_setores/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"]("Não foi possível carregar os setores da tela.");
    opcoes = respostaValida(r) ? r : { setores: [], casas: { quantidade: 3 }, limites: { dias_periodo: 731 } };
    const variasEmpresas = new Set(opcoes.setores.map((s) => s.filial)).size > 1;
    const itens = '<option value=""></option>' + opcoes.setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}${variasEmpresas && s.empresa ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join("");
    $("#filtro_origem, #filtro_destino").html(itens).each(function () {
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
    montarGrid(descrever);

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#filtro_origem, #filtro_destino, #filtro_situacao, #filtro_data_inicial, #filtro_data_final, #filtro_unidade, #filtro_exibir_zero").on("change", recarregar);
    // "Já transferido" vira coluna: a grid é remontada
    $("#filtro_incluir_transferidos").on("change", () => { guardarFiltros(); contarMaisFiltros(); montarGrid(descrever); });

    $("#btnInverter").on("click", () => {
        const f = lerFiltrosTela();
        $("#filtro_origem").val(f.destino || null).trigger("change.select2");
        $("#filtro_destino").val(f.origem || null).trigger("change.select2");
        recarregar();
    });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém os setores escolhidos; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), origem: atual.origem, destino: atual.destino });
        guardarFiltros();
        montarGrid(descrever);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const problema = problemaDosFiltros();
        if (problema) { toastr["warning"](problema); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams(parametros());
        abrirExportacao({ url: `${base()}/purchase/sector_comparison/exportar/${formato}?${params}`, formato, tabela, titulo: "Comparativo entre setores" });
    });

    // Sem setor escolhido, já abre a lista da origem (no celular não: cobriria a tela)
    if (!lerFiltrosTela().origem && window.matchMedia("(min-width: 768px)").matches) $("#filtro_origem").select2("open");
});
