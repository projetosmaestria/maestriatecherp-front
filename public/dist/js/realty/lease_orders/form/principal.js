import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarLocacao, nomeLocatario } from "../../../helpers/buscas/locacao.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { SITUACOES } from "../utils/listagem.js";
import {
    tabelaParcelas, tabelaDecimos, tabelaExtras, tabelaFaturloja, calcularTotais,
    itensMenu, ligarAcoesOrdem, configurarAcoes, avisoDesktop,
} from "../utils/acoes.js";

/*
 * Cadastro da ordem de faturamento de aluguel (criar, editar e visualizar), como u_cadastroordenslocacoes.pas:
 *   - empresa, mês de referência (na inclusão sugere o próximo mês; ao mudar, preenche os vencimentos do mês e a
 *     descrição "Mês/AAAA"), descrição e o que considerar (parcelas, extras, faturamento de loja, 13º);
 *   - locações do filtro (busca de locação compartilhada, 449.01), com aviso — sem bloquear — quando a locação já
 *     está em outra ordem do mesmo período;
 *   - "Filtrar" (POST /ordem_locacao/filtrar, não grava nada): traz os itens em aberto do período; cada item pode ser
 *     tirado da ordem; mudar empresa, vencimentos, tipo de recebimento, locações ou marcar um tipo depois de filtrar
 *     obriga a filtrar de novo antes de salvar;
 *   - dados para os títulos: tipo de recebimento (obrigatório quando a empresa não usa o tipo da parcela), plano
 *     financeiro e vencimento dos extras/faturamento de loja (obrigatório quando houver esses itens);
 *   - na alteração os vencimentos ficam bloqueados; faturada ou cancelada abre só para consultar; em prévia, mudar os
 *     itens apaga a prévia (a API avisa). Prévia e faturamento definitivo pelo Mais ações (fase 2); estornos e ajustes da ordem faturada também (02/12/2026).
 * A API confere tudo de novo (422 com a lista dos problemas, 409 para ordem faturada).
 */

const TIPOS = {
    parcelas: { considerar: "#considerar_parcelas", tabela: tabelaParcelas },
    decimos: { considerar: "#decimo_terceiro", tabela: tabelaDecimos },
    extras: { considerar: "#considerar_extras", tabela: tabelaExtras },
    faturloja: { considerar: "#considerar_faturloja", tabela: tabelaFaturloja },
};
const NOMES_MES = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

let modo = "create";
let alterado = false;
let registro = null;
let opcoes = { empresas: [], tipos: [] };
let locacoes = [];
let itens = { parcelas: [], decimos: [], extras: [], faturloja: [] };
// Filtro já aplicado: assinatura (empresa, vencimentos, tipo, locações) e os tipos que estavam marcados
let filtroAplicado = null;
let tiposFiltrados = new Set();
let descricaoAutomatica = "";

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const marcado = (tipo) => $(TIPOS[tipo].considerar).is(":checked");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

/** "2026-11" -> "2026-11-01" / "2026-11-30". */
function diaDoMes(mes, ultimo) {
    if (!/^\d{4}-\d{2}$/.test(mes || "")) return "";
    if (!ultimo) return `${mes}-01`;
    const [ano, m] = mes.split("-").map(Number);
    return `${mes}-${String(new Date(ano, m, 0).getDate()).padStart(2, "0")}`;
}

