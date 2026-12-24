import { api_get } from "../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base, qtd, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/*
 * Compras e Estoque > Montagem > Comissão sobre montagem (desktop u_relatorioComissaoMontagem.pas +
 * relatorioComissaoMontagem.fr3, permissão 063.05).
 * Filtros do desktop (período por finalização ou abertura, situação do lote, setor, produto, responsável, lote e
 * agrupamento) e a grid na ordem do agrupamento, com uma linha de cabeçalho por grupo que traz o subtotal do grupo
 * inteiro (API /comissao_montagem, paginada no servidor). "Insumos" mostra os componentes de cada produto do lote e
 * "Valores: Ocultar" tira a comissão da tela e dos arquivos (vira um controle da montagem).
 */

const CHAVE_FILTROS = "comissao_montagem_filtros";
const hoje = () => new Date();
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Mês atual, por data de finalização (padrão do desktop), todos os lotes, agrupado por lote
const padrao = () => {
    const d = hoje();
    return {
        periodo: "finalizacao", data_inicial: iso(new Date(d.getFullYear(), d.getMonth(), 1)), data_final: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
        situacao: "todos", agrupar: "lote", insumos: "", valores: "1", setor: "", produto: "", produto_texto: "", responsavel: "", responsavel_texto: "", lote: "",
    };
};
const MAIS_FILTROS = ["setor", "produto", "responsavel", "lote"];

let opcoes = null;
let tabela = null;
let resposta = null;
let erroFiltro = "";

// api_get devolve um texto ("HTTP error: 422") quando a API recusa, em vez de lançar
const respostaValida = (r) => r !== null && typeof r === "object";
const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
const q = (v) => qtd(v, 4);
const unitario = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

function lerFiltrosTela() {
    return {
        periodo: $("#filtro_periodo").val() || "finalizacao",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        situacao: $("#filtro_situacao").val() || "todos",
        agrupar: $("#filtro_agrupar").val() || "lote",
        insumos: $("#filtro_insumos").val() || "",
        valores: $("#filtro_valores").val() || "1",
        setor: $("#filtro_setor").val() || "",
        produto: $("#filtro_produto").val() || "",
        produto_texto: $("#filtro_produto_texto").val() || "",
        responsavel: $("#filtro_responsavel").val() || "",
        responsavel_texto: $("#filtro_responsavel_texto").val() || "",
        lote: /^\d+$/.test($("#filtro_lote").val() || "") ? $("#filtro_lote").val() : "",
    };
}

