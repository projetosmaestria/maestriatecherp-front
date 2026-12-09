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
import { criarPrevias } from "./utils/previa.js";

/*
 * Financeiro > Conciliação bancária: abas Extrato do banco (OFX e Open Finance), Lançamentos da conta e Saldos (banco x
 * sistema dia a dia, utils/saldos.js, sem filtro avançado), sempre por conta
 * e período. Clique na linha (ou no cartão, no celular) abre a prévia do registro (utils/previa.js); duplo clique ou Enter abre
 * o detalhe. As sugestões vêm prontas da API (gravadas na linha); a confirmação em lote é tudo ou nada. Links do Log de
 * usuário: ?linha=, ?lancamento=, ?regra=, ?saldo=.
 * Continuar de onde parou: filtros, aba e conta ficam no localStorage por empresa e usuário (data-chave-filtros da .tela),
 * e cada conta guarda o próprio período, situação e página do extrato ("conciliacao_por_conta"). Conta sem nada guardado
 * abre no período das linhas pendentes (pendentes_periodo da API); depois de sincronizar o Open Finance, o período passa
 * a cobrir o que foi trazido (of_periodo) — as linhas já ficam gravadas no banco, então a mesma busca lista tudo de novo.
 */

const CHAVE_FILTROS = "conciliacao_filtros";
const CHAVE_AVANCADO = "conciliacao_filtro_avancado";
const CHAVE_POR_CONTA = "conciliacao_por_conta";
const hoje = () => new Date().toLocaleDateString("en-CA");
const somaDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
const PADRAO = () => ({ aba: "lancamentos", situacao: "pendentes", situacao_lanc: "pendentes", tipo: "", texto: "", comparar: "conciliado", so_diferenca: "", data_inicial: somaDias(hoje(), -30), data_final: hoje() });
const ABAS = ["extrato", "lancamentos", "saldos"];
const TELA_COLUNAS = { extrato: "conciliacao_extrato", lancamentos: "conciliacao_lancamentos", saldos: "conciliacao_saldos" };

const estado = {
    aba: "lancamentos", contas: [], openFinance: {}, ultimaResposta: null,
    tabelas: { extrato: null, lancamentos: null }, ordenacao: { extrato: {}, lancamentos: {} }, colunas: {}, avancado: {},
};
window._conciliacao = estado;