/** Próximo mês ("AAAA-MM"), como o desktop sugere na inclusão. */
function proximoMes() {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const descricaoDoMes = (mes) => { const [ano, m] = String(mes || "").split("-").map(Number); return ano && m ? `${NOMES_MES[m]}/${ano}` : ""; };
const empresaAtual = () => opcoes.empresas.find((e) => String(e.filial) === String($("#filial").val())) || null;
/** A empresa usa o tipo de recebimento da parcela nos títulos (parâmetro CONSIDERAR_TIPRECE_PARCELAS = S). */
const usaTipoDaParcela = () => { const e = empresaAtual(); return !!e && String(e.considerar_tiprece_parcelas || "").toUpperCase() === "S"; };

function assinaturaFiltro() {
    return JSON.stringify([
        $("#filial").val() || "", $("#vencimento_inicial").val() || "", $("#vencimento_final").val() || "",
        $("#tipo_recebimento_filtro").val() || "", locacoes.map((l) => Number(l.locacao)).sort((a, b) => a - b),
    ]);
}

/** Precisa filtrar de novo: mudou empresa/período/tipo/locações, ou marcou um tipo que não estava no filtro. */
function precisaFiltrar() {
    if (filtroAplicado === null) return true;
    if (filtroAplicado !== assinaturaFiltro()) return true;
    return Object.keys(TIPOS).some((t) => marcado(t) && !tiposFiltrados.has(t));
}

function desenharAlertaFiltro() {
    if (leitura()) return;
    const mostrar = filtroAplicado !== null && precisaFiltrar();
    $("#alerta_filtro").toggleClass("d-none", !mostrar)
        .html(mostrar ? '<i class="fas fa-exclamation-triangle mr-1"></i>A empresa, o período, as locações ou o que considerar mudou depois do filtro: use "Filtrar" de novo antes de salvar.' : "");
}

/* ---------- Opções (empresas e tipos de recebimento) ---------- */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/ordem_locacao/opcoes");
    const d = r.ok && r.dados ? r.dados : {};
    opcoes = {
        filial_inicial: Number(d.filial_inicial) || 0,
        empresas: Array.isArray(d.empresas) ? d.empresas : [],
        tipos: Array.isArray(d.tipos_recebimento) ? d.tipos_recebimento : [],
    };
    opcoes.empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    opcoes.tipos.forEach((t) => {
        // Filial e tipo: o mesmo nome de tipo pode existir em mais de uma filial
        const texto = t.texto || `${t.filial !== undefined ? `Filial ${t.filial} · ` : ""}${t.codigo} - ${t.nome || t.descricao || ""}`;
        $("#tipo_recebimento_filtro").append(new Option(texto, t.codigo));
        $("#tipo_recebimento").append(new Option(texto, t.codigo));
    });
    if (!r.ok && r.status !== 0) avisarErroApi(r, "Não foi possível carregar as empresas e os tipos de recebimento");
}

/** Garante que o valor gravado apareça no select, mesmo inativo ou de empresa não listada. */
function garantirOpcao(seletor, valor, texto) {
    if (!valor || Number(valor) === 0) return;
    if (!$(seletor).find("option").filter((_, o) => o.value === String(valor)).length) $(seletor).append(new Option(texto || String(valor), valor));
    $(seletor).val(String(valor));
}

/** Empresa escolhida: obrigatoriedade do tipo de recebimento e aviso dos serviços de faturamento. */
function desenharEmpresa() {
    const usaParcela = usaTipoDaParcela();
    $("#rotulo_tipo_recebimento").toggleClass("obrigatorio", !!empresaAtual() && !usaParcela);
    $("#ajuda_tipo_recebimento").text(usaParcela
        ? "A empresa gera os títulos com o tipo de recebimento de cada parcela: aqui é opcional. Confira se as parcelas têm o tipo de recebimento."
        : "Tipo de recebimento dos títulos gerados no faturamento.");
    const e = empresaAtual();
    const semServicos = e && (e.servicos_configurados === false || e.servicos_configurados === "N");
    $("#alerta_filial").toggleClass("d-none", !semServicos)
        .text(semServicos ? "Atenção: os serviços de faturamento da Imobiliária não estão configurados para esta empresa (parâmetros contábeis). A ordem pode ser gravada, mas a prévia e o faturamento só são feitos depois da configuração." : "");
}

/* ---------- Locações ---------- */

function desenharLocacoes() {
    const $lista = $("#lista_locacoes");
    if (!locacoes.length) {
        $lista.html('<span class="text-muted small">Todas as locações da empresa.</span>');
        return;
    }
    $lista.html(`<ul class="list-group">${locacoes.map((l) => `
        <li class="list-group-item d-flex justify-content-between align-items-center py-2" style="gap:.5rem">
            <div style="min-width:0">
                <div class="grid-titulo">Locação ${escapar(l.locacao)} · ${escapar(textoValido(l.locatario_nome) || textoValido(l.locatario_fantasia) || "—")}</div>
                ${textoValido(l.imoveis_texto) ? `<div class="grid-subtitulo">${escapar(l.imoveis_texto)}</div>` : ""}
            </div>
            ${leitura() ? "" : `<button type="button" class="btn btn-sm btn-light border btn-remover-locacao" data-locacao="${escapar(l.locacao)}" title="Tirar a locação do filtro"><i class="fas fa-times"></i></button>`}
        </li>`).join("")}</ul>`);
}

