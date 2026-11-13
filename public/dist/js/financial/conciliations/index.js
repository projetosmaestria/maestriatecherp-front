import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { moeda, dataBr, escapar } from "../../helpers/acoes_registro.js";
import { criarGradeExtrato, desenharCards } from "./utils/extrato.js";
import { criarGradeLancamentos } from "./utils/lancamentos.js";
import { ligarAcoes, confirmarLinhas, abrirLinha } from "./utils/acoes.js";
import { abrirRegras } from "./utils/regras.js";
import { criarAbaSaldos } from "./utils/saldos.js";

/*
 * Financeiro > Conciliação bancária: abas Extrato do banco (OFX e Open Finance), Lançamentos da conta e Saldos (banco x
 * sistema dia a dia, utils/saldos.js, sem filtro avançado), sempre por conta
 * e período. As sugestões vêm prontas da API (gravadas na linha); a confirmação em lote é tudo ou nada. Filtros, aba e
 * conta ficam no sessionStorage ("conciliacao_*"). Links do Log de usuário: ?linha=, ?lancamento=, ?regra=, ?saldo=.
 */

const CHAVE_FILTROS = "conciliacao_filtros";
const CHAVE_AVANCADO = "conciliacao_filtro_avancado";
const hoje = () => new Date().toLocaleDateString("en-CA");
const somaDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
const PADRAO = () => ({ aba: "extrato", situacao: "pendentes", situacao_lanc: "pendentes", tipo: "", texto: "", comparar: "conciliado", so_diferenca: "", data_inicial: somaDias(hoje(), -30), data_final: hoje() });
const ABAS = ["extrato", "lancamentos", "saldos"];
const TELA_COLUNAS = { extrato: "conciliacao_extrato", lancamentos: "conciliacao_lancamentos", saldos: "conciliacao_saldos" };

const estado = {
    aba: "extrato", contas: [], openFinance: {}, ultimaResposta: null,
    tabelas: { extrato: null, lancamentos: null }, ordenacao: { extrato: {}, lancamentos: {} }, colunas: {}, avancado: {},
};
window._conciliacao = estado;

function guardar(chave, valor) { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } }
function ler(chave) { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } }

/** Filtros comuns + os da aba (sem o avançado). */
function filtrosRapidos(aba = estado.aba) {
    const f = { conta: String($("#filtro_conta").val() || ""), data_inicial: $("#filtro_data_inicial").val(), data_final: $("#filtro_data_final").val(), texto: String($("#filtro_texto").val() || "").trim() };
    if (aba === "saldos") return { conta: f.conta, data_inicial: f.data_inicial, data_final: f.data_final, comparar: $("#filtro_comparar").val() || "conciliado", so_diferenca: $("#filtro_so_diferenca").val() || "" };
    if (aba === "extrato") f.situacao = $("#filtro_situacao").val();
    else { f.situacao = $("#filtro_situacao_lanc").val(); f.tipo = $("#filtro_tipo").val(); }
    return f;
}
function filtros(aba = estado.aba) {
    const f = filtrosRapidos(aba);
    if (aba === "saldos") return f;
    const d = estado.avancado[aba] && estado.avancado[aba].definicao();
    if (d) f.avancado = JSON.stringify(d);
    return f;
}
export function contaAtual() { return estado.contas.find((c) => String(c.codigo) === String($("#filtro_conta").val())) || null; }

function salvarFiltros() {
    guardar(CHAVE_FILTROS, { aba: estado.aba, ...filtrosRapidos("extrato"), situacao_lanc: $("#filtro_situacao_lanc").val(), tipo: $("#filtro_tipo").val(), comparar: $("#filtro_comparar").val(), so_diferenca: $("#filtro_so_diferenca").val() });
    guardar(CHAVE_AVANCADO, { extrato: estado.avancado.extrato && estado.avancado.extrato.estado(), lancamentos: estado.avancado.lancamentos && estado.avancado.lancamentos.estado() });
}

