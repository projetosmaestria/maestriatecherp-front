import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, justificar, abrirCreditos } from "./utils/acoes.js";
import { carregarEstado, buscarNaReceita, criarAcompanhamento, abrirHistorico } from "./utils/buscas.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr, moeda, base } from "../../helpers/acoes_registro.js";
import { gerarDarfPeriodo, abrirDarfs } from "../darf_cbs/darf.js";
import { avisarContratoCbs } from "../../helpers/cbs_licenca.js";

/*
 * Contábil e Escrita > Débitos de CBS. Ao abrir (e ao mudar o período), a API lê em lotes o XML dos documentos emitidos
 * novos; a grid já aparece e é atualizada no fim. A faixa do topo mostra o período inteiro, qualquer que seja a situação
 * escolhida; a grid começa nas "Pendentes".
 */

const CHAVE_FILTROS = "debitos_cbs_filtros";
const CHAVE_AVANCADO = "debitos_cbs_filtro_avancado";
const dois = (n) => String(n).padStart(2, "0");
const hoje = new Date();
const MES = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}`;
const PADRAO = { texto: "", empresa: "", situacao: "PENDENTES", de: `${MES}-01`, ate: `${MES}-${dois(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate())}` };
const CAMPOS = Object.keys(PADRAO);

let filtroAvancado = null;
let estado = { empresas: [], bases: [] };
let resumo = null;
let lendo = "";

const lerFiltrosRapidos = () => {
    const f = Object.fromEntries(CAMPOS.map((c) => [c, String($(`#filtro_${c}`).val() ?? "").trim()]));
    // Período em branco vale o mês atual (a API faz o mesmo)
    return { ...f, de: f.de || PADRAO.de, ate: f.ate || PADRAO.ate };
};
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const aplicarFiltros = (f) => CAMPOS.forEach((c) => $(`#filtro_${c}`).val(f[c] ?? PADRAO[c]));

function descricaoFiltros() {
    const f = lerFiltrosRapidos();
    return [
        `Emissão de ${dataBr(f.de)} até ${dataBr(f.ate)}`, f.empresa && `Empresa: ${$("#filtro_empresa option:selected").text()}`,
        `Situação: ${$("#filtro_situacao option:selected").text()}`, f.texto && `Busca: "${f.texto}"`,
    ].filter(Boolean).join(" · ");
}

const documentos = (n) => `${n.toLocaleString("pt-BR")} documento${n === 1 ? "" : "s"}`;
const periodoBr = (p) => p.split("-").reverse().join("/");

/** Última busca concluída nas empresas liberadas (a mais antiga entre elas). */
function ultimaInformacao() {
    const datas = estado.bases.map((b) => b.ultima).filter(Boolean).map((u) => u.concluida_em).sort();
    return datas[0] || null;
}

function desenharIndicadores() {
    if (!resumo) return;
    const t = resumo.totais;
    const quando = ultimaInformacao();
    const situacao = $("#filtro_situacao").val();
    const cartao = (rotulo, valor, detalhe, filtro = "") => {
        const tag = filtro ? "button" : "div";
        return `<${tag} class="indicador${filtro && situacao === filtro ? " ativo" : ""}"${filtro ? ` type="button" data-situacao="${filtro}" aria-pressed="${situacao === filtro}"` : ""}><span class="indicador-rotulo">${rotulo}</span><span class="indicador-valor">${valor}</span><span class="indicador-detalhe">${detalhe}</span></${tag}>`;
    };
    const semReceita = "Sem informação da Receita ainda";
    $("#indicadores").html([
        cartao("CBS no XML", moeda(t.destacado), "Destacada nos documentos emitidos do período"),
        cartao("Apurado pela Receita", quando ? moeda(t.apurado) : "—", quando ? `${moeda(t.extinto)} já extintos · Receita, ${dataBr(quando)}` : semReceita),
        cartao("Saldo devedor", quando ? moeda(t.saldo) : "—", quando ? "Segundo a Receita: confira antes de pagar" : semReceita),
        cartao("Pendentes", t.pendentes.toLocaleString("pt-BR"), `${t.divergentes.toLocaleString("pt-BR")} com divergência · ${t.justificados.toLocaleString("pt-BR")} justificadas`, "PENDENTES"),
    ].join(""));
}

