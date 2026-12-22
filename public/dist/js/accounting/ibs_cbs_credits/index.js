import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, marcarSemDireito } from "./utils/acoes.js";
import { carregarEstado, buscarNaReceita, importarIbs, criarAcompanhamento, abrirHistorico } from "./utils/buscas.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr, moeda, base } from "../../helpers/acoes_registro.js";
import { abrirDarfs, gerarDarfNotas } from "../darf_cbs/darf.js";
import { avisarContratoCbs } from "../../helpers/cbs_licenca.js";

/*
 * Contábil e Escrita > Créditos de CBS/IBS. Ao abrir (e ao mudar o período), a API lê em lotes o XML das notas novas;
 * a grid já aparece e é atualizada no fim. Tudo é mostrado para um tributo por vez (CBS ou IBS).
 */

const CHAVE_FILTROS = "creditos_ibscbs_filtros";
const CHAVE_AVANCADO = "creditos_ibscbs_filtro_avancado";
const dois = (n) => String(n).padStart(2, "0");
const hoje = new Date();
const MES = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}`;
const PADRAO = { texto: "", tributo: "CBS", empresa: "", situacao: "", de: `${MES}-01`, ate: `${MES}-${dois(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate())}` };
const CAMPOS = Object.keys(PADRAO);

let filtroAvancado = null;
let estado = { empresas: [], bases: [] };
let totais = null;
let lendo = "";

const lerFiltrosRapidos = () => {
    const f = Object.fromEntries(CAMPOS.map((c) => [c, String($(`#filtro_${c}`).val() || "").trim()]));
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
const tributo = () => $("#filtro_tributo").val() || "CBS";

function descricaoFiltros() {
    const f = lerFiltrosRapidos();
    return [
        f.tributo, `Emissão de ${dataBr(f.de)} até ${dataBr(f.ate)}`, f.empresa && `Empresa: ${$("#filtro_empresa option:selected").text()}`,
        f.situacao && `Situação: ${$("#filtro_situacao option:selected").text()}`, f.texto && `Busca: "${f.texto}"`,
    ].filter(Boolean).join(" · ");
}

const fisco = () => (tributo() === "IBS" ? "Comitê Gestor" : "Receita");
const documentos = (n) => `${n.toLocaleString("pt-BR")} documento${n === 1 ? "" : "s"}`;

/** Última informação do fisco nas empresas liberadas (a mais antiga entre elas). */
function ultimaInformacao() {
    const datas = estado.bases.map((b) => (tributo() === "IBS" ? b.ibs : b.cbs)).filter(Boolean).map((c) => c.concluida_em).sort();
    return datas[0] || null;
}

function desenharIndicadores() {
    const t = totais;
    if (!t) return;
    const quando = ultimaInformacao();
    const semFisco = `Sem informação do ${fisco() === "Receita" ? "fisco" : "Comitê Gestor"} ainda`;
    const situacao = $("#filtro_situacao").val();
    const cartao = (rotulo, valor, detalhe, filtro = "") => {
        const tag = filtro ? "button" : "div";
        return `<${tag} class="indicador${filtro && situacao === filtro ? " ativo" : ""}"${filtro ? ` type="button" data-situacao="${filtro}" aria-pressed="${situacao === filtro}"` : ""}><span class="indicador-rotulo">${rotulo}</span><span class="indicador-valor">${valor}</span><span class="indicador-detalhe">${detalhe}</span></${tag}>`;
    };
    const soNoFisco = ((t.situacoes || {}).FALTA_NO_SAX || {}).esperado || 0;
    $("#indicadores").html([
        cartao("Crédito esperado", moeda(t.esperado), `${moeda(t.destacado)} no XML das notas${soNoFisco ? ` · inclui ${moeda(soNoFisco)} de notas não lançadas no Maestria ERP` : ""}`),
        cartao("Apropriado", quando ? moeda(t.apropriado) : "—", quando ? `${moeda(t.saldo)} ainda disponíveis · ${fisco()}, ${dataBr(quando)}` : semFisco),
        cartao("Aguardando o fornecedor", quando ? moeda(t.a_apropriar) : "—", quando ? "Depende do pagamento do tributo" : semFisco, "AGUARDANDO_FORNECEDOR"),
        cartao("Com divergência", t.divergentes.toLocaleString("pt-BR"), "Entre o Maestria ERP e o fisco", "DIVERGENTES"),
    ].join(""));
}