export function recarregar(manterPagina = false) {
    salvarFiltros();
    if (!$("#filtro_conta").val()) return;
    if (estado.aba === "saldos") { estado.saldos.recarregar(); return; }
    const t = estado.tabelas[estado.aba];
    if (t) t.ajax.reload(null, !manterPagina);
}

function trocarAba(aba) {
    estado.aba = ABAS.includes(aba) ? aba : "extrato";
    if (estado.aba !== "saldos" && estado.saldos) estado.saldos.fechar();
    $(".conc-abas .nav-link").each(function () { const a = $(this).data("aba") === estado.aba; $(this).toggleClass("active", a).attr("aria-selected", a ? "true" : "false"); });
    $(".so-extrato").toggleClass("d-none", estado.aba !== "extrato");
    $(".so-lancamentos").toggleClass("d-none", estado.aba !== "lancamentos");
    $("#area_extrato").toggleClass("d-none", estado.aba !== "extrato");
    $("#area_lancamentos").toggleClass("d-none", estado.aba !== "lancamentos");
    $(".so-saldos").toggleClass("d-none", estado.aba !== "saldos");
    $(".nao-saldos").toggleClass("d-none", estado.aba === "saldos");
    $("#area_saldos").toggleClass("d-none", estado.aba !== "saldos");
    salvarFiltros();
    montarGrade(estado.aba);
}

/** Saldos (banco x conciliado no SAX) e Open Finance da conta escolhida. */
function desenharBarra(resposta) {
    const s = resposta && resposta.saldos;
    const c = contaAtual();
    if (!s) { $("#barra_saldos").html(""); }
    else {
        const dif = s.diferenca;
        const classe = dif === null ? "" : Math.abs(dif) < 0.005 ? "boa" : "ruim";
        $("#barra_saldos").html(`
            <span>Saldo do banco${s.data_banco ? ` em ${dataBr(s.data_banco)}` : ""}: <strong>${s.banco === null ? "—" : moeda(s.banco)}</strong></span>
            <span>Conciliado no SAX${s.data_referencia ? ` até ${dataBr(s.data_referencia)}` : ""}: <strong>${moeda(s.conciliado_sax)}</strong></span>
            <span class="conc-diferenca ${classe}">Diferença: <strong>${dif === null ? "—" : moeda(dif)}</strong> ${classe === "ruim" ? '<i class="fas fa-exclamation-triangle text-warning" title="Ainda há linhas do extrato sem conciliar ou lançamentos conciliados que não estão no banco"></i>' : classe === "boa" ? '<i class="fas fa-check-circle text-success"></i>' : ""}</span>
            ${Math.abs(s.divergencia_gravado || 0) >= 0.01 ? `<span class="small text-muted" title="O saldo conciliado gravado na conta (usado pelo desktop) difere da soma dos lançamentos conciliados. A correção dessa conta é feita à parte."><i class="fas fa-info-circle"></i> saldo conciliado gravado na conta difere da soma em ${moeda(s.divergencia_gravado)}</span>` : ""}`);
    }
    if (!c || Number(c.open_finance) !== 1) {
        $("#barra_open_finance").html(c ? '<i class="fas fa-plug mr-1"></i>Open Finance não habilitado nesta conta (Financeiro &gt; Contas movimento). Use "Importar OFX".' : "");
        $("#btnSincronizar").prop("disabled", !c || Number(c.open_finance) !== 1);
        return;
    }
    $("#btnSincronizar").prop("disabled", false);
    const sit = { O: '<i class="fas fa-check-circle text-success mr-1"></i>', E: '<i class="fas fa-exclamation-circle text-danger mr-1"></i>', P: '<span class="spinner-border spinner-border-sm mr-1"></span>' }[c.of_situacao] || '<i class="fas fa-plug mr-1"></i>';
    const venc = c.of_consentimento_ate;
    const vencendo = venc && venc <= somaDias(hoje(), 15);
    $("#barra_open_finance").html(`${sit}Open Finance: ${c.of_ultima_sinc ? `sincronizado em ${dataBr(c.of_ultima_sinc)}` : "ainda não sincronizado"}${c.of_mensagem ? ` · ${escapar(c.of_mensagem)}` : ""}${venc ? ` · <span class="${vencendo ? "text-danger font-weight-bold" : ""}">consentimento até ${dataBr(venc)}</span>` : ""}`);
}