/** Faixa com o resumo de cada período de apuração (o que a Receita informou), com o link para os créditos. */
function desenharPeriodos() {
    const lista = (resumo && resumo.periodos) || [];
    if (!lista.length) { $("#resumo_periodos").html(""); return; }
    const valor = (rotulo, v, sempre = false) => (v || sempre ? `<span class="mr-3 text-nowrap"><span class="text-muted">${rotulo}</span> <strong class="grid-numero">${moeda(v)}</strong></span>` : "");
    $("#resumo_periodos").html(`<div class="card mb-0"><div class="card-body py-2">${lista.map((p) => `
        <div class="d-flex flex-wrap align-items-center py-1" style="gap:.25rem">
            <span class="mr-3"><i class="far fa-calendar-alt mr-1 text-muted"></i><strong>Apuração ${periodoBr(p.periodo)}</strong> <span class="text-muted small">· ${documentos(p.documentos)}</span></span>
            ${valor("Apurado", p.apurado, true)}${valor("Extinto", p.extinto, true)}${valor("Suspenso", p.suspenso)}${valor("Inexigível", p.inexigivel)}${valor("Pago antecipado", p.pgto_antecipado)}${valor("Saldo devedor", p.saldo, true)}
            <span class="ml-auto d-flex flex-wrap align-items-center" style="gap:.5rem">
                <a href="#" class="small text-primary font-weight-bold" data-creditos="${escapar(p.periodo)}"><i class="fas fa-percentage mr-1"></i>Ver os créditos do período</a>
                <a href="#" class="small text-primary font-weight-bold" data-darfs="${escapar(p.periodo)}"><i class="fas fa-list mr-1"></i>DARFs</a>
                ${p.saldo > 0 ? `<button type="button" class="btn btn-sm btn-primary" data-gerar-darf="${escapar(p.periodo)}"><i class="fas fa-file-invoice-dollar mr-1"></i>Gerar DARF</button>` : ""}
            </span>
        </div>`).join("")}
        <p class="small text-muted mb-0 mt-1">Valores segundo a Receita: confira com o contador antes de gerar o DARF.</p></div></div>`);
}

function desenharAvisos() {
    const avisos = [];
    const info = (html, classe = "alert-light border") => avisos.push(`<div class="alert ${classe} mb-2">${html}</div>`);
    const nome = (b) => (estado.bases.length > 1 ? ` (${escapar(b.nome)})` : "");
    if (lendo) info(`<span class="spinner-border spinner-border-sm mr-2" role="status"></span>${lendo}`);
    estado.bases.forEach((b) => {
        if (b.aberta) info(`<i class="fas fa-hourglass-half mr-1"></i>A Receita está preparando os débitos${nome(b)}. A tela atualiza quando o arquivo chegar.`);
        else if (b.falha) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca na Receita falhou${nome(b)}: ${escapar(b.falha.mensagem || "motivo não informado")}`, "alert-warning");
        else if (b.lacuna) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca na Receita tem ${b.ultima.dias} dias${nome(b)}. Ela entrega só os últimos 8 dias de mudanças, então documentos do intervalo ficam como "Ainda não consultado".`, "alert-warning");
        else if (!b.ultima && b.possui_credencial) info(`<i class="fas fa-info-circle mr-1"></i>Ainda não houve busca dos débitos na Receita${nome(b)}. Use "Buscar na Receita".`);
        if (!b.possui_credencial) info(`<i class="fas fa-key mr-1"></i>Falta a credencial da Receita${nome(b)}. Ela é a mesma dos créditos de CBS/IBS (botão "Credencial").`);
        if (b.ultima && b.ambiente !== "PRODUCAO") info(`<i class="fas fa-flask mr-1"></i>Os débitos${nome(b)} vêm do ambiente de testes da Receita e não valem para a apuração.`, "alert-warning");
    });
    const t = resumo && resumo.totais;
    if (t && t.sem_xml) info(`<i class="fas fa-file-code mr-1"></i>${documentos(t.sem_xml)} sem XML no Maestria ERP: a CBS deles não é conferida. <a href="#" class="text-primary font-weight-bold" data-situacao="SEM_XML">Ver</a>`);
    if (t && t.sax_diferente) info(`<i class="fas fa-not-equal mr-1"></i>${documentos(t.sax_diferente)} com a CBS dos itens no Maestria ERP diferente do XML. A conferência usa o XML. <a href="#" class="text-primary font-weight-bold" id="verSaxDiferente">Ver</a>`);
    $("#avisos_tela").html(avisos.join(""));
}