function desenharAvisos() {
    const avisos = [];
    const info = (html, classe = "alert-light border") => avisos.push(`<div class="alert ${classe} mb-2">${html}</div>`);
    const nome = (b) => (estado.bases.length > 1 ? ` (${escapar(b.nome)})` : "");
    if (lendo) info(`<span class="spinner-border spinner-border-sm mr-2" role="status"></span>${lendo}`);
    if (tributo() === "CBS") {
        estado.bases.forEach((b) => {
            if (b.aberta) info(`<i class="fas fa-hourglass-half mr-1"></i>A Receita está preparando os créditos${nome(b)}. A tela atualiza quando o arquivo chegar.`);
            else if (b.falha) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca na Receita falhou${nome(b)}: ${escapar(b.falha.mensagem || "motivo não informado")}`, "alert-warning");
            else if (b.lacuna) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca na Receita tem ${b.cbs.dias} dias${nome(b)}. Ela entrega só os últimos 8 dias de mudanças, então notas do intervalo ficam como "Ainda não consultado".`, "alert-warning");
            if (b.cbs && b.ambiente !== "PRODUCAO") info(`<i class="fas fa-flask mr-1"></i>Os créditos${nome(b)} vêm do ambiente de testes da Receita e não valem para a apuração.`, "alert-warning");
        });
    }
    if (totais && totais.sem_xml) info(`<i class="fas fa-file-code mr-1"></i>${documentos(totais.sem_xml)} sem XML no Maestria ERP, fora do total. <a href="#" class="text-primary font-weight-bold" data-situacao="SEM_XML">Ver</a>`);
    if (totais && totais.sax_diferente) info(`<i class="fas fa-not-equal mr-1"></i>${documentos(totais.sax_diferente)} com ${tributo()} no Maestria ERP diferente do XML. O cálculo usa o XML. <a href="#" class="text-primary font-weight-bold" id="verSaxDiferente">Ver</a>`);
    if (totais && totais.estornos_sem_nota && totais.estornos_sem_nota.quantidade) {
        info(`<i class="fas fa-undo mr-1"></i>${documentos(totais.estornos_sem_nota.quantidade)} de devolução ou nota de crédito (${moeda(totais.estornos_sem_nota.valor)}) sem uma única nota de origem. O valor não foi abatido.`);
    }
    $("#avisos_tela").html(avisos.join(""));
}

function aoCarregarGrid(total, t) {
    totais = t;
    $("#resumo_filtros").html(`${documentos(total)}<span class="text-muted"> · ${escapar(descricaoFiltros())}</span>`);
    desenharIndicadores();
    desenharAvisos();
}

function ajustarTributo() {
    $(".so-cbs").toggleClass("d-none", tributo() !== "CBS");
    $(".so-ibs").toggleClass("d-none", tributo() !== "IBS");
}

/** Lê em lotes o XML das notas novas do período. Um pedido novo cancela o anterior. Devolve quantas leu. */
let rodada = 0;
async function lerXmlDoPeriodo() {
    rodada += 1;
    const minha = rodada;
    const { de, ate } = lerFiltrosRapidos();
    let lidas = 0;
    try {
        for (let apos = 0; ;) {
            const r = await fetch(`${api_url}/credito_ibscbs/sincronizar`, { method: "POST", headers, body: JSON.stringify({ de, ate, apos }) });
            if (minha !== rodada) return 0;
            if (!r.ok) throw new Error(r.status);
            const d = await r.json();
            lidas += d.processadas;
            if (!d.restantes) break;
            apos = d.apos;
            lendo = `Lendo o XML das notas: ${documentos(lidas)} de ${(lidas + d.restantes).toLocaleString("pt-BR")}.`;
            desenharAvisos();
        }
    } catch (e) {
        if (minha === rodada) toastr["warning"]("Não foi possível ler o XML de todas as notas do período. Atualize a tela para tentar de novo.");
    }
    if (minha === rodada) { lendo = ""; desenharAvisos(); }
    return lidas;
}