export async function carregarContas(selecionada) {
    const r = await api_requisicao("GET", "/conciliacao_bancaria/contas");
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as contas"); return; }
    estado.contas = r.dados.contas || [];
    estado.openFinance = r.dados.open_finance || {};
    $("#aviso_listagem").toggleClass("d-none", !r.dados.aviso).text(r.dados.aviso || "");
    const atual = selecionada || $("#filtro_conta").val();
    $("#filtro_conta").html(estado.contas.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}${c.pendentes ? ` (${c.pendentes} pendente${c.pendentes === 1 ? "" : "s"})` : ""}</option>`).join(""));
    if (atual && estado.contas.some((c) => String(c.codigo) === String(atual))) $("#filtro_conta").val(String(atual));
    else {
        const comPendencia = estado.contas.find((c) => c.pendentes > 0);
        $("#filtro_conta").val(String((comPendencia || estado.contas[0] || {}).codigo || ""));
    }
}

/** Contagens no seletor de situação (Pendentes 12, Sugeridas 8...). */
function desenharContagens(contagens) {
    if (!contagens) return;
    const $grupo = $("#filtro_situacao").closest(".form-group");
    $("#filtro_situacao option").each(function () {
        const v = this.value;
        const texto = $(this).text().replace(/\s*\(\d+\)$/, "");
        const n = contagens[v];
        $grupo.find(`.tn-segmento[data-valor="${v}"]`).html(`${escapar(texto)}${n !== undefined ? ` <span class="badge badge-light border ml-1">${n}</span>` : ""}`);
    });
}

function descrever(total, aba) {
    const f = filtrosRapidos(aba);
    const c = contaAtual();
    const nome = aba === "extrato" ? (total === 1 ? "linha" : "linhas") : (total === 1 ? "lançamento" : "lançamentos");
    const partes = [c ? c.nome : "", (f.data_inicial || f.data_final) ? `${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}` : ""];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (estado.avancado[aba] && estado.avancado[aba].definicao()) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${Number(total).toLocaleString("pt-BR")} ${nome} · ${partes.filter(Boolean).join(" · ")}`);
}

export function atualizarSelecao() {
    if (estado.aba === "extrato") {
        const t = estado.tabelas.extrato;
        const ids = t ? t.column(0).checkboxes.selected().toArray().map(Number) : [];
        const linhas = ids.map((i) => estado.linhas.get(i)).filter(Boolean);
        const pend = linhas.filter((l) => l.situacao !== "conciliada" && l.situacao !== "ignorada");
        const comSug = pend.filter((l) => l.sugestao);
        const conc = linhas.filter((l) => l.situacao === "conciliada");
        const ign = linhas.filter((l) => l.situacao === "ignorada");
        $("#qtd_selecionadas").text(ids.length ? `Selecionadas: ${ids.length}` : "Marque as linhas na primeira coluna");
        $("#btnConfirmarSelecionadas").prop("disabled", !comSug.length).html(`<i class="fas fa-check mr-1"></i> Confirmar sugestões${comSug.length ? ` (${comSug.length})` : ""}`);
        $("#btnIgnorarSelecionadas").prop("disabled", !(pend.length || ign.length)).html(`<i class="fas fa-eye-slash mr-1"></i> ${ign.length && !pend.length ? "Voltar a considerar" : "Ignorar"}${pend.length || ign.length ? ` (${pend.length || ign.length})` : ""}`);
        $("#btnDesfazerSelecionadas").prop("disabled", !conc.length).html(`<i class="fas fa-undo mr-1"></i> Desfazer${conc.length ? ` (${conc.length})` : ""}`);
        $("#cards_extrato .cc-marcar").each(function () { this.checked = ids.includes(Number($(this).data("codigo"))); });
    } else {
        const t = estado.tabelas.lancamentos;
        const ids = t ? t.column(0).checkboxes.selected().toArray().map(Number) : [];
        const sel = ids.map((i) => estado.lancamentos.get(i)).filter(Boolean);
        const nao = sel.filter((l) => l.conciliado !== "S").length;
        const sim = sel.filter((l) => l.conciliado === "S").length;
        $("#qtd_selecionados_lanc").text(ids.length ? `Selecionados: ${ids.length}` : "Marque os lançamentos na primeira coluna");
        $("#btnConciliarLanc").prop("disabled", !nao).html(`<i class="fas fa-check mr-1"></i> Conciliar${nao ? ` (${nao})` : ""}`);
        $("#btnDesconciliarLanc").prop("disabled", !sim).html(`<i class="fas fa-undo mr-1"></i> Desconciliar${sim ? ` (${sim})` : ""}`);
    }
}