/** Totais e períodos do período inteiro (sem a situação nem o filtro avançado). */
async function carregarResumo() {
    const { de, ate, empresa } = lerFiltrosRapidos();
    const r = await api_get("/debito_cbs", { somente_resumo: 1, de, ate, ...(empresa ? { empresa } : {}) }).catch(() => null);
    if (r && r.totais) resumo = r;
    desenharIndicadores();
    desenharPeriodos();
    desenharAvisos();
}

/** Lê em lotes o XML dos documentos novos do período. Um pedido novo cancela o anterior. Devolve quantos leu. */
let rodada = 0;
async function lerXmlDoPeriodo() {
    rodada += 1;
    const minha = rodada;
    const { de, ate } = lerFiltrosRapidos();
    let lidas = 0;
    try {
        for (let apos = ""; ;) {
            const r = await fetch(`${api_url}/debito_cbs/sincronizar`, { method: "POST", headers, body: JSON.stringify({ de, ate, apos }) });
            if (minha !== rodada) return 0;
            if (!r.ok) throw new Error(r.status);
            const d = await r.json();
            lidas += d.processadas;
            if (!d.restantes) break;
            apos = d.apos;
            lendo = `Lendo o XML dos documentos emitidos: ${documentos(lidas)} lidos.`;
            desenharAvisos();
        }
    } catch (e) {
        if (minha === rodada) toastr["warning"]("Não foi possível ler o XML de todos os documentos do período. Atualize a tela para tentar de novo.");
    }
    if (minha === rodada) { lendo = ""; desenharAvisos(); }
    return lidas;
}