/** Avisa (sem bloquear) quando a locação já está em outra ordem do mesmo período (desktop btnAddLocaClick). */
async function avisarOutraOrdem(numero) {
    const inicio = $("#vencimento_inicial").val();
    const fim = $("#vencimento_final").val();
    if (!$("#filial").val() || !inicio || !fim) return;
    const q = new URLSearchParams({ filial: $("#filial").val(), inicio, fim });
    if (registro) q.set("codigo", registro.codigo);
    const r = await api_requisicao("GET", `/ordem_locacao/locacoes_periodo?${q}`);
    if (!r.ok) return;
    const outras = lista(r.dados).filter((x) => Number(x.locacao) === Number(numero));
    if (!outras.length) return;
    const ordensTexto = outras.map((x) => `nº ${escapar(x.ordem ?? x.codigo)}${x.descricao ? ` (${escapar(x.descricao)})` : ""}`).join(", ");
    Swal.fire({
        icon: "warning",
        title: "Locação já está em outra ordem",
        html: `A locação ${escapar(numero)} já está na ordem ${ordensTexto}, do mesmo período. Ela foi incluída mesmo assim: confira se não vai faturar duas vezes.`,
    });
}

function adicionarLocacao() {
    if (!$("#filial").val()) {
        Swal.fire({ icon: "info", title: "Escolha a empresa", text: "Escolha antes a empresa da ordem: a busca mostra só as locações dela." }).then(() => $("#filial").trigger("focus"));
        return;
    }
    // Busca de locação única do projeto (helpers/buscas/locacao.js): ativas da empresa da ordem
    buscarLocacao({
        titulo: "Adicionar locação",
        params: { situacao: "A", filial: $("#filial").val() },
        aoSelecionar: (r) => {
            const numero = Number(r.numero || r.codigo);
            if (locacoes.some((l) => Number(l.locacao) === numero)) {
                Swal.fire({ icon: "info", title: "Locação já incluída", text: `A locação ${numero} já está no filtro da ordem.` });
                return;
            }
            locacoes.push({ locacao: numero, locatario_nome: nomeLocatario(r), locatario_fantasia: r.locatario_fantasia, imoveis_texto: r.imoveis_texto });
            marcarAlterado();
            desenharLocacoes();
            desenharAlertaFiltro();
            avisarOutraOrdem(numero);
        },
    });
}

/* ---------- Itens ---------- */

function desenharItens() {
    Object.entries(TIPOS).forEach(([tipo, cfg]) => {
        const $card = $(`#card_${tipo}`);
        const temItens = itens[tipo].length > 0;
        // Tipo desmarcado some (na consulta, aparece se a ordem tiver itens dele)
        $card.toggleClass("d-none", !(marcado(tipo) || (leitura() && temItens)));
        $card.find(".qtd-itens").text(itens[tipo].length.toLocaleString("pt-BR"));
        if (temItens) {
            $card.find(".lista-itens").removeClass("text-muted small").html(cfg.tabela(itens[tipo], { remover: !leitura() }));
        } else {
            $card.find(".lista-itens").addClass("text-muted small").text(leitura() ? "Nenhum item." : (tiposFiltrados.has(tipo) ? "Nenhum item encontrado no período." : 'Use "Filtrar" para buscar os itens.'));
        }
    });
    desenharTotais();
}

function itensConsiderados() {
    const r = {};
    Object.keys(TIPOS).forEach((t) => { r[t] = marcado(t) || leitura() ? itens[t] : []; });
    return r;
}

