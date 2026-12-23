import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { API, abrirCalcular, abrirDevolucoes, abrirFechar, abrirHistorico, temHistorico, reabrir, conferirItem, conferirVarios, aceitar, contar, mesBr } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda, tabela as tabelaHtml, base } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > SPED > Estoque de abertura da CBS (F150): escolhe o CNPJ, calcula a sugestão a partir do inventário de
 * 31/12/2026, confere os itens (um, os selecionados ou todos os filtrados), soma as devoluções e fecha.
 */

const TELA = "contabil_sped_estoque_abertura";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const CAMPOS = { situacao: "#filtro_situacao", com_direito: "#filtro_direito", descricao_estoque: "#filtro_descricao", empresa: "#filtro_empresa" };
let filtroAvancado = null;
let opcoes = null; // GET /opcoes do CNPJ escolhido
let pessoas = [];

const pessoaAtual = () => $("#pessoa").val() || "";
const fechado = () => !!(opcoes && opcoes.estoque && opcoes.estoque.situacao !== "ABERTO");

function lerFiltrosRapidos() {
    const f = { filial: pessoaAtual() };
    if ($("#filtro_texto").val().trim()) f.texto = $("#filtro_texto").val().trim();
    Object.entries(CAMPOS).forEach(([campo, sel]) => { if ($(sel).val()) f[campo] = $(sel).val(); });
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerGuardado = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };

function aplicarFiltros(salvos) {
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(CAMPOS).forEach(([campo, sel]) => { const v = String(salvos[campo] || ""); $(sel).val($(sel).find("option").toArray().some((o) => o.value === v) ? v : ""); });
}

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    ["situacao", "descricao_estoque", "empresa"].forEach((c) => { if (f[c]) partes.push($(`${CAMPOS[c]} option:selected`).text().toLowerCase()); });
    if (f.com_direito) partes.push(f.com_direito === "S" ? "com direito" : "sem direito");
    if (f.avancado) partes.push("filtro avançado");
    const valores = total ? [`estoque ${moeda(totais.estoque)}`, `base ${moeda(totais.base)}`] : [];
    $("#resumo_filtros").text([contar(total, "item", "itens"), ...valores, ...partes].join(" · "));
}

/* ------------------------------------------------------------------ cartão do CNPJ */

const alerta = (cor, html, margem = "mb-2") => `<div class="border-left border-${cor} pl-2 py-1 ${margem}" style="border-left-width:4px!important">${html}</div>`;
const COLUNAS_RESUMO = [["Descrição do estoque"], ["Itens", true], ["Valor do estoque", true], ["Sem direito", true], ["Base", true], ["Crédito por mês", true], ["Crédito em 12 meses", true]];

const cartaoDoGrupo = (g) => `
    <div class="border rounded p-2 mb-2">
        <div class="font-weight-bold">${escapar(g.codigo)} - ${escapar(g.nome)}</div>
        ${[["Itens", g.itens.toLocaleString("pt-BR")], ["Valor do estoque", moeda(g.valor_estoque)], ["Sem direito", moeda(g.valor_sem_direito)], ["Base", moeda(g.valor_base)], ["Crédito por mês", moeda(g.credito_mensal)], ["Crédito em 12 meses", moeda(g.credito)]]
        .map(([rotulo, v]) => `<div class="d-flex justify-content-between"><span class="text-muted">${rotulo}</span><span class="grid-numero">${v}</span></div>`).join("")}
    </div>`;