estado.linhas = new Map();
estado.lancamentos = new Map();

function montarGrade(aba) {
    if (!estado.colunas[aba]) return;
    if (aba === "saldos") {
        estado.saldos.montar(colunasEscolhidas(estado.colunas.saldos));
        if ($("#filtro_conta").val()) estado.saldos.recarregar();
        return;
    }
    if (estado.tabelas[aba]) { estado.tabelas[aba].destroy(); estado.tabelas[aba] = null; }
    const colunas = colunasEscolhidas(estado.colunas[aba]);
    if (aba === "extrato") {
        const r = criarGradeExtrato({
            container: "#grade_extrato", colunas, getFiltros: () => filtros("extrato"),
            aoCarregar: (resposta) => {
                estado.ultimaResposta = resposta;
                estado.linhas = new Map((resposta.data || []).map((l) => [Number(l.codigo), l]));
                desenharBarra(resposta);
                desenharContagens(resposta.contagens);
                desenharCards("#cards_extrato", resposta.data || [], estado.tabelas.extrato);
            },
        });
        estado.tabelas.extrato = r.tabela;
        estado.ordenacao.extrato = r.ordenacao;
        r.tabela.on("draw", () => { descrever(r.tabela.page.info().recordsDisplay, "extrato"); atualizarSelecao(); });
        r.tabela.on("select deselect", atualizarSelecao);
    } else {
        const r = criarGradeLancamentos({
            container: "#grade_lancamentos", colunas, getFiltros: () => filtros("lancamentos"),
            aoCarregar: (resposta) => { estado.lancamentos = new Map((resposta.data || []).map((l) => [Number(l.codigo), l])); },
        });
        estado.tabelas.lancamentos = r.tabela;
        estado.ordenacao.lancamentos = r.ordenacao;
        r.tabela.on("draw", () => { descrever(r.tabela.page.info().recordsDisplay, "lancamentos"); atualizarSelecao(); });
        r.tabela.on("select deselect", atualizarSelecao);
    }
    if ($("#filtro_conta").val()) estado.tabelas[aba].ajax.reload();
}

/** Depois de gravar: recarrega a aba (mantendo a página) e as contas (pendências e Open Finance). */
export async function aposGravar() {
    const t = estado.tabelas[estado.aba];
    if (t) { t.column(0).checkboxes.deselectAll(); t.ajax.reload(null, false); }
    await carregarContas($("#filtro_conta").val());
}

