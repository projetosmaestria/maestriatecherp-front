import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { configBuscaLead, textoLead } from "../../helpers/buscas/lead.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * CRM e BI > Leads > Importar (191.10 + 191.14; etapa 4b, decisão 23). O PHP lê a planilha (crm/leads/importar/ler,
 * PhpSpreadsheet) e devolve o cabeçalho e as linhas; aqui o usuário liga as colunas aos campos do lead e escolhe o
 * evento, a estratégia, a fase e o que fazer com quem já existe. A API confere cada linha sem gravar
 * (POST /crm_lead/importacao/previa) e grava depois (POST /crm_lead/importacao); acima de 1.000 linhas a gravação vai
 * para segundo plano e o sino avisa no fim.
 */

const base = () => window.base_url || "";
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const normalizar = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[_.]/g, " ").replace(/\s+/g, " ").trim();

let opcoes = {};
let padroes = { campos: [], ddd: "", dias_vencimento: 30, limite_na_hora: 1000 };
let planilha = null; // { arquivo, cabecalho, linhas, numeros }
let previa = null;
let conferida = false;
let alterado = false;

const SITUACOES = {
    novo: ["Novo lead", "success"],
    duplicado: ["Novo, marcado como possível duplicado", "warning"],
    evento: ["Acrescenta o evento ao lead que já existe", "info"],
    ignorado: ["Ignorada: o lead já existe", "secondary"],
    erro: ["Não será importada", "danger"],
};

/* ---------- listas ---------- */

function preencherListas() {
    const $ev = $("#evento").empty().append(new Option("Selecione", ""));
    (opcoes.eventos || []).forEach((e) => $ev.append(new Option(e.midia_nome ? `${e.descricao} (${e.midia_nome})` : e.descricao, e.codigo)));
    const $es = $("#estrategia").empty().append(new Option("Selecione", ""));
    (opcoes.estrategias || []).forEach((e) => $es.append(new Option(e.descricao, e.codigo)));
    const $s = $("#situacao").empty().append(new Option("Sem situação", ""));
    (opcoes.situacoes || []).forEach((s) => $s.append(new Option(s.descricao, s.codigo)));
    const $p = $("#probabilidade").empty();
    (opcoes.probabilidades || []).forEach((p) => $p.append(new Option(p.texto, p.valor)));
    $p.val("FRIA");
    if (window.iniciarSegmentos) window.iniciarSegmentos($p.parent());
    const pd = opcoes.padroes || {};
    if (pd.estrategia) $es.val(String(pd.estrategia));
    preencherFases(pd.fase_vendedor);
}

function preencherFases(atual) {
    const e = (opcoes.estrategias || []).find((x) => Number(x.codigo) === Number($("#estrategia").val()));
    const fases = e ? e.fases || [] : [];
    const $f = $("#fase").empty();
    if (!e) $f.append(new Option("Escolha a estratégia", ""));
    else if (!fases.length) $f.append(new Option("A estratégia não tem fases", ""));
    fases.forEach((f, i) => $f.append(new Option(`${i + 1}. ${f.descricao}${f.encerra ? " (encerra)" : ""}`, f.codigo)));
    $f.val(atual && fases.some((f) => Number(f.codigo) === Number(atual)) ? String(atual) : fases.length ? String(fases[0].codigo) : "");
}