function desenharTotais() {
    const t = calcularTotais(itensConsiderados());
    $("#card_parcelas .total-itens").text(moeda(t.parcelas));
    $("#card_decimos .total-itens").text(moeda(t.decimos));
    $("#card_extras .total-itens").text(moeda(t.extras));
    $("#card_faturloja .total-itens").text(moeda(t.faturloja));
    $("#extras_credito").text(moeda(t.extras_credito));
    $("#extras_debito").text(`− ${moeda(t.extras_debito)}`);
    $("#total_parcelas").text(moeda(t.parcelas));
    $("#total_decimos").text(moeda(t.decimos));
    $("#total_extras").text(moeda(t.extras));
    $("#total_faturloja").text(moeda(t.faturloja));
    $("#total_geral").text(moeda(t.geral));
    const precisaVencimento = itensConsiderados().extras.length > 0 || itensConsiderados().faturloja.length > 0;
    $("#rotulo_vencimento_extras").toggleClass("obrigatorio", precisaVencimento);
}

/** "Filtrar": itens em aberto do período, da empresa e das locações (POST /ordem_locacao/filtrar, não grava). */
async function filtrar() {
    const pendentes = [];
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#vencimento_final").val()) pendentes.push({ campo: "#vencimento_final", texto: "Vencimento final" });
    if ($("#vencimento_inicial").val() && $("#vencimento_final").val() && $("#vencimento_inicial").val() > $("#vencimento_final").val()) {
        pendentes.push({ campo: "#vencimento_final", texto: "Vencimento final antes do inicial" });
    }
    if (!Object.keys(TIPOS).some(marcado)) pendentes.push({ campo: "#considerar_parcelas", texto: "Marque pelo menos um item a considerar (parcelas, extras, faturamento de loja ou 13º)" });
    if (pendentes.length) return avisarPendentes(pendentes, "Para filtrar, informe");

    const corpo = {
        filial: Number($("#filial").val()),
        vencimento_inicial: $("#vencimento_inicial").val() || null,
        vencimento_final: $("#vencimento_final").val(),
        considerar_parcelas: marcado("parcelas") ? "S" : "N",
        considerar_extras: marcado("extras") ? "S" : "N",
        considerar_faturloja: marcado("faturloja") ? "S" : "N",
        decimo_terceiro: marcado("decimos") ? "S" : "N",
        tipo_recebimento_filtro: Number($("#tipo_recebimento_filtro").val()) || 0,
        locacoes: locacoes.map((l) => Number(l.locacao)),
    };
    if (registro) corpo.codigo = Number(registro.codigo);
    const $botao = $("#btn_filtrar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Filtrando...');
    const resultado = await api_requisicao("POST", "/ordem_locacao/filtrar", corpo);
    $botao.prop("disabled", false).html('<i class="fas fa-filter mr-1"></i> Filtrar');
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível filtrar");

    const d = resultado.dados || {};
    Object.keys(TIPOS).forEach((t) => { itens[t] = marcado(t) ? lista(d[t]) : []; });
    filtroAplicado = assinaturaFiltro();
    tiposFiltrados = new Set(Object.keys(TIPOS).filter(marcado));
    marcarAlterado();
    desenharItens();
    desenharAlertaFiltro();
    const qtd = Object.values(itens).reduce((s, l) => s + l.length, 0);
    if (qtd) toastr["info"](`${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "item encontrado" : "itens encontrados"}. Total: ${moeda(calcularTotais(itens).geral)}.`);
    else Swal.fire({ icon: "info", title: "Nenhum item encontrado", text: "Não há parcelas, 13º, extras ou faturamento de loja em aberto, fora de outra ordem, nesse período e nessas locações." });
}

/* ---------- Carregar ---------- */

function preencher(r) {
    registro = r;
    garantirOpcao("#filial", r.filial, `${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`);
    $("#data_refer_fatur").val(String(r.data_refer_fatur || "").slice(0, 7));
    $("#descricao").val(r.descricao || "");
    $("#vencimento_inicial").val(String(r.vencimento_inicial || "").slice(0, 10));
    $("#vencimento_final").val(String(r.vencimento_final || "").slice(0, 10));
    $("#considerar_parcelas").prop("checked", r.considerar_parcelas === "S");
    $("#considerar_extras").prop("checked", r.considerar_extras === "S");
    $("#considerar_faturloja").prop("checked", r.considerar_faturloja === "S");
    $("#decimo_terceiro").prop("checked", r.decimo_terceiro === "S");
    garantirOpcao("#tipo_recebimento_filtro", r.tipo_recebimento_filtro, `${r.tipo_recebimento_filtro} - ${r.tipo_recebimento_filtro_nome || ""}`);
    garantirOpcao("#tipo_recebimento", r.tipo_recebimento, `${r.tipo_recebimento} - ${r.tipo_recebimento_nome || ""}`);
    if (Number(r.plano_financeiro) > 0) {
        $("#plano_financeiro").val(r.plano_financeiro);
        $("#plano_financeiro_texto").val(textoPlanoFinanceiro({ codigo: r.plano_financeiro, nome: r.plano_nome || "" }));
    }
    $("#data_vencimento_extras").val(String(r.data_vencimento_extras || "").slice(0, 10) > "1900" ? String(r.data_vencimento_extras).slice(0, 10) : "");

    locacoes = lista(r.locacoes).map((l) => ({ ...l, locacao: Number(l.locacao ?? l.numero ?? l.codigo) }));
    Object.keys(TIPOS).forEach((t) => { itens[t] = lista(r[t] || (r.itens && r.itens[t])); });
    // Os itens gravados valem como filtro já aplicado para o que está marcado
    filtroAplicado = assinaturaFiltro();
    tiposFiltrados = new Set(Object.keys(TIPOS).filter(marcado));

    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao_nome || r.situacao));
    $("#faturamento_texto").text(dataBr(r.data_faturamento) || "—");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");

    const saibaMais = ' <a href="#" class="alert-link" id="link_aviso_desktop">Saiba mais</a>';
    const avisos = {
        A: leitura() ? `Ordem em aberto. Faça a prévia ou fature em definitivo pelo <b>Mais ações</b>.${saibaMais}` : "",
        P: leitura()
            ? `Ordem em prévia. Confira o movimento e fature em definitivo (ou refaça a prévia) pelo <b>Mais ações</b>.${saibaMais}`
            : "Ordem em prévia: se você mudar os itens, o movimento da prévia é apagado e a ordem volta para Em aberto — será preciso fazer a prévia de novo.",
        F: `Ordem faturada: não pode ser alterada nem excluída. Para desfazer, use “Estornar a ordem” no Mais ações.${saibaMais}`,
        C: "Ordem cancelada: só pode ser consultada.",
    };
    const aviso = avisos[r.situacao] || "";
    if (aviso) {
        $("#aviso_situacao").toggleClass("alert-info", r.situacao !== "P" || leitura()).toggleClass("alert-warning", r.situacao === "P" && !leitura())
            .removeClass("d-none").html(`<i class="fas fa-${r.situacao === "F" || r.situacao === "C" ? "lock" : "info-circle"} mr-1"></i> ${aviso}`);
        $("#link_aviso_desktop").on("click", (e) => { e.preventDefault(); avisoDesktop(registro); });
    }
    if (r.situacao === "F" || r.situacao === "C") {
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").removeAttr("data-sem-permissao").on("click", (e) => e.preventDefault());
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/ordem_locacao/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar a ordem");
        location.href = `${urlBase()}/realty/lease_orders`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && (registro.situacao === "F" || registro.situacao === "C")) {
        await Swal.fire({ icon: "info", title: "Ordem não pode ser alterada", text: registro.situacao === "F" ? "A ordem já foi faturada. Para desfazer, use “Estornar a ordem” no Mais ações." : "A ordem está cancelada." });
        location.href = `${urlBase()}/realty/lease_orders/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    return true;
}

/* ---------- Validar e salvar ---------- */

function avisarPendentes(pendentes, titulo = "Revise os campos") {
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: titulo,
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const considerados = itensConsiderados();
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#data_refer_fatur").val()) pendentes.push({ campo: "#data_refer_fatur", texto: "Mês de referência" });
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!$("#vencimento_final").val()) pendentes.push({ campo: "#vencimento_final", texto: "Vencimento final" });
    if ($("#filial").val() && !usaTipoDaParcela() && !$("#tipo_recebimento").val()) {
        pendentes.push({ campo: "#tipo_recebimento", texto: "Tipo de recebimento dos títulos (a empresa não usa o tipo de recebimento da parcela)" });
    }
    if ((considerados.extras.length || considerados.faturloja.length) && !$("#data_vencimento_extras").val()) {
        pendentes.push({ campo: "#data_vencimento_extras", texto: "Vencimento dos extras e do faturamento de loja" });
    }
    if (precisaFiltrar()) {
        pendentes.push({ campo: "#btn_filtrar", texto: filtroAplicado === null ? 'Use "Filtrar" para buscar os itens da ordem' : 'A empresa, o período, as locações ou o que considerar mudou: use "Filtrar" de novo' });
    } else if (!Object.values(considerados).some((l) => l.length)) {
        pendentes.push({ campo: "#btn_filtrar", texto: "Não há itens para gravar: a ordem precisa de pelo menos uma parcela, 13º, extra ou faturamento de loja" });
    }
    if (!pendentes.length) return true;
    return avisarPendentes(pendentes);
}

/** Parcelas sem tipo de recebimento quando a empresa usa o tipo da parcela: só avisa (como o desktop). */
async function confirmarAntes() {
    if (!usaTipoDaParcela()) return true;
    const sem = itensConsiderados().parcelas.filter((p) => !(Number(p.tipo_recebimento) > 0));
    if (!sem.length) return true;
    const r = await Swal.fire({
        icon: "warning",
        title: "Parcelas sem tipo de recebimento",
        html: `${sem.length === 1 ? "Uma parcela não tem" : `${sem.length} parcelas não têm`} tipo de recebimento, e a empresa gera os títulos com o tipo da parcela.
            Confira as parcelas das locações antes de faturar. Deseja gravar assim mesmo?`,
        showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar",
    });
    return r.isConfirmed;
}

function dadosParaEnviar() {
    const considerados = itensConsiderados();
    // Tipo marcado sem itens é gravado desmarcado (como o desktop)
    const sn = (tipo) => (marcado(tipo) && considerados[tipo].length ? "S" : "N");
    return {
        filial: Number($("#filial").val()),
        descricao: $("#descricao").val().trim(),
        data_refer_fatur: diaDoMes($("#data_refer_fatur").val(), true),
        vencimento_inicial: $("#vencimento_inicial").val() || null,
        vencimento_final: $("#vencimento_final").val(),
        considerar_parcelas: sn("parcelas"),
        considerar_extras: sn("extras"),
        considerar_faturloja: sn("faturloja"),
        decimo_terceiro: sn("decimos"),
        tipo_recebimento_filtro: Number($("#tipo_recebimento_filtro").val()) || 0,
        tipo_recebimento: Number($("#tipo_recebimento").val()) || 0,
        plano_financeiro: Number($("#plano_financeiro").val()) || 0,
        data_vencimento_extras: $("#data_vencimento_extras").val() || null,
        locacoes: locacoes.map((l) => Number(l.locacao)),
        itens: {
            parcelas: considerados.parcelas.map((x) => Number(x.id)),
            decimos: considerados.decimos.map((x) => Number(x.id)),
            extras: considerados.extras.map((x) => Number(x.id)),
            faturloja: considerados.faturloja.map((x) => Number(x.id)),
        },
    };
}

async function salvar() {
    if (!validar()) return;
    if (!(await confirmarAntes())) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = dadosParaEnviar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 ordem faturada); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/ordem_locacao/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/ordem_locacao/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a ordem");
        return;
    }

    alterado = false;
    const d = resultado.dados || {};
    const codigo = d.codigo || $("#id").val();
    const voltar = () => (location.href = `${urlBase()}/realty/lease_orders${codigo ? `/view/${encodeURIComponent(codigo)}` : ""}`);
    const titulo = modo === "edit" ? `Ordem ${codigo} atualizada` : `Ordem ${codigo} gravada`;
    if (d.aviso) {
        await Swal.fire({ icon: "info", title: titulo, text: d.aviso });
        voltar();
        return;
    }
    toastr["success"](`${titulo}.`, "Sucesso");
    setTimeout(voltar, 600);
}

/* ---------- Início ---------- */

function ligarEdicao() {
    $("#filial").on("change", () => { desenharEmpresa(); desenharAlertaFiltro(); });
    $("#vencimento_inicial, #vencimento_final, #tipo_recebimento_filtro").on("change", desenharAlertaFiltro);
    $("#data_refer_fatur").on("change", () => {
        const mes = $("#data_refer_fatur").val();
        if (modo !== "create" || !mes) return;
        // Como o desktop na inclusão: vencimentos do mês e a descrição "Mês/AAAA" (sem apagar uma descrição digitada)
        $("#vencimento_inicial").val(diaDoMes(mes, false));
        $("#vencimento_final").val(diaDoMes(mes, true));
        const atual = $("#descricao").val().trim();
        if (!atual || atual === descricaoAutomatica) {
            descricaoAutomatica = descricaoDoMes(mes);
            $("#descricao").val(descricaoAutomatica);
        }
        desenharAlertaFiltro();
    });
    $(".considerar").on("change", () => { desenharItens(); desenharAlertaFiltro(); });

    $("#btn_adicionar_locacao").on("click", adicionarLocacao);
    $("#lista_locacoes").on("click", ".btn-remover-locacao", function () {
        const numero = Number($(this).data("locacao"));
        locacoes = locacoes.filter((l) => Number(l.locacao) !== numero);
        marcarAlterado();
        desenharLocacoes();
        desenharAlertaFiltro();
    });
    $("#btn_filtrar").on("click", filtrar);
    // Tirar um item da ordem (volta a ficar livre ao salvar)
    $(".card-itens").on("click", ".btn-remover-item", function () {
        const tipo = $(this).data("tipo");
        const id = String($(this).data("id"));
        itens[tipo] = itens[tipo].filter((x) => String(x.id) !== id);
        marcarAlterado();
        desenharItens();
    });

    const escolherPlano = () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Plano financeiro dos títulos" }),
        aoSelecionar: (r) => { $("#plano_financeiro").val(r.codigo); $("#plano_financeiro_texto").val(textoPlanoFinanceiro(r)); marcarAlterado(); },
        aoLimpar: () => { $("#plano_financeiro").val(0); $("#plano_financeiro_texto").val(""); marcarAlterado(); },
        temValor: () => Number($("#plano_financeiro").val()) > 0,
    });
    $("#btn_buscar_plano, #plano_financeiro_texto").on("click", escolherPlano);

    $("#form-ordem").on("input change", marcarAlterado);
    $("#form-ordem").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $("#btn_salvar").on("click", salvar);
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

/** Visualização: menu "Mais ações" na barra (consultas, excluir e prévia, faturamento e estornos). */
function ligarMaisAcoes() {
    configurarAcoes({
        depoisDeMudar: (codigo, situacao) => {
            if (situacao === "excluida") setTimeout(() => (location.href = `${urlBase()}/realty/lease_orders`), 600);
            // Prévia, faturamento ou estorno: recarrega para mostrar a nova situação, o movimento e os títulos
            else if (["previa", "faturada", "estornada", "estorno_item"].includes(situacao)) location.reload();
        },
    });
    ligarAcoesOrdem();
    $("#menu_mais_acoes").html(itensMenu(registro, { semAlterar: true }));
    $("#btn_mais_acoes").prop("disabled", false);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            // Padrão do desktop: próximo mês, com os vencimentos do mês e a descrição; parcelas marcadas
            const mes = proximoMes();
            $("#data_refer_fatur").val(mes);
            $("#vencimento_inicial").val(diaDoMes(mes, false));
            $("#vencimento_final").val(diaDoMes(mes, true));
            descricaoAutomatica = descricaoDoMes(mes);
            $("#descricao").val(descricaoAutomatica);
            $("#considerar_parcelas").prop("checked", true);
            // Uma empresa só, ou a do login com "Exigir a empresa nos cadastros" (Parâmetros do sistema)
            if (opcoes.filial_inicial) $("#filial").val(String(opcoes.filial_inicial));
        } else {
            iniciarHistorico({ tabela: "ordens_locacao_parcelas", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        desenharEmpresa();
        desenharLocacoes();
        desenharItens();
        if (leitura()) {
            ligarMaisAcoes();
            return;
        }
        ligarEdicao();
        $(modo === "create" ? "#filial" : "#descricao").trigger("focus");
    });
}