function desenharCartao() {
    const $r = $("#resumo_estoque");
    const $a = $("#acoes_estoque").empty();
    $("#btnCalcular").prop("disabled", !opcoes || opcoes.simples || fechado()).attr("title", fechado() ? "Reabra para calcular de novo" : "");
    if (!opcoes) return;
    const { estoque } = opcoes;
    $("#btnCalcular").html(`<i class="fas fa-calculator mr-1"></i> ${estoque ? "Calcular de novo" : "Calcular"}`);
    if (opcoes.simples) return void $r.html(alerta("info", "Esta empresa está no Simples Nacional. O crédito é só das empresas do regime regular da CBS.", "mb-0"));
    const semInventario = (opcoes.sem_inventario || []).length ? alerta("warning", `Falta o inventário encerrado de 31/12/2026: ${escapar(opcoes.sem_inventario.join(", "))}. Sem ele não há crédito.`) : "";
    if (!estoque) return void $r.html(semInventario || '<span class="text-muted">Ainda não calculado. Use Calcular para o sistema sugerir o crédito de cada produto.</span>');

    const s = estoque.resumo;
    const selo = estoque.transmitido_em ? '<span class="badge badge-success">Transmitido</span>' : fechado() ? '<span class="badge badge-success">Fechado</span>' : '<span class="badge badge-info">Aberto</span>';
    const regime = (opcoes.regimes.find((x) => x.valor === estoque.regime) || {}).texto || estoque.regime;
    const inventarios = estoque.inventarios.map((i) => `${escapar(i.empresa)}: inventário ${escapar(i.inventario)}, ${moeda(i.valor)}`).join(" · ");
    const linhas = s.grupos.map((g) => `<tr><td>${escapar(g.codigo)} - ${escapar(g.nome)}</td>${[g.itens.toLocaleString("pt-BR"), ...[g.valor_estoque, g.valor_sem_direito, g.valor_base, g.credito_mensal, g.credito].map(moeda)].map((v) => `<td class="text-right grid-numero text-nowrap">${v}</td>`).join("")}</tr>`);
    if (s.fora_do_arquivo.itens) linhas.push(`<tr class="text-muted"><td>Fora do arquivo</td><td class="text-right grid-numero">${s.fora_do_arquivo.itens.toLocaleString("pt-BR")}</td><td class="text-right grid-numero text-nowrap">${moeda(s.fora_do_arquivo.valor)}</td><td colspan="4"></td></tr>`);
    $r.html(`
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.35rem 1.25rem">
            <span>${selo} <span class="ml-1">Regime ${escapar(regime.toLowerCase())}</span>${fechado() ? ` · arquivo de ${mesBr(estoque.competencia)}` : ""}</span>
            <span>Crédito <b class="grid-numero">${moeda(s.credito)}</b> em 12 parcelas de <b class="grid-numero">${moeda(s.credito_mensal)}</b></span>
            ${s.conferir ? `<button type="button" class="btn btn-sm btn-warning" id="btnVerConferir">${contar(s.conferir, "item para conferir", "itens para conferir")}</button>` : '<span class="text-success"><i class="fas fa-check mr-1"></i>Tudo conferido ou sem dúvida</span>'}
        </div>
        ${semInventario}${estoque.avisos.map((a) => alerta("warning", escapar(a))).join("")}
        <div class="d-none d-lg-block">${tabelaHtml(COLUNAS_RESUMO, linhas, "Nenhum item com quantidade.")}</div>
        <div class="d-lg-none">${s.grupos.map(cartaoDoGrupo).join("")}${s.fora_do_arquivo.itens ? `<div class="text-muted small">Fora do arquivo: ${contar(s.fora_do_arquivo.itens, "item", "itens")}, ${moeda(s.fora_do_arquivo.valor)}</div>` : ""}</div>
        <div class="grid-subtitulo mt-2">${inventarios}</div>`);
    const botao = (id, icone, texto, desligado = "") => `<button type="button" class="btn btn-outline-secondary" id="${id}"${desligado ? ` disabled title="${desligado}"` : ""}><i class="fas ${icone} mr-1"></i> ${texto}</button>`;
    $a.html([
        temHistorico() ? botao("btnHistorico", "fa-history", "Histórico") : "",
        fechado() ? botao("btnReabrir", "fa-lock-open", "Reabrir", estoque.transmitido_em ? "O arquivo já foi transmitido" : "") : botao("btnDevolucoes", "fa-undo", "Somar devoluções") + botao("btnFechar", "fa-lock", "Fechar"),
    ].join(""));
}