/** Padrões do evento (estratégia, fase, situação, colunas) e DDD/vencimento da empresa da estratégia. */
async function carregarPadroes({ aplicarEvento = false } = {}) {
    const r = await api_get("/crm_lead/importacao/padroes", { evento: $("#evento").val() || "", estrategia: $("#estrategia").val() || "" });
    if (!r || !r.campos) return;
    padroes = r;
    const ev = r.evento;
    if (aplicarEvento && ev) {
        if (ev.estrategia && $(`#estrategia option[value="${ev.estrategia}"]`).length) {
            $("#estrategia").val(String(ev.estrategia));
            preencherFases(ev.fase);
        }
        if (ev.situacao) $("#situacao").val(String(ev.situacao));
        $("#evento_ajuda").html(`Padrões do evento aplicados: <b>${escapar(ev.estrategia_nome || "")}</b>, fase <b>${escapar(ev.fase_nome || "")}</b>${ev.situacao_nome ? `, situação <b>${escapar(ev.situacao_nome)}</b>` : ""}.`);
    } else if (aplicarEvento) {
        $("#evento_ajuda").text("Este evento não tem padrões para leads (cadastre em CRM e BI > Cadastros > Eventos).");
    }
    $("#vencimento_ajuda").text(`Em branco, cada lead vence em ${r.dias_vencimento} dia(s) (parâmetro da empresa).`);
    $("#ddd_ajuda").html(r.ddd
        ? `<i class="fas fa-phone mr-1"></i>Telefone sem DDD recebe o DDD <b>${escapar(r.ddd)}</b> (parâmetro "DDD padrão na importação de leads" da empresa).`
        : '<i class="fas fa-exclamation-triangle text-warning mr-1"></i>A empresa não tem DDD padrão para a importação: telefone sem DDD não é importado (a linha mostra o aviso).');
    desenharMapa(aplicarEvento && ev ? ev.campos : null);
}

/* ---------- colunas ---------- */

/** Liga cada campo à coluna de mesmo nome (ou sinônimo); com os padrões do evento, desliga os campos não marcados. */
function desenharMapa(camposDoEvento) {
    const $m = $("#mapa_colunas");
    if (!planilha) return;
    const anteriores = {};
    $m.find("select[data-campo]").each(function () { anteriores[$(this).data("campo")] = $(this).val(); });
    const usadas = new Set();
    const titulos = planilha.cabecalho.map(normalizar);
    const html = padroes.campos.map((c) => {
        let escolhida = anteriores[c.chave];
        if (escolhida === undefined) {
            const i = titulos.findIndex((t, idx) => !usadas.has(idx) && (c.sinonimos || []).includes(t));
            escolhida = i >= 0 ? String(i) : "";
        }
        if (camposDoEvento && !c.obrigatorio && !camposDoEvento.includes(c.chave)) escolhida = "";
        if (escolhida !== "") usadas.add(Number(escolhida));
        const opcoesHtml = [`<option value="">${c.obrigatorio ? "Escolha a coluna" : "Não importar"}</option>`]
            .concat(planilha.cabecalho.map((t, i) => `<option value="${i}" ${String(i) === String(escolhida) ? "selected" : ""}>${escapar(t || `Coluna ${i + 1}`)}</option>`)).join("");
        return `<div class="col-12 col-sm-6 col-lg-4 col-xl-3"><div class="form-group">
            <label for="map_${c.chave}" ${c.obrigatorio ? 'class="obrigatorio"' : ""}>${escapar(c.rotulo)}</label>
            <select class="form-control form-control-sm" id="map_${c.chave}" data-campo="${c.chave}">${opcoesHtml}</select>
            <div class="ajuda text-truncate" id="ex_${c.chave}"></div></div></div>`;
    }).join("");
    $m.html(html);
    atualizarExemplos();
}

function atualizarExemplos() {
    if (!planilha) return;
    $("#mapa_colunas select[data-campo]").each(function () {
        const i = $(this).val();
        const ex = i === "" ? "" : planilha.linhas.map((l) => l[Number(i)]).find((v) => String(v ?? "").trim() !== "");
        $(`#ex_${$(this).data("campo")}`).text(ex ? `Ex.: ${ex}` : "");
    });
}

/* ---------- corpo da API ---------- */