$(async function () {
    avisarContratoCbs();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };
    const recarregarTudo = () => { recarregar(); carregarResumo(); };

    const salvo = { ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) };
    aplicarFiltros({ ...salvo, empresa: "" });
    filtroAvancado = criarFiltroAvancado({
        tela: "debitos_cbs", catalogo: "/debito_cbs/filtros", nomeSingular: "documento", nomePlural: "documentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/debito_cbs", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, inicial] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("debitos_cbs"), carregarEstado()]);
    estado = inicial;
    estado.empresas.forEach((e) => $("#filtro_empresa").append(`<option value="${e.filial}">${escapar(`${dois(e.filial)} - ${e.nome}`)}</option>`));
    $("#filtro_empresa").val(salvo.empresa || "");

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnJustificarSelecionados").prop("disabled", n === 0).find("span").text(n ? `Justificar divergência (${n})` : "Justificar divergência");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (total) => { $("#resumo_filtros").html(`${documentos(total)}<span class="text-muted"> · ${escapar(descricaoFiltros())}</span>`); },
        }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    carregarResumo();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "debitos_cbs", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-debitos input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-debitos", tabela: () => tabela,
        abrir: (id) => { const r = registros.get(String(id)); if (r && r.nota) location.href = `${base()}/financial/billings/view/${r.nota}`; else previa.abrir(id); },
    });
    $("#grid-lista").on("click", ".btn-ver-previa", function (e) { e.stopPropagation(); previa.abrir(String($(this).data("codigo"))); });
    const aposAcao = () => {
        const aberto = previa.atual();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(() => { if (aberto) previa.abrir(aberto); }, false);
        carregarResumo();
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), abrirPrevia: (id) => previa.abrir(id), aoConcluir: aposAcao });
    $("#btnJustificarSelecionados").on("click", async () => {
        const docs = selecionados().map((id) => registros.get(id) || { id: Number(id), numero: "", destinatario: "" });
        if (docs.length && await justificar(docs)) aposAcao();
    });

    const lerEAtualizar = () => lerXmlDoPeriodo().then((n) => { if (n) { tabela.ajax.reload(null, false); carregarResumo(); } });
    const acompanhar = criarAcompanhamento(async (r) => {
        if (r.situacao === "CONCLUIDA") toastr["success"]("Os débitos da Receita foram atualizados.");
        else toastr["warning"](r.mensagem || "A Receita não conseguiu preparar o arquivo.");
        await atualizarEstado();
        tabela.ajax.reload(null, false);
        carregarResumo();
    });
    async function atualizarEstado() { estado = await carregarEstado(); desenharAvisos(); desenharIndicadores(); acompanhar(estado); }
    acompanhar(estado);
    lerEAtualizar();

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_situacao").on("change", () => { recarregar(); desenharIndicadores(); });
    $("#filtro_empresa").on("change", recarregarTudo);
    $("#filtro_de, #filtro_ate").on("change", () => { recarregarTudo(); lerEAtualizar(); });
    $("#indicadores, #avisos_tela").on("click", "[data-situacao]", function (e) {
        e.preventDefault();
        const s = String($(this).data("situacao"));
        $("#filtro_situacao").val($("#filtro_situacao").val() === s ? "" : s).trigger("change");
    });
    $("#avisos_tela").on("click", "#verSaxDiferente", (e) => {
        e.preventDefault();
        $("#filtro_situacao").val("");
        filtroAvancado.restaurar({ aplicado: { op: "E", itens: [{ campo: "sax_diferente", operador: "sim" }] } }).then(() => { recarregar(); desenharIndicadores(); });
    });
    $("#resumo_periodos").on("click", "[data-creditos]", function (e) {
        e.preventDefault();
        const aviso = avisoPermissao("creditos");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
        abrirCreditos(String($(this).data("creditos")));
    });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregarTudo();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnBuscas").on("click", abrirHistorico);
    $("#btnDarfs").on("click", () => abrirDarfs({ tipo: "CONTRIBUINTE", gerarDeNovo: (d) => gerarDarf(d.periodo.split("/").reverse().join("-")) }));
    $("#resumo_periodos").on("click", "[data-darfs]", function (e) {
        e.preventDefault();
        abrirDarfs({ tipo: "CONTRIBUINTE", periodo: String($(this).data("darfs")), gerarDeNovo: (d) => gerarDarf(d.periodo.split("/").reverse().join("-")) });
    });
    // O DARF é da raiz do CNPJ: com mais de uma raiz com credencial, pergunta qual
    async function gerarDarf(periodo) {
        const bases = estado.bases.filter((b) => b.possui_credencial);
        let b = bases[0] || estado.bases[0];
        if (bases.length > 1) {
            const r = await Swal.fire({
                title: "Gerar DARF", input: "select", inputLabel: "Empresa (raiz do CNPJ)", inputOptions: Object.fromEntries(bases.map((x) => [`b${x.base}`, x.nome])),
                showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (!r.isConfirmed) return;
            b = bases.find((x) => `b${x.base}` === r.value);
        }
        if (!b) { toastr["info"]("Nenhuma empresa com a credencial da Receita."); return; }
        gerarDarfPeriodo({ base: b.base, periodo, aoConcluir: () => carregarResumo() });
    }
    $("#resumo_periodos").on("click", "[data-gerar-darf]", function () { gerarDarf(String($(this).data("gerar-darf"))); });
    $("#btnBuscarReceita").on("click", async (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]") && await buscarNaReceita(estado)) atualizarEstado(); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "emissao", direcao });
        abrirExportacao({ url: `${base()}/accounting/cbs_debits/exportar/${formato}?${params}`, formato, tabela, titulo: "Débitos de CBS" });
    });
    $("#filtro_texto").trigger("focus");
});