let pedido = 0;
async function carregarPessoa() {
    const vez = ++pedido;
    const filial = pessoaAtual();
    if (!filial) return false;
    const r = await api_requisicao("GET", `${API}/opcoes?filial=${encodeURIComponent(filial)}`, null, { silencioso: true });
    if (vez !== pedido) return false;
    opcoes = r.ok ? r.dados : null;
    if (!r.ok) $("#resumo_estoque").html(alerta("warning", r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar agora. Tente novamente."), "mb-0"));
    desenharCartao();
    return r.ok;
}

/** Empresas e descrições dos filtros, do CNPJ e do regime escolhidos. */
function preencherFiltros() {
    const trocar = (sel, itens) => { const atual = $(sel).val(); $(sel).find("option:not(:first)").remove(); $(sel).append(itens.map((i) => $("<option>").val(i.valor).text(i.texto))).val(itens.some((i) => String(i.valor) === String(atual)) ? atual : ""); };
    const pessoa = pessoas.find((p) => String(p.filial) === pessoaAtual());
    trocar("#filtro_empresa", (pessoa && pessoa.empresas) || []);
    const regime = opcoes && opcoes.estoque && opcoes.regimes.find((r) => r.valor === opcoes.estoque.regime);
    trocar("#filtro_descricao", regime ? [...regime.descricoes, { valor: "FORA", texto: "Fora do arquivo" }] : []);
}

/* ------------------------------------------------------------------ tela */

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const salvos = lerGuardado(CHAVE_FILTROS) || {};

    const inicio = await api_get(`${API}/opcoes`).catch(() => null);
    const todas = (inicio && inicio.pessoas) || [];
    pessoas = todas.filter((p) => p.completa);
    $("#pessoa").append(pessoas.map((p) => $("<option>").val(p.filial).text(`${p.cnpj} - ${p.nome}${p.total_empresas > 1 ? ` (${p.total_empresas} empresas)` : ""}`)));
    if (pessoas.some((p) => String(p.filial) === String(salvos.filial))) $("#pessoa").val(salvos.filial);
    else if (pessoas.some((p) => p.calculado)) $("#pessoa").val(pessoas.find((p) => p.calculado).filial);
    if (!pessoas.length) {
        $("#pessoa").prop("disabled", true);
        $("#resumo_estoque").html(alerta("warning", todas.length ? "O cálculo junta todas as empresas do mesmo CNPJ, e você não tem todas liberadas. Peça a um supervisor em Colaboradores &gt; Liberação de filial." : inicio ? "Nenhuma empresa liberada para você." : "Não foi possível carregar as empresas agora. Atualize a página.", "mb-0"));
    }

    filtroAvancado = criarFiltroAvancado({
        tela: TELA, catalogo: `${API}/filtros`, nomeSingular: "item", nomePlural: "itens",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(API, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) recarregar(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerGuardado(CHAVE_AVANCADO)), carregarColunasGrid(TELA), carregarPessoa()]);
    preencherFiltros();
    aplicarFiltros(salvos);

    let totalFiltrado = 0;
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarBotoes = () => {
        const n = selecionados().length;
        $("#btnConferir").prop("disabled", !n || fechado()).html(`<i class="fas fa-check mr-1"></i> Conferir${n ? ` (${n})` : " selecionados"}`);
        $("#btnConferirMais").prop("disabled", !totalFiltrado || fechado());
        $("#btnConferirFiltrados").text(`Conferir todos os filtrados (${totalFiltrado.toLocaleString("pt-BR")})`);
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, colunas: colunasEscolhidas(colunasGrid), fechado, aoCarregar: (total, totais) => { totalFiltrado = total; descreverFiltros(total, totais); atualizarBotoes(); } }));
        tabela.on("select deselect draw", atualizarBotoes);
    };
    // Outro filtro ou CNPJ: a seleção de antes não vale mais
    const recarregar = () => {
        guardarFiltros();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload();
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-estoque-abertura").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoes));

    // Prévia: o clique na linha ou "Ver" abre ao lado; duplo clique e Enter abrem a conferência
    const previa = criarPrevia();
    /** Depois de gravar: totais, grid (na mesma página) e prévia. `novos` = os códigos dos itens mudaram (cálculo). */
    const concluir = async (novos = false) => {
        await carregarPessoa();
        preencherFiltros();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, novos);
        if (!previa.aberto()) return;
        if (novos) previa.fechar(); else previa.abrir(previa.atual());
    };
    const abrirConferencia = async (codigo) => {
        if (fechado()) return void toastr["info"]("O estoque de abertura está fechado. Reabra para mudar.");
        const item = registros.get(String(codigo));
        if (item && opcoes && opcoes.estoque) conferirItem({ opcoes, item, concluir: () => concluir() });
    };
    ligarPreviaGrid({ painel: previa, container: "#datatable-list-estoque-abertura", grid: "#datatable-estoque-abertura-lista", tabela: () => tabela, abrir: abrirConferencia });
    $("body").on("click", "[data-ver-item]", function (e) { e.stopPropagation(); previa.abrir(String($(this).attr("data-ver-item"))); });
    $("body").on("click", "[data-acao-estoque-abertura]", function (e) {
        e.preventDefault();
        const codigo = String($(this).attr("data-codigo"));
        const item = registros.get(codigo);
        const acao = $(this).attr("data-acao-estoque-abertura");
        if (!item) return;
        if (acao === "conferir") abrirConferencia(codigo);
        else if (acao === "aceitar") aceitar({ opcoes, item, concluir: () => concluir() });
        else window.open(`${base()}/general/products/view/${encodeURIComponent(item.produto)}`, "_blank");
    });

    // Ações do CNPJ
    $("#btnCalcular").on("click", () => opcoes && abrirCalcular({ opcoes, concluir: () => concluir(true) }));
    $("#cartao_estoque")
        .on("click", "#btnDevolucoes", () => abrirDevolucoes({ opcoes, concluir: () => concluir() }))
        .on("click", "#btnFechar", () => abrirFechar({ opcoes, concluir: () => concluir() }))
        .on("click", "#btnReabrir", () => reabrir({ opcoes, concluir: () => concluir() }))
        .on("click", "#btnHistorico", () => abrirHistorico({ opcoes }))
        .on("click", "#btnVerConferir", () => { $("#filtro_situacao").val("CONFERIR"); recarregar(); });
    $("#btnConferir").on("click", () => {
        const codigos = selecionados();
        if (codigos.length === 1 && registros.has(String(codigos[0]))) return void abrirConferencia(codigos[0]);
        if (codigos.length) conferirVarios({ opcoes, alvo: { codigos: codigos.map(Number) }, quantidade: codigos.length, concluir: () => concluir() });
    });
    $("#btnConferirFiltrados").on("click", (e) => {
        e.preventDefault();
        if (totalFiltrado) conferirVarios({ opcoes, alvo: { filtros: lerFiltros() }, quantidade: totalFiltrado, concluir: () => concluir() });
    });

    // Filtros
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $(Object.values(CAMPOS).join(", ")).on("change", recarregar);
    $("#pessoa").on("change", async () => {
        previa.fechar();
        opcoes = null;
        $("#resumo_estoque").html('<span class="text-muted">Carregando…</span>');
        await carregarPessoa();
        preencherFiltros();
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros({});
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!totalFiltrado) return void toastr["info"]("Não há itens para exportar.");
        const formato = $(this).data("formato");
        const memoria = !!$(this).data("memoria");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), pessoa_texto: $("#pessoa option:selected").text() };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.empresa) extras.empresa_texto = $("#filtro_empresa option:selected").text();
        if (filtros.descricao_estoque) extras.descricao_texto = $("#filtro_descricao option:selected").text();
        if (memoria) extras.memoria = "1";
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "produto", direcao });
        abrirExportacao({ url: `${base()}/accounting/sped_opening_stock/exportar/${formato}?${params}`, formato, tabela, titulo: memoria ? "Memória do estoque de abertura da CBS" : "Estoque de abertura da CBS" });
    });
    $("#filtro_texto").trigger("focus");
});