function configuracao() {
    const n = (id) => Number($(id).val()) || undefined;
    return {
        evento: n("#evento"), estrategia: n("#estrategia"), fase: n("#fase"), situacao: n("#situacao"),
        probabilidade: $("#probabilidade").val() || "FRIA", vencimento: $("#vencimento").val() || undefined,
        vendedor: n("#vendedor"), operador: n("#operador"), captador: n("#captador"), indicado_por: n("#indicado_por"),
        duplicados: $("#duplicados").val(),
    };
}

function linhas() {
    const mapa = {};
    $("#mapa_colunas select[data-campo]").each(function () { if ($(this).val() !== "") mapa[$(this).data("campo")] = Number($(this).val()); });
    return planilha.linhas.map((l, i) => {
        const r = { linha: planilha.numeros[i] };
        Object.entries(mapa).forEach(([campo, col]) => { r[campo] = l[col] ?? ""; });
        return r;
    });
}

function pendencias() {
    const p = [];
    if (!planilha) p.push({ campo: "#arquivo", texto: "Planilha" });
    if (!$("#evento").val()) p.push({ campo: "#evento", texto: "Evento" });
    if (!$("#estrategia").val()) p.push({ campo: "#estrategia", texto: "Estratégia" });
    if (!$("#fase").val()) p.push({ campo: "#fase", texto: "Fase" });
    if (planilha && $("#map_nome").val() === "") p.push({ campo: "#map_nome", texto: "Coluna do nome" });
    if (!p.length) return true;
    Swal.fire({
        icon: "warning", title: "Revise os campos",
        html: `<ul class="text-left mb-0">${p.map((x) => `<li>${x.texto}</li>`).join("")}</ul>`,
    }).then(() => $(p[0].campo).trigger("focus"));
    return false;
}

/* ---------- conferência ---------- */

function desenharPrevia() {
    const t = previa.totais;
    const chip = (qtd, rotulo, cor) => (qtd ? `<span class="badge badge-${cor} mr-1 mb-1 p-2">${numero(qtd)} ${rotulo}</span>` : "");
    $("#previa_totais").html(`<div><b>${numero(previa.linhas.length)}</b> linha(s) na planilha:</div>`
        + chip(t.novo, "novo(s)", "success") + chip(t.duplicado, "novo(s) marcados como possível duplicado", "warning")
        + chip(t.evento, "já existem (recebem o evento)", "info") + chip(t.ignorado, "já existem (ignorados)", "secondary")
        + chip(t.erro, "com erro", "danger") + chip(t.com_avisos, "com aviso (o campo com problema não é importado)", "light")
        + (previa.na_hora ? "" : `<div class="mt-1"><i class="fas fa-bell mr-1"></i>São mais de ${numero(padroes.limite_na_hora)} linhas: a gravação vai para segundo plano e o sino avisa quando terminar.</div>`));
    $("#previa_filtro").removeClass("d-none");
    if (window.iniciarSegmentos) window.iniciarSegmentos($("#previa_filtro").parent());
    filtrarPrevia();
}

function filtrarPrevia() {
    const f = $("#previa_filtro").val();
    const lista = previa.linhas.filter((l) => !f || (f === "ja" ? ["evento", "ignorado", "duplicado"].includes(l.situacao) : f === "aviso" ? l.avisos && l.avisos.length : l.situacao === f));
    const mostrar = lista.slice(0, 300);
    $("#previa_tabela").removeClass("d-none").find("tbody").html(mostrar.map((l) => {
        const [texto, cor] = SITUACOES[l.situacao] || [l.situacao, "secondary"];
        const dup = l.duplicado ? `<div class="grid-subtitulo">${l.duplicado.codigo ? `Lead nº ${l.duplicado.codigo} - ${escapar(l.duplicado.nome)}` : `Linha ${l.duplicado.linha} da planilha (${escapar(l.duplicado.nome)})`} · ${escapar(l.duplicado.motivo)}</div>` : "";
        const problemas = (l.problemas || []).map((p) => `<div class="text-danger">${escapar(p)}</div>`).join("");
        return `<tr><td class="grid-numero">${l.linha}</td><td><span class="grid-titulo">${escapar(l.nome || "—")}</span></td>
            <td><span class="badge badge-${cor}">${texto}</span>${dup}${problemas}</td>
            <td class="small">${(l.avisos || []).map(escapar).join("<br>")}</td></tr>`;
    }).join("") || '<tr><td colspan="4" class="text-muted">Nenhuma linha neste filtro.</td></tr>');
    $("#previa_mais").text(lista.length > mostrar.length ? `Mostrando ${numero(mostrar.length)} de ${numero(lista.length)} linhas.` : "");
}