function criarAvancados() {
    const definir = (aba, tela, catalogo, nomeSingular, nomePlural) => criarFiltroAvancado({
        tela, catalogo, nomeSingular, nomePlural,
        painel: `#painel_filtro_avancado_${aba}`, botao: `#btnFiltroAvancado_${aba}`, menuSalvos: `#menu_filtros_salvos_${aba}`, etiquetas: `#etiquetas_filtro_avancado_${aba}`,
        contar: (definicao) => {
            const p = { ...filtrosRapidos(aba), avancado: JSON.stringify(definicao), somente_total: 1 };
            Object.keys(p).forEach((k) => p[k] === "" && delete p[k]);
            return api_get(`/conciliacao_bancaria/${aba}`, p).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: () => { if (estado.aba === aba) recarregar(); },
    });
    estado.avancado.extrato = definir("extrato", "conciliacao_extrato", "/conciliacao_bancaria/extrato/filtros", "linha", "linhas");
    estado.avancado.lancamentos = definir("lancamentos", "conciliacao_lancamentos", "/conciliacao_bancaria/lancamentos/filtros", "lançamento", "lançamentos");
}

/** Importação do OFX: a conta vem do arquivo; se não identificar, pede a conta e manda de novo. */
async function importar(arquivo, contaEscolhida = "") {
    const conteudo = await new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => {
            // OFX costuma vir em Windows-1252: relê nessa codificação quando o cabeçalho diz
            const texto = String(leitor.result || "");
            if (/CHARSET:\s*(1252|CP1252|ISO-8859-1)/i.test(texto.slice(0, 600))) {
                const l2 = new FileReader();
                l2.onload = () => resolve(String(l2.result || ""));
                l2.onerror = reject;
                l2.readAsText(arquivo, "windows-1252");
            } else resolve(texto);
        };
        leitor.onerror = reject;
        leitor.readAsText(arquivo, "utf-8");
    });
    const r = await api_requisicao("POST", "/conciliacao_bancaria/importar_ofx", { conteudo, arquivo: arquivo.name, conta: contaEscolhida || undefined });
    if (!r.ok) {
        if (r.status === 422 && r.dados && r.dados.precisa_conta) {
            const opcoes = Object.fromEntries(estado.contas.map((c) => [c.codigo, c.nome]));
            const escolha = await Swal.fire({
                icon: "question", title: "De qual conta é este extrato?", html: `<p class="text-left small">${escapar(r.mensagem)}</p>`,
                input: "select", inputOptions: opcoes, inputValue: $("#filtro_conta").val(), showCancelButton: true, confirmButtonText: "Importar nesta conta", cancelButtonText: "Cancelar",
            });
            if (escolha.isConfirmed && escolha.value) return importar(arquivo, escolha.value);
            return;
        }
        return avisarErroApi(r, "Não foi possível importar o arquivo");
    }
    await Swal.fire({ icon: r.dados.novas ? "success" : "info", title: r.dados.novas ? "Extrato importado" : "Nada novo no arquivo", text: r.dados.message });
    await carregarContas(r.dados.conta.codigo);
    $("#filtro_conta").val(String(r.dados.conta.codigo));
    if (r.dados.inicio) { $("#filtro_data_inicial").val(r.dados.inicio); $("#filtro_data_final").val(r.dados.fim); }
    $("#filtro_situacao").val("pendentes");
    if (estado.aba !== "extrato") trocarAba("extrato"); else recarregar();
}

/** Depois de mudar uma regra: recalcula as sugestões das linhas pendentes no período e recarrega. */
export async function recalcularSugestoes() {
    const f = filtrosRapidos("extrato");
    if (!f.conta) return;
    await api_requisicao("POST", "/conciliacao_bancaria/sugestoes", { conta: f.conta, data_inicial: f.data_inicial, data_final: f.data_final });
    recarregar(true);
}