$(async function () {
    avisarContratoCbs();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

    const salvo = { ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) };
    aplicarFiltros({ ...salvo, empresa: "" });
    ajustarTributo();
    filtroAvancado = criarFiltroAvancado({
        tela: "creditos_ibscbs", catalogo: "/credito_ibscbs/filtros", nomeSingular: "documento", nomePlural: "documentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/credito_ibscbs", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, inicial] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("creditos_ibscbs"), carregarEstado()]);
    estado = inicial;
    estado.empresas.forEach((e) => $("#filtro_empresa").append(`<option value="${e.filial}">${escapar(`${dois(e.filial)} - ${e.nome}`)}</option>`));
    $("#filtro_empresa").val(salvo.empresa || "");

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnMarcarSelecionados").prop("disabled", n === 0).find("span").text(n ? `Marcar sem direito (${n})` : "Marcar sem direito");
        $("#btnGerarDarf").prop("disabled", n === 0).find("span").text(n ? `Gerar DARF (${n})` : "Gerar DARF");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: aoCarregarGrid, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "creditos_ibscbs", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-creditos input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia({ tributo });
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-creditos", tabela: () => tabela,
        abrir: (id) => { const r = registros.get(String(id)); if (r && r.nota) location.href = `${base()}/financial/billings/view/${r.nota}`; else previa.abrir(id); },
    });
    $("#grid-lista").on("click", ".btn-ver-previa", function (e) { e.stopPropagation(); previa.abrir(String($(this).data("codigo"))); });
    const aposAcao = () => {
        const aberto = previa.atual();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(() => { if (aberto) previa.abrir(aberto); }, false);
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), abrirPrevia: (id) => previa.abrir(id), aoConcluir: aposAcao });
    $("#btnMarcarSelecionados").on("click", async () => {
        const docs = selecionados().map((id) => registros.get(id) || { id: Number(id), numero: "", emitente: "" });
        if (docs.length && await marcarSemDireito(docs)) aposAcao();
    });
    $("#btnGerarDarf").on("click", () => gerarDarfNotas({ ids: selecionados().map(Number), aoConcluir: aposAcao }));
    $("#btnDarfs").on("click", () => abrirDarfs({ tipo: "ADQUIRENTE" }));

    const lerEAtualizar = () => lerXmlDoPeriodo().then((n) => { if (n) tabela.ajax.reload(null, false); });
    const acompanhar = criarAcompanhamento(async (r) => {
        if (r.situacao === "CONCLUIDA") toastr["success"]("Os créditos da Receita foram atualizados.");
        else toastr["warning"](r.mensagem || "A Receita não conseguiu preparar o arquivo.");
        await atualizarEstado();
        tabela.ajax.reload(null, false);
    });
    async function atualizarEstado() { estado = await carregarEstado(); desenharAvisos(); desenharIndicadores(); acompanhar(estado); }
    acompanhar(estado);
    lerEAtualizar();

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_empresa, #filtro_situacao").on("change", recarregar);
    $("#filtro_tributo").on("change", () => { ajustarTributo(); previa.fechar(); recarregar(); });
    $("#filtro_de, #filtro_ate").on("change", () => { recarregar(); lerEAtualizar(); });
    $("#indicadores, #avisos_tela").on("click", "[data-situacao]", function (e) {
        e.preventDefault();
        const s = String($(this).data("situacao"));
        $("#filtro_situacao").val($("#filtro_situacao").val() === s ? "" : s).trigger("change");
    });
    $("#avisos_tela").on("click", "#verSaxDiferente", (e) => { e.preventDefault(); filtroAvancado.restaurar({ aplicado: { op: "E", itens: [{ campo: "sax_diferente", operador: "sim" }] } }).then(recarregar); });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        ajustarTributo();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnBuscas").on("click", abrirHistorico);
    $("#btnBuscarReceita").on("click", async (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]") && await buscarNaReceita(estado)) atualizarEstado(); });
    $("#btnImportarIbs").on("click", async (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]") && await importarIbs(estado)) { await atualizarEstado(); tabela.ajax.reload(null, false); } });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "emissao", direcao });
        abrirExportacao({ url: `${base()}/accounting/ibs_cbs_credits/exportar/${formato}?${params}`, formato, tabela, titulo: `Créditos de ${tributo()}` });
    });
    $("#filtro_texto").trigger("focus");
});