async function conferir() {
    if (!pendencias()) return false;
    const $b = $("#btn_conferir").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Conferindo...');
    const r = await api_requisicao("POST", "/crm_lead/importacao/previa", { configuracao: configuracao(), linhas: linhas() });
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Conferir');
    if (!r.ok) { avisarErroApi(r, "Não foi possível conferir a planilha"); return false; }
    previa = r.dados;
    conferida = true;
    $("#btn_importar").prop("disabled", false);
    desenharPrevia();
    return true;
}

async function importar() {
    if (!conferida && !(await conferir())) return;
    const t = previa.totais;
    const gravam = t.novo + t.duplicado + t.evento;
    if (!gravam) return Swal.fire({ icon: "info", title: "Nada para importar", text: "Nenhuma linha da planilha gera lead novo nem acrescenta evento." });
    const ok = await Swal.fire({
        icon: "question", title: "Importar os leads?",
        html: `Serão cadastrados <b>${numero(t.novo + t.duplicado)}</b> lead(s)${t.evento ? ` e <b>${numero(t.evento)}</b> lead(s) que já existem recebem o evento` : ""}.${t.erro ? `<br>${numero(t.erro)} linha(s) com erro ficam de fora.` : ""}`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btn_importar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Importando...');
    const r = await api_requisicao("POST", "/crm_lead/importacao", { configuracao: configuracao(), linhas: linhas() });
    $b.prop("disabled", false).html('<i class="fas fa-file-import mr-1"></i> Importar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível importar os leads");
    alterado = false;
    const d = r.dados || {};
    const erros = (d.linhas_erro || []).slice(0, 15).map((e) => `<li>Linha ${e.linha}${e.nome ? ` (${escapar(e.nome)})` : ""}: ${escapar(e.problemas.join("; "))}</li>`).join("");
    await Swal.fire({
        icon: d.segundo_plano ? "info" : d.erros ? "warning" : "success",
        title: d.segundo_plano ? "Importação em segundo plano" : "Importação concluída",
        html: `${escapar(d.message || "")}${erros ? `<ul class="text-left small mt-2 mb-0">${erros}</ul>` : ""}`,
    });
    location.href = `${base()}/crm/leads`;
}

/* ---------- planilha ---------- */

async function lerPlanilha(arquivo) {
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    $("#resumo_arquivo").html('<span class="spinner-border spinner-border-sm mr-2"></span>Lendo a planilha…');
    let resposta = null;
    try {
        resposta = await fetch(`${base()}/crm/leads/importar/ler`, { method: "POST", body: dados, credentials: "same-origin" });
    } catch (e) { resposta = null; }
    const json = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !json || !json.cabecalho) {
        planilha = null;
        $("#resumo_arquivo").text("Nenhuma planilha escolhida.");
        $("#btn_conferir, #btn_importar").prop("disabled", true);
        return Swal.fire({ icon: "warning", title: "Planilha não lida", html: (json && json.message) || "Não foi possível ler a planilha." });
    }
    if (!json.linhas.length) {
        planilha = null;
        $("#resumo_arquivo").text("A planilha não tem linhas abaixo do cabeçalho.");
        return null;
    }
    planilha = json;
    $("#resumo_arquivo").html(`<i class="fas fa-file-excel text-success mr-1"></i><b>${escapar(json.arquivo)}</b>: ${numero(json.linhas.length)} linha(s), ${json.cabecalho.length} coluna(s).`
        + (json.excedeu ? '<div class="text-danger">A planilha passa de 20.000 linhas: só as primeiras foram lidas. Divida o arquivo.</div>' : ""));
    $("#btn_conferir").prop("disabled", false);
    desenharMapa(padroes.evento ? padroes.evento.campos : null);
    invalidar();
    return null;
}

function invalidar() {
    conferida = false;
    alterado = true;
    $("#btn_importar").prop("disabled", !planilha);
    if (previa) $("#previa_totais").prepend('<div class="text-warning small mb-1"><i class="fas fa-redo mr-1"></i>Algo mudou: clique em "Conferir" de novo.</div>');
    previa = null;
}

function baixarModelo() {
    const cab = ["Nome", "CPF/CNPJ", "Telefone", "Telefone 2", "Telefone 3", "Nascimento", "E-mail", "CEP", "Endereço", "Bairro", "Cidade", "UF", "Observação"];
    const ex = ["Maria Exemplo", "", "(43) 99999-0000", "", "", "15/03/1990", "maria@exemplo.com.br", "86000-000", "Rua Exemplo, 100", "Centro", "Londrina", "PR", "Visitou o estande"];
    const csv = "﻿" + [cab, ex].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "modelo_importacao_leads.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- buscas ---------- */

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "");
    invalidar();
}

function ligarBuscas() {
    const colaborador = (campo, titulo) => () => abrirBusca({
        ...configBuscaColaborador({ titulo }),
        aoSelecionar: (r) => definir(campo, r.codigo, textoColaborador(r)),
        aoLimpar: () => definir(campo, "", ""),
        temValor: () => !!$("#" + campo).val(),
    });
    const buscas = {
        vendedor: colaborador("vendedor", "Vendedor dos leads"),
        operador: colaborador("operador", "Operador dos leads"),
        captador: colaborador("captador", "Captador dos leads"),
        indicado_por: () => abrirBusca({
            ...configBuscaLead({ titulo: "Lead que indicou os contatos" }),
            aoSelecionar: (r) => definir("indicado_por", r.codigo, textoLead(r)),
            aoLimpar: () => definir("indicado_por", "", ""),
            temValor: () => !!$("#indicado_por").val(),
        }),
    };
    $("#form-importar").on("click", ".btn-buscar, .campo-busca", function () { const b = buscas[$(this).data("campo")]; if (b) b(); });
    $("#form-importar").on("click", ".btn-limpar", function () { definir($(this).data("campo"), "", ""); });
}

$(async function () {
    opcoes = (await api_get("/crm_lead/opcoes")) || {};
    preencherListas();
    const pd = opcoes.padroes || {};
    if (pd.evento) $("#evento").val(String(pd.evento));
    await carregarPadroes({ aplicarEvento: !!pd.evento });
    ligarBuscas();

    $("#arquivo").on("change", function () {
        const f = this.files && this.files[0];
        $(this).next(".custom-file-label").text(f ? f.name : "XLSX, XLS ou CSV de até 10 MB");
        if (f) lerPlanilha(f);
    });
    $("#evento").on("change", () => { invalidar(); carregarPadroes({ aplicarEvento: true }); });
    $("#estrategia").on("change", () => { preencherFases(); invalidar(); carregarPadroes(); });
    $("#fase, #situacao, #probabilidade, #vencimento, #duplicados").on("change", invalidar);
    $("#mapa_colunas").on("change", "select", () => { atualizarExemplos(); invalidar(); });
    $("#previa_filtro").on("change", () => previa && filtrarPrevia());
    $("#btn_conferir").on("click", conferir);
    $("#btn_importar").on("click", importar);
    $("#btn_modelo").on("click", baixarModelo);
    $(window).on("beforeunload", (e) => {
        if (!alterado || !planilha) return undefined;
        e.preventDefault();
        return "";
    });
});