/** Atalho da aba Saldos: abre a aba Extrato ou Lançamentos no dia e na situação. */
function irPara(aba, { data, situacao }) {
    $("#filtro_data_inicial").val(data); $("#filtro_data_final").val(data); $("#filtro_texto").val("");
    if (aba === "extrato") $("#filtro_situacao").val(situacao || "pendentes");
    else $("#filtro_situacao_lanc").val(situacao || "todos");
    trocarAba(aba);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

/** Links do Log de usuário (financial/conciliations?linha=55 / ?lancamento=900 / ?regra=3 / ?saldo=7). */
async function abrirPeloLink() {
    const p = new URLSearchParams(location.search);
    if (p.get("saldo")) {
        const r = await api_requisicao("GET", `/conciliacao_bancaria/saldos/informados/${Number(p.get("saldo"))}`);
        if (!r.ok) return avisarErroApi(r, "Saldo informado");
        $("#filtro_conta").val(String(r.dados.conta.codigo));
        $("#filtro_data_inicial").val(somaDias(r.dados.data, -15)); $("#filtro_data_final").val(somaDias(r.dados.data, 15) > hoje() ? hoje() : somaDias(r.dados.data, 15));
        return trocarAba("saldos");
    }
    if (p.get("regra")) return abrirRegras({ editar: Number(p.get("regra")), aoMudar: recalcularSugestoes });
    if (p.get("linha")) {
        const r = await api_requisicao("GET", `/conciliacao_bancaria/extrato/linhas/${Number(p.get("linha"))}`);
        if (!r.ok) return avisarErroApi(r, "Linha do extrato");
        $("#filtro_conta").val(String(r.dados.conta.codigo));
        $("#filtro_data_inicial").val(somaDias(r.dados.data, -3)); $("#filtro_data_final").val(somaDias(r.dados.data, 3));
        $("#filtro_situacao").val(r.dados.situacao === "conciliada" ? "conciliadas" : r.dados.situacao === "ignorada" ? "ignoradas" : "pendentes");
        if (estado.aba !== "extrato") trocarAba("extrato"); else recarregar();
        return abrirLinha(r.dados);
    }
    if (p.get("lancamento")) {
        const r = await api_requisicao("GET", `/conciliacao_bancaria/lancamentos/${Number(p.get("lancamento"))}`);
        if (!r.ok) return avisarErroApi(r, "Lançamento");
        $("#filtro_conta").val(String(r.dados.conta.codigo));
        $("#filtro_texto").val(String(r.dados.codigo));
        $("#filtro_situacao_lanc").val("todos");
        $("#filtro_data_inicial").val(""); $("#filtro_data_final").val("");
        trocarAba("lancamentos");
    }
}

$(async function () {
    const salvos = { ...PADRAO(), ...(ler(CHAVE_FILTROS) || {}) };
    $("#filtro_data_inicial").val(salvos.data_inicial); $("#filtro_data_final").val(salvos.data_final);
    $("#filtro_texto").val(salvos.texto || ""); $("#filtro_situacao").val(salvos.situacao || "pendentes");
    $("#filtro_situacao_lanc").val(salvos.situacao_lanc || "pendentes"); $("#filtro_tipo").val(salvos.tipo || "");
    $("#filtro_comparar").val(salvos.comparar || "conciliado"); $("#filtro_so_diferenca").val(salvos.so_diferenca || "");
    $("#data_conciliacao").val(hoje());
    criarAvancados();
    const av = ler(CHAVE_AVANCADO) || {};
    estado.saldos = criarAbaSaldos({ contaAtual, filtros: () => filtrosRapidos("saldos"), irPara });
    const [ec, el, es] = await Promise.all([
        carregarColunasGrid("conciliacao_extrato"), carregarColunasGrid("conciliacao_lancamentos"), carregarColunasGrid("conciliacao_saldos"),
        estado.avancado.extrato.restaurar(av.extrato || null), estado.avancado.lancamentos.restaurar(av.lancamentos || null), carregarContas(salvos.conta),
    ]);
    estado.colunas.extrato = ec;
    estado.colunas.lancamentos = el;
    estado.colunas.saldos = es;
    ligarAcoes({ estado, recarregar: aposGravar, recalcular: recalcularSugestoes, contaAtual });
    const link = new URLSearchParams(location.search);
    trocarAba(link.get("lancamento") ? "lancamentos" : link.get("saldo") ? "saldos" : salvos.aba);
    abrirPeloLink();

    $(document).on("conc:selecao", atualizarSelecao);
    $(".conc-abas").on("click", ".nav-link", function (e) { e.preventDefault(); trocarAba($(this).data("aba")); });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 350); });
    $("#filtro_conta, #filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_situacao_lanc, #filtro_tipo, #filtro_comparar, #filtro_so_diferenca").on("change", () => recarregar());
    $("#btnLimparFiltros").on("click", () => {
        const p = PADRAO();
        if (estado.avancado[estado.aba]) estado.avancado[estado.aba].limpar();
        $("#filtro_comparar").val(p.comparar); $("#filtro_so_diferenca").val(p.so_diferenca);
        $("#filtro_data_inicial").val(p.data_inicial); $("#filtro_data_final").val(p.data_final); $("#filtro_texto").val("");
        $("#filtro_situacao").val(p.situacao); $("#filtro_situacao_lanc").val(p.situacao_lanc); $("#filtro_tipo").val("");
        recarregar();
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({
        tela: TELA_COLUNAS[estado.aba], estado: estado.colunas[estado.aba],
        aoAplicar: () => montarGrade(estado.aba),
    }));

    $("#btnImportarOfx").on("click", () => $("#arquivo_ofx").val("").trigger("click"));
    $("#arquivo_ofx").on("change", function () { if (this.files && this.files[0]) importar(this.files[0]); });

    $("#btnSincronizar").on("click", async () => {
        const c = contaAtual();
        if (!c) return;
        const r = await api_requisicao("POST", "/conciliacao_bancaria/open_finance/sincronizar", { conta: c.codigo });
        if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar");
        toastr.info(r.dados.message, "Open Finance");
        // Acompanha a situação da conta até terminar (o sino também avisa)
        for (let i = 0; i < 40; i++) {
            await new Promise((ok) => setTimeout(ok, 1500));
            await carregarContas(c.codigo);
            desenharBarra(estado.ultimaResposta);
            const atual = contaAtual();
            if (!atual || atual.of_situacao !== "P") break;
        }
        const fim = contaAtual();
        if (fim && fim.of_situacao === "E") Swal.fire({ icon: "error", title: "Open Finance", text: fim.of_mensagem || "A sincronização falhou." });
        else if (fim) toastr.success(fim.of_mensagem || "Sincronização concluída.", "Open Finance");
        recarregar(true);
    });

    $("#btnRegras").on("click", () => abrirRegras({ aoMudar: recalcularSugestoes }));

    $("#btnRecalcular").on("click", async () => {
        const f = filtrosRapidos("extrato");
        const r = await api_requisicao("POST", "/conciliacao_bancaria/sugestoes", { conta: f.conta, data_inicial: f.data_inicial, data_final: f.data_final });
        if (!r.ok) return avisarErroApi(r, "Não foi possível atualizar as sugestões");
        toastr.success(`${r.dados.sugeridas || 0} linha(s) com sugestão.`, "Sugestões atualizadas");
        recarregar(true);
    });

    $("#btnConfirmarSelecionadas").on("click", () => {
        const ids = estado.tabelas.extrato.column(0).checkboxes.selected().toArray().map(Number);
        const linhas = ids.map((i) => estado.linhas.get(i)).filter((l) => l && l.sugestao && l.situacao !== "conciliada" && l.situacao !== "ignorada");
        confirmarLinhas(linhas);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const aba = estado.aba;
        if (aba === "saldos") {
            const f = filtrosRapidos("saldos");
            const extras = { aba, colunas: (estado.colunas.saldos.atuais || []).join(",") };
            const url = `${window.base_url || ""}/financial/conciliations/exportar/${$(this).data("formato")}?${new URLSearchParams({ ...f, ...extras })}`;
            return abrirExportacao({ url, formato: $(this).data("formato"), tabela: estado.saldos.tabela(), titulo: "Conciliação bancária - saldos" });
        }
        const t = estado.tabelas[aba];
        const [coluna, direcao] = (t && t.order()[0]) || [1, "asc"];
        const f = filtros(aba);
        const extras = { aba, colunas: (estado.colunas[aba].atuais || []).join(","), ordem: estado.ordenacao[aba][coluna] || "data", direcao };
        if (f.avancado) extras.avancado_texto = estado.avancado[aba].descricao();
        const url = `${window.base_url || ""}/financial/conciliations/exportar/${$(this).data("formato")}?${new URLSearchParams({ ...f, ...extras })}`;
        abrirExportacao({ url, formato: $(this).data("formato"), tabela: t, titulo: `Conciliação bancária - ${aba === "extrato" ? "extrato" : "lançamentos"}` });
    });
});