// Guardados por empresa e usuário no localStorage (valem em outra aba e em outro dia); o sessionStorage antigo é lido uma vez
const chaveUsuario = () => document.querySelector(".tela")?.getAttribute("data-chave-filtros") || "";
function guardar(chave, valor) { try { localStorage.setItem(`${chave}:${chaveUsuario()}`, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } }
function ler(chave) {
    try { return JSON.parse(localStorage.getItem(`${chave}:${chaveUsuario()}`) || sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

/** Período, situação e página guardados de cada conta. */
const porConta = () => ler(CHAVE_POR_CONTA) || {};
function guardarDaConta(conta, dados) {
    if (!conta) return;
    const todos = porConta();
    todos[conta] = { ...(todos[conta] || {}), ...dados };
    guardar(CHAVE_POR_CONTA, todos);
}

/**
 * Período e situação da conta ao abrir: os que ela tinha (continuar de onde parou); senão o período das linhas pendentes
 * (da primeira até hoje); senão o da última sincronização do Open Finance; senão os últimos 30 dias.
 */
function aplicarFiltrosDaConta(codigo, { ignorarGuardados = false } = {}) {
    const g = ignorarGuardados ? null : porConta()[codigo];
    const c = estado.contas.find((x) => String(x.codigo) === String(codigo)) || {};
    if (g && g.data_inicial !== undefined) {
        $("#filtro_data_inicial").val(g.data_inicial || ""); $("#filtro_data_final").val(g.data_final || "");
        if (g.situacao) $("#filtro_situacao").val(g.situacao);
        if (g.situacao_lanc) $("#filtro_situacao_lanc").val(g.situacao_lanc);
        estado.paginaRestaurar = Number(g.pagina) || 0;
        return;
    }
    const p = PADRAO();
    const pend = c.pendentes_periodo;
    const sinc = c.of_periodo;
    const inicio = pend && pend.desde ? pend.desde : sinc && sinc.inicio ? sinc.inicio : p.data_inicial;
    const fimDados = [pend && pend.ate, sinc && sinc.fim, p.data_final].filter(Boolean).sort().pop();
    $("#filtro_data_inicial").val(inicio); $("#filtro_data_final").val(fimDados);
    $("#filtro_situacao").val(p.situacao);
    estado.paginaRestaurar = 0;
}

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
    const f = filtrosRapidos("extrato");
    guardarDaConta(f.conta, { data_inicial: f.data_inicial, data_final: f.data_final, situacao: f.situacao, situacao_lanc: $("#filtro_situacao_lanc").val() });
    guardar(CHAVE_AVANCADO, { extrato: estado.avancado.extrato && estado.avancado.extrato.estado(), lancamentos: estado.avancado.lancamentos && estado.avancado.lancamentos.estado() });
}

export function recarregar(manterPagina = false, { restaurarPagina = false } = {}) {
    // Filtro mudado pelo usuário: começa da primeira página (a página guardada só volta ao abrir a conta)
    if (!manterPagina && !restaurarPagina) estado.paginaRestaurar = 0;
    salvarFiltros();
    if (!$("#filtro_conta").val()) return;
    if (estado.aba === "saldos") { estado.saldos.recarregar(); return; }
    const t = estado.tabelas[estado.aba];
    if (t) t.ajax.reload(null, !manterPagina);
}

function trocarAba(aba) {
    estado.aba = ABAS.includes(aba) ? aba : "lancamentos";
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
    // Prévia do registro (utils/previa.js): uma por aba; trocar de aba fecha a da outra
    if (estado.previas) estado.previas.aba(estado.aba);
}

/** "hoje às 16:30" / "amanhã às 00:00" / "em 15/11 às 08:00" a partir do ISO com fuso que a API devolve. */
function horaLiberada(iso) {
    const quando = new Date(iso);
    if (isNaN(quando)) return "";
    const dia = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    const hora = quando.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    const agora = new Date();
    const amanha = new Date(agora.getTime() + 24 * 60 * 60 * 1000);
    if (dia(quando) === dia(agora)) return `hoje às ${hora}`;
    if (dia(quando) === dia(amanha)) return `amanhã às ${hora}`;
    return `em ${quando.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" })} às ${hora}`;
}

/** Saldos (banco x conciliado no Maestria ERP) e Open Finance da conta escolhida. */
function desenharBarra(resposta) {
    const s = resposta && resposta.saldos;
    const c = contaAtual();
    if (!s) { $("#barra_saldos").html(""); }
    else {
        const dif = s.diferenca;
        const classe = dif === null ? "" : Math.abs(dif) < 0.005 ? "boa" : "ruim";
        $("#barra_saldos").html(`
            <span>Saldo do banco${s.data_banco ? ` em ${dataBr(s.data_banco)}` : ""}: <strong>${s.banco === null ? "—" : moeda(s.banco)}</strong></span>
            <span>Conciliado no Maestria ERP${s.data_referencia ? ` até ${dataBr(s.data_referencia)}` : ""}: <strong>${moeda(s.conciliado_sax)}</strong></span>
            <span class="conc-diferenca ${classe}">Diferença: <strong>${dif === null ? "—" : moeda(dif)}</strong> ${classe === "ruim" ? '<i class="fas fa-exclamation-triangle text-warning" title="Ainda há linhas do extrato sem conciliar ou lançamentos conciliados que não estão no banco"></i>' : classe === "boa" ? '<i class="fas fa-check-circle text-success"></i>' : ""}</span>
            ${Math.abs(s.divergencia_gravado || 0) >= 0.01 ? `<span class="small text-muted" title="O saldo conciliado gravado na conta (usado pelo desktop) difere da soma dos lançamentos conciliados. A correção dessa conta é feita à parte."><i class="fas fa-info-circle"></i> saldo conciliado gravado na conta difere da soma em ${moeda(s.divergencia_gravado)}</span>` : ""}`);
    }
    if (!c || Number(c.open_finance) !== 1) {
        $("#barra_open_finance").html(c ? '<i class="fas fa-plug mr-1"></i>Open Finance não habilitado nesta conta (Financeiro &gt; Contas movimento). Use "Importar OFX".' : "");
        $("#btnSincronizar").prop("disabled", !c || Number(c.open_finance) !== 1);
        return;
    }
    // Só a sincronização automática da API busca o extrato na TecnoSpeed (04:00, 10:00 e 14:00): o botão "Sincronizar" traz
    // o que ela já gravou, sem chamar o banco; a barra mostra a próxima automática (of_proxima_automatica)
    $("#btnSincronizar").prop("disabled", c.of_situacao === "P");
    const proxima = c.of_proxima_automatica ? horaLiberada(c.of_proxima_automatica) : "";
    const sit = { O: '<i class="fas fa-check-circle text-success mr-1"></i>', E: '<i class="fas fa-exclamation-circle text-danger mr-1"></i>', P: '<span class="spinner-border spinner-border-sm mr-1"></span>' }[c.of_situacao] || '<i class="fas fa-plug mr-1"></i>';
    const venc = c.of_consentimento_ate;
    const vencendo = venc && venc <= somaDias(hoje(), 15);
    $("#barra_open_finance").html(`${sit}Open Finance: ${c.of_ultima_sinc ? `sincronizado em ${dataBr(c.of_ultima_sinc)}` : "ainda não sincronizado"}${c.of_mensagem ? ` · ${escapar(c.of_mensagem)}` : ""}${venc ? ` · <span class="${vencendo ? "text-danger font-weight-bold" : ""}">consentimento até ${dataBr(venc)}</span>` : ""}`
        + (proxima ? ` · <span class="text-muted" title="O Maestria ERP busca o extrato no banco automaticamente às 04:00, 10:00 e 14:00. O botão Sincronizar traz o que a última busca automática gravou."><i class="fas fa-clock mr-1"></i>próxima sincronização automática ${proxima}</span>` : ""));
}

export async function carregarContas(selecionada) {
    const r = await api_requisicao("GET", "/conciliacao_bancaria/contas");
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as contas"); return; }
    estado.contas = r.dados.contas || [];
    estado.openFinance = r.dados.open_finance || {};
    // Para o título novo: empresas liberadas (com o nome) e se o cliente tem o módulo de projetos
    estado.empresas = r.dados.empresas || [];
    estado.projetos = !!r.dados.projetos;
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
    // Lançamentos conciliados: saldo da conta antes do período e no fim dele (a coluna Saldo acumula a partir dele)
    const s = estado.saldoLanc;
    if (aba === "lancamentos" && f.situacao === "conciliados" && s && s.saldo_inicial !== undefined) {
        const valor = (v) => `<strong class="${v < 0 ? "text-danger" : ""}">${moeda(v)}</strong>`;
        const dica = (t) => escapar(`${t} — soma dos lançamentos conciliados da conta (entradas menos saídas), pela data da conciliação`);
        $("#resumo_filtros").append(`<div class="conc-saldo-lanc">
            <span title="${dica(s.data_saldo_inicial ? `Saldo antes de ${dataBr(s.data_saldo_inicial)}` : "Sem data inicial: o saldo começa do zero")}">Saldo inicial da conta: ${valor(s.saldo_inicial)}</span>
            <span title="${dica(f.data_final ? `Saldo em ${dataBr(f.data_final)}` : "Saldo no fim do período")}">Saldo final: ${valor(s.saldo_final)}</span></div>`);
    }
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
        $("#btnNovoSelecionadas").prop("disabled", !pend.length).html(`<i class="fas fa-plus mr-1"></i> Criar títulos${pend.length ? ` (${pend.length})` : ""}`);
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
        r.tabela.on("draw", () => {
            const info = r.tabela.page.info();
            // Volta à página em que o usuário parou nesta conta (uma vez, ao abrir a conta). O primeiro desenho, ainda sem
            // dados, não conta nem regrava a página guardada
            if (estado.paginaRestaurar > 0) {
                if (!info.recordsDisplay) { descrever(info.recordsDisplay, "extrato"); atualizarSelecao(); return; }
                const pagina = Math.min(estado.paginaRestaurar, info.pages - 1);
                estado.paginaRestaurar = 0;
                if (pagina > info.page) { r.tabela.page(pagina).draw("page"); return; }
            }
            guardarDaConta(String($("#filtro_conta").val() || ""), { pagina: info.page });
            descrever(info.recordsDisplay, "extrato"); atualizarSelecao();
        });
        r.tabela.on("select deselect", atualizarSelecao);
    } else {
        const r = criarGradeLancamentos({
            container: "#grade_lancamentos", colunas, getFiltros: () => filtros("lancamentos"),
            aoCarregar: (resposta) => {
                estado.lancamentos = new Map((resposta.data || []).map((l) => [Number(l.codigo), l]));
                estado.saldoLanc = resposta.saldo_inicial !== undefined ? { saldo_inicial: resposta.saldo_inicial, saldo_final: resposta.saldo_final, data_saldo_inicial: resposta.data_saldo_inicial } : null;
            },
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
    if (estado.previas) estado.previas.atualizar();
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
    const guardados = ler(CHAVE_FILTROS);
    const salvos = { ...PADRAO(), ...(guardados || {}) };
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
    estado.previas = criarPrevias(estado);
    const link = new URLSearchParams(location.search);
    // Continuar de onde parou: sem filtros guardados (primeira vez) a conta abre no período das pendências; com eles, volta
    // também à página do extrato em que o usuário estava
    const contaInicial = String($("#filtro_conta").val() || "");
    if (!link.toString()) {
        if (!guardados) aplicarFiltrosDaConta(contaInicial);
        else estado.paginaRestaurar = Number((porConta()[contaInicial] || {}).pagina) || 0;
    }
    trocarAba(link.get("lancamento") ? "lancamentos" : link.get("saldo") ? "saldos" : salvos.aba);
    abrirPeloLink();

    $(document).on("conc:selecao", atualizarSelecao);
    // A caixa de seleção da linha (e o "marcar todos") nem sempre dispara select/deselect da grade: confere a seleção
    // depois de cada clique para a contagem e os botões da barra (Confirmar, Criar títulos, Ignorar...) acompanharem
    $(document).on("change", "#grade_extrato input[type=checkbox], #grade_lancamentos input[type=checkbox]", () => setTimeout(atualizarSelecao, 0));
    $(".conc-abas").on("click", ".nav-link", function (e) { e.preventDefault(); trocarAba($(this).data("aba")); });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(() => recarregar(), 350); });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_situacao, #filtro_situacao_lanc, #filtro_tipo, #filtro_comparar, #filtro_so_diferenca").on("change", () => recarregar());
    // Outra conta: abre no período, situação e página em que o usuário parou nela (ou no período das pendências)
    $("#filtro_conta").on("change", () => {
        aplicarFiltrosDaConta(String($("#filtro_conta").val() || ""));
        recarregar(false, { restaurarPagina: true });
    });
    $("#btnLimparFiltros").on("click", () => {
        const p = PADRAO();
        if (estado.avancado[estado.aba]) estado.avancado[estado.aba].limpar();
        $("#filtro_comparar").val(p.comparar); $("#filtro_so_diferenca").val(p.so_diferenca);
        $("#filtro_texto").val(""); $("#filtro_situacao_lanc").val(p.situacao_lanc); $("#filtro_tipo").val("");
        // Período padrão da conta: o das linhas pendentes (ou da última sincronização), senão os últimos 30 dias
        aplicarFiltrosDaConta(String($("#filtro_conta").val() || ""), { ignorarGuardados: true });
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
        // Não busca no banco: traz o extrato que a sincronização automática da API já gravou (a TecnoSpeed só é chamada
        // pela rotina automática). Trava o botão no clique para não repetir o pedido enquanto a API responde.
        $("#btnSincronizar").prop("disabled", true);
        const r = await api_requisicao("POST", "/conciliacao_bancaria/open_finance/sincronizar", { conta: c.codigo });
        await carregarContas(c.codigo);
        desenharBarra(estado.ultimaResposta);
        // 409: a sincronização automática ainda não trouxe o extrato da conta (a mensagem traz a próxima)
        if (!r.ok) {
            if (r.status === 409) return Swal.fire({ icon: "info", title: "Extrato ainda não sincronizado", text: r.mensagem });
            return avisarErroApi(r, "Não foi possível sincronizar");
        }
        const fim = contaAtual();
        if (fim && fim.of_situacao === "E") Swal.fire({ icon: "warning", title: "Open Finance", text: r.dados.message });
        else toastr.success(r.dados.message, "Open Finance");
        // O período passa a cobrir o que a sincronização automática trouxe (e as pendências mais antigas), em "pendentes"
        const periodo = r.dados.periodo || (fim && fim.of_periodo);
        if (periodo) {
            const pend = fim && fim.pendentes_periodo;
            const inicio = [periodo.inicio, pend && pend.desde, $("#filtro_data_inicial").val()].filter(Boolean).sort()[0];
            const final = [periodo.fim, pend && pend.ate, $("#filtro_data_final").val()].filter(Boolean).sort().pop();
            $("#filtro_data_inicial").val(inicio); $("#filtro_data_final").val(final);
            $("#filtro_situacao").val("pendentes");
            if (estado.aba !== "extrato") trocarAba("extrato"); else recarregar();
            return;
        }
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

    // Reprocessar extrato: identifica de novo todas as linhas pendentes da conta, de qualquer data (a sincronização e a abertura da conta só procuram os
    // pares no período): as já conciliadas fora daqui passam a Conciliadas e as sugestões são refeitas
    $("#btnReprocessar").on("click", async function () {
        const f = filtrosRapidos("extrato");
        if (!f.conta) return toastr.warning("Escolha a conta.", "Reprocessar extrato");
        const confirma = await Swal.fire({
            icon: "question",
            title: "Reprocessar o extrato da conta?",
            html: `<p class="text-left mb-2">Identifica de novo <b>todas as linhas pendentes</b> já importadas na conta (OFX e Open Finance), de qualquer data, sem buscar no banco:</p>
                <ul class="text-left small mb-2">
                    <li>a linha cujo lançamento já foi conciliado (no desktop, na conciliação de cartões ou aqui) passa para <b>Conciliadas</b>;</li>
                    <li>as sugestões automáticas são apagadas e calculadas de novo (lançamento, título em aberto e regra de texto).</li>
                </ul>
                <p class="text-left small text-muted mb-0">Nenhuma linha é apagada nem buscada de novo no banco. As sugestões que você escolheu, as linhas conciliadas e as ignoradas ficam como estão.</p>`,
            showCancelButton: true, confirmButtonText: "Reprocessar", cancelButtonText: "Cancelar",
        });
        if (!confirma.isConfirmed) return;
        const $b = $(this);
        const html = $b.html();
        $b.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Reprocessando...');
        try {
            const r = await api_requisicao("POST", "/conciliacao_bancaria/reprocessar", { conta: f.conta });
            if (!r.ok) return avisarErroApi(r, "Não foi possível reprocessar o extrato");
            await Swal.fire({ icon: r.dados.ja_conciliadas || r.dados.sugeridas ? "success" : "info", title: "Extrato reprocessado", text: r.dados.message });
            await carregarContas(r.dados.conta.codigo);
            $("#filtro_conta").val(String(r.dados.conta.codigo));
            // A lista passa a mostrar o período inteiro das pendentes
            if (r.dados.inicio) { $("#filtro_data_inicial").val(r.dados.inicio); $("#filtro_data_final").val(r.dados.fim); }
            $("#filtro_situacao").val("pendentes");
            recarregar(true);
        } finally {
            $b.prop("disabled", false).html(html);
        }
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