/** Parâmetros da API (vazios saem). */
function parametros(f = lerFiltrosTela()) {
    const p = {
        periodo: f.periodo, data_inicial: f.data_inicial, data_final: f.data_final, situacao: f.situacao, agrupar: f.agrupar,
        setor: f.setor, produto: f.produto, responsavel: f.responsavel, lote: f.lote, insumos: f.insumos,
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

/** Período válido na tela (a API também confere): devolve a mensagem do problema ou "". */
function problemaPeriodo(f) {
    if (!f.data_inicial || !f.data_final) return "Informe a data inicial e a data final do período.";
    if (f.data_inicial > f.data_final) return "A data inicial não pode ser depois da data final.";
    return "";
}

const BOTAO_LIMPAR = { produto: "#btnLimparProduto", responsavel: "#btnLimparResponsavel" };
function definirCampo(id, codigo, texto) {
    $(`#filtro_${id}`).val(codigo || "");
    $(`#filtro_${id}_texto`).val(codigo ? texto : "").attr("title", codigo ? texto : "");
    $(BOTAO_LIMPAR[id]).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_periodo").val(f.periodo || "finalizacao");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    $("#filtro_situacao").val(f.situacao || "todos");
    $("#filtro_agrupar").val(f.agrupar || "lote");
    $("#filtro_insumos").val(f.insumos || "");
    $("#filtro_valores").val(f.valores || "1");
    $("#filtro_setor").val(f.setor || "").trigger("change.select2");
    definirCampo("produto", f.produto, f.produto_texto);
    definirCampo("responsavel", f.responsavel, f.responsavel_texto);
    $("#filtro_lote").val(f.lote || "");
    contarMaisFiltros();
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = MAIS_FILTROS.filter((k) => f[k]).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const mostraValores = () => $("#filtro_valores").val() !== "N";
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

const textoSetor = () => ($("#filtro_setor").val() ? $("#filtro_setor option:selected").text() : "");

/** Resumo dos filtros, totais do filtro todo, dados do lote filtrado e legenda da regra do lote grande. */
function descrever() {
    const f = lerFiltrosTela();
    const partes = [`${f.periodo === "abertura" ? "abertura" : "finalização"} de ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`];
    if (f.situacao !== "todos") partes.push(`lotes ${f.situacao === "A" ? "abertos" : "finalizados"}`);
    partes.push(`por ${$("#filtro_agrupar option:selected").text().toLowerCase()}`);
    if (f.setor) partes.push(textoSetor());
    if (f.produto) partes.push(f.produto_texto);
    if (f.responsavel) partes.push(f.responsavel_texto);
    if (f.lote) partes.push(`lote ${f.lote}`);
    $("#resumo_filtros").text(erroFiltro ? erroFiltro : `${plural(resposta ? resposta.total : 0, "linha", "linhas")} · ${partes.join(" · ")}`)
        .toggleClass("text-danger", !!erroFiltro);

    const lote = resposta && resposta.contexto && resposta.contexto.lote;
    $("#info_lote").text(!f.lote ? "" : (lote
        ? `Abertura ${dataBr(lote.data_abertura)}${lote.data_fechamento ? ` · finalização ${dataBr(lote.data_fechamento)}` : " · aberto"}`
        : (resposta ? "Lote não encontrado" : "")));

    const t = resposta && resposta.totais;
    $("#totais_comissao").html(!t || !t.registros ? "" : [
        `<span>Lotes: <b>${t.lotes.toLocaleString("pt-BR")}</b></span>`,
        `<span>Linhas: <b>${t.registros.toLocaleString("pt-BR")}</b></span>`,
        `<span title="Soma dos subtotais de quantidade de cada grupo">Quantidade: <b>${q(t.produzido)}</b></span>`,
        mostraValores() ? `<span>Comissão: <b>${moeda(t.comissao)}</b></span>` : "",
        t.sem_valor && mostraValores() ? `<span class="text-warning" title="Produto sem valor no cadastro de comissão sobre montagem para a empresa e o setor do lote: comissão 0"><i class="fas fa-exclamation-triangle mr-1"></i>${plural(t.sem_valor, "linha sem valor cadastrado", "linhas sem valor cadastrado")}</span>` : "",
    ].filter(Boolean).join(""));

    const r = (resposta && resposta.contexto && resposta.contexto.regra_lote_grande) || (opcoes && opcoes.regra_lote_grande);
    $("#legenda_regra").html(r ? `<span class="cm-marca">(*)</span> Lote grande: produto do grupo ${r.grupo}, subgrupo ${r.subgrupo} com ${r.minimo} ou mais produzidos divide a quantidade entre os responsáveis do lote${mostraValores() ? `; com mais de um responsável, ${moeda(r.valorDividido)} por unidade` : ""} (regra do relatório do desktop).` : "");
}

/* ---------------------------------------------------------------- grid */

const COLUNAS = [
    { rotulo: "Lote", classe: "text-nowrap", prioridade: 3, celula: (o) => `<span class="grid-numero">${escapar(o.lote)}</span><div class="grid-subtitulo">${o.situacao === "F" ? "Finalizado" : "Aberto"}</div>` },
    { rotulo: "Setor", classe: "grid-quebra", prioridade: 20, celula: (o) => (o.setor ? escapar(o.setor_nome || o.setor) : '<span class="text-muted">Sem setor</span>') },
    { rotulo: "Produto", classe: "grid-quebra", prioridade: 1, celula: (o) => `<div class="grid-titulo">${escapar(`${o.produto} - ${o.descricao}`)}</div>${listaInsumos(o)}` },
    { rotulo: "Responsável", classe: "grid-quebra", prioridade: 2, celula: celulaResponsavel },
    { rotulo: "Qtde. produzido", classe: "text-right text-nowrap", celula: celulaQuantidade },
    { rotulo: "Unit. comissão", valor: true, classe: "text-right text-nowrap", celula: celulaUnitario },
    { rotulo: "Total comissão", valor: true, classe: "text-right text-nowrap", prioridade: 1, celula: (o) => `<span class="grid-numero font-weight-bold">${moeda(o.comissao)}</span>` },
];

/** Insumos (componentes) do produto no lote: quantidade e, se diferente, o que já foi montado. */
function listaInsumos(o) {
    if (!Array.isArray(o.insumos)) return "";
    if (!o.insumos.length) return '<div class="grid-subtitulo">Sem insumos no lote</div>';
    return `<ul class="cm-insumos">${o.insumos.map((i) => `<li>${escapar(`${i.subproduto} - ${i.descricao}`)}: ${q(i.quantidade)} ${escapar(i.unidade)}${i.montada !== i.quantidade ? ` (montado ${q(i.montada)})` : ""}</li>`).join("")}</ul>`;
}

function celulaResponsavel(o) {
    const outros = o.num_div > 1 && o.responsaveis ? `<div class="grid-subtitulo" title="Responsáveis do lote">Lote: ${escapar(o.responsaveis)}</div>` : "";
    return `<div>${escapar(o.responsavel_nome)}</div>${outros}`;
}

function celulaQuantidade(o) {
    const unidade = o.unidade ? ` <small class="text-muted">${escapar(o.unidade)}</small>` : "";
    if (!o.lote_grande) return `<span class="grid-numero">${q(o.qtde_creditada)}</span>${unidade}`;
    const dica = o.num_div > 1 ? `${q(o.produzido)} produzidos ÷ ${o.num_div} responsáveis` : `${q(o.produzido)} produzidos (um responsável)`;
    return `<span class="grid-numero font-weight-bold" title="${escapar(dica)}">${q(o.qtde_creditada)}</span>${unidade}<span class="cm-marca" title="Lote grande">(*)</span>`;
}

function celulaUnitario(o) {
    if (o.sem_valor) return '<span class="text-warning" title="Sem valor no cadastro de comissão sobre montagem do produto para a empresa e o setor do lote"><i class="fas fa-exclamation-triangle mr-1"></i>0,00</span>';
    return `<span class="grid-numero">${unitario(o.valor_unitario)}</span>`;
}

const textoSubtotal = (g) => `${plural(g.registros, "linha", "linhas")} · quantidade ${q(g.produzido)}${mostraValores() ? ` · comissão ${moeda(g.comissao)}` : ""}`;

function montarGrid(aoCarregar) {
    $("#datatable-list-comissao").html(`
        <table id="datatable-comissao" class="table grid-padrao">
            <thead><tr>${COLUNAS.map((c) => `<th${c.classe.includes("text-right") ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let grupoDaLinha = [];
    tabela = $("#datatable-comissao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false, // ordem fixa do relatório: a do agrupamento
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Calculando as comissões…", emptyTable: "Nenhum lote de montagem com responsável no período." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: COLUNAS.map((c, i) => ({ targets: i, className: c.classe, responsivePriority: c.prioridade || i + 4, visible: !c.valor || mostraValores() })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            erroFiltro = problemaPeriodo(lerFiltrosTela());
            if (erroFiltro) { resposta = null; grupoDaLinha = []; vazio(); return; }
            api_get("/comissao_montagem/", { ...parametros(), offset: data.start, limit: data.length })
                .then((r) => {
                    if (!respostaValida(r)) throw new Error(mensagemDaApi(r));
                    resposta = r;
                    const linhas = Array.isArray(r.data) ? r.data : [];
                    grupoDaLinha = linhas.map((o) => o.grupo_chave);
                    const total = Number(r.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: linhas.map((o) => COLUNAS.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Comissão sobre montagem:", erro);
                    resposta = null;
                    grupoDaLinha = [];
                    erroFiltro = (erro && erro.message) || "Não foi possível calcular as comissões agora. Tente novamente.";
                    vazio();
                    toastr["error"](erroFiltro);
                });
        },
        // Cabeçalho do grupo (como o GroupHeader do fr3) antes da primeira linha de cada grupo na página, com o subtotal do grupo inteiro
        drawCallback: function () {
            const $corpo = $(this).find("tbody");
            $corpo.find("tr.cm-grupo").remove();
            if (!resposta || !resposta.grupos) return;
            const grupos = new Map(resposta.grupos.map((g) => [g.chave, g]));
            const colspan = $(this).find("thead th:visible").length || COLUNAS.length;
            let anterior = null;
            $corpo.children("tr").not(".child").each(function () {
                const indice = tabela.row(this).index();
                const chave = indice === undefined ? null : grupoDaLinha[indice];
                if (!chave || chave === anterior) return;
                anterior = chave;
                const g = grupos.get(chave);
                if (!g) return;
                $(this).before(`<tr class="cm-grupo dtrg-group"><td colspan="${colspan}">${escapar(g.titulo)}<span class="cm-grupo-totais">${escapar(textoSubtotal(g))}</span></td></tr>`);
            });
        },
    });
    tabela.on("draw", aoCarregar);
}

/** Mensagem da recusa da API: o api_get só devolve "HTTP error: N". O período já foi conferido na tela, então o 422 é o limite de linhas. */
function mensagemDaApi(r) {
    const texto = String(r || "");
    if (texto.includes("422")) return "O filtro passa de 20.000 linhas. Escolha um período menor ou filtre por setor, produto, responsável ou lote.";
    if (texto.includes("403")) return "Você não tem acesso ao setor escolhido ou ao relatório.";
    return "";
}

/* ---------------------------------------------------------------- opções */

async function carregarOpcoes() {
    const r = await api_get("/comissao_montagem/opcoes", {}).catch(() => null);
    if (!respostaValida(r)) toastr["error"]("Não foi possível carregar os setores da tela.");
    opcoes = respostaValida(r) ? r : { setores: [], regra_lote_grande: null };
    const variasEmpresas = new Set(opcoes.setores.map((s) => s.filial)).size > 1;
    $("#filtro_setor").append(opcoes.setores.map((s) => `<option value="${s.codigo}">${s.codigo} - ${escapar(s.nome)}${variasEmpresas && s.empresa ? ` (${escapar(s.empresa)})` : ""}${s.ativo ? "" : " (inativo)"}</option>`).join(""))
        .select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: $("#filtro_setor").data("placeholder"), allowClear: true });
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

    $("#filtro_valores").on("change", () => {
        tabela.columns(COLUNAS.map((c, i) => (c.valor ? i : -1)).filter((i) => i >= 0)).visible(mostraValores());
        recarregar();
    });
    $("#filtro_periodo, #filtro_situacao, #filtro_agrupar, #filtro_insumos, #filtro_setor, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    let temporizador = null;
    $("#filtro_lote").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });

    $("#btnBuscarProduto, #filtro_produto_texto").on("click", () => buscarProduto({
        titulo: "Produto produzido",
        params: {},
        aoSelecionar: (p) => { definirCampo("produto", p.codigo, textoProduto(p)); recarregar(); },
        aoLimpar: () => { definirCampo("produto", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_produto").val(),
    }));
    $("#btnLimparProduto").on("click", () => { definirCampo("produto", "", ""); recarregar(); });
    $("#btnBuscarResponsavel, #filtro_responsavel_texto").on("click", () => buscarColaborador({
        titulo: "Responsável",
        params: {},
        aoSelecionar: (c) => { definirCampo("responsavel", c.codigo, textoColaborador(c)); recarregar(); },
        aoLimpar: () => { definirCampo("responsavel", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_responsavel").val(),
    }));
    $("#btnLimparResponsavel").on("click", () => { definirCampo("responsavel", "", ""); recarregar(); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    // Com algum filtro do painel em uso (voltando à tela), o painel já abre
    const f = lerFiltrosTela();
    if (MAIS_FILTROS.some((k) => f[k])) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(padrao());
        $("#filtro_valores").trigger("change");
    });

    // Exporta todas as linhas dos filtros (ordem do agrupamento)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const atual = lerFiltrosTela();
        const problema = problemaPeriodo(atual);
        if (problema) { toastr["warning"](problema); return; }
        const extras = {
            valores: mostraValores() ? "" : "N",
            setor_nome: atual.setor ? textoSetor() : "",
            produto_nome: atual.produto ? atual.produto_texto : "",
            responsavel_nome: atual.responsavel ? atual.responsavel_texto : "",
        };
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...parametros(atual), ...extras }).filter(([, v]) => v !== "")));
        abrirExportacao({ url: `${base()}/purchase/assembly_commission/exportar/${formato}?${params}`, formato, tabela, titulo: "Comissão sobre montagem" });
    });
});
