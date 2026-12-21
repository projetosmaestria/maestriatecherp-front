import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarCargas } from "./cargas.js";

/*
 * Seções do cadastro que vieram do menu de contexto da consulta de produtos do SAX desktop (partial
 * general/products/form_secoes_desktop.php). Gravam na hora pela API, também na visualização:
 *   Setores: local e estoque mínimo  GET/PUT /produto/:id/setores, GET /produto/:id/setores/:setor/historico
 *   Códigos extras                   GET/PUT /produto/:id/codigos_extras
 *   Comissão de montagem             GET/PUT /produto/:id/comissao_montagem
 *   Classificação do produto         GET/PUT /produto/:id/classificacao (009.41)
 *   Capacidade por tipo de veículo   GET/PUT /produto/:id/cargas (009.03; módulo próprio: cargas.js)
 * Permissões (a falta nunca oculta): local 009.42 e estoque mínimo, códigos e comissão 009.03 — sem ela o campo fica
 * só leitura e o clique mostra "Acesso Negado" (data-aviso-* do card); a API confere de novo.
 */

let produto = "";
const avisoDe = (card, chave) => document.getElementById(card)?.getAttribute(`data-aviso-${chave}`) || "";
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const qtd = (v) => formatarNumero(v, 3, 0);
const url = (resto) => `/produto/${encodeURIComponent(produto)}${resto}`;

function negar(aviso) {
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

/** Campo só leitura que mostra o aviso ao clicar ou digitar (Tab continua andando). */
function travar($campos, aviso) {
    if (!aviso) return;
    $campos.prop("readonly", true).attr("data-sem-permissao", aviso).on("mousedown keydown", (e) => {
        if (e.key === "Tab") return;
        e.preventDefault();
        negar(aviso);
    });
}
function botaoTravado($botao, aviso) {
    if (!aviso) return false;
    $botao.attr("data-sem-permissao", aviso);
    return true;
}

// ---------- Setores: local e estoque mínimo ----------

let setores = [];

function desenharSetores() {
    $("#setores_produto_qtd").text(setores.filter((s) => s.local).length || "").toggleClass("d-none", !setores.some((s) => s.local));
    if (!setores.length) {
        $("#lista_setores_produto").html('<p class="text-muted mb-0">Nenhum setor ativo nas empresas liberadas para você.</p>');
        $("#btn_gravar_setores").addClass("d-none");
        return;
    }
    $("#lista_setores_produto").html(`<div class="lista-editavel">${setores.map((s) => `
        <div class="item-editavel" data-setor="${s.setor}">
            <div class="d-flex flex-wrap justify-content-between mb-2" style="gap:.25rem .75rem">
                <div style="min-width:0">
                    <div class="grid-titulo text-break">${escapar(s.nome)}</div>
                    <div class="grid-subtitulo">Setor ${s.setor}${s.empresa ? ` · ${escapar(s.empresa)}` : ""} · saldo <span class="grid-numero">${qtd(s.estoque)}</span>${s.cadastrado ? "" : ' · <span class="text-muted">sem movimento neste setor</span>'}</div>
                </div>
                <button type="button" class="btn btn-sm btn-light border setor-historico" aria-expanded="false"><i class="fas fa-history mr-1"></i>Histórico</button>
            </div>
            <div class="row">
                <div class="col-12 col-md-8"><div class="form-group">
                    <label for="local_setor_${s.setor}">Local no setor</label>
                    <input type="text" class="form-control setor-local" id="local_setor_${s.setor}" maxlength="200" autocomplete="off" value="${escapar(s.local)}" placeholder="Ex.: Corredor 3, prateleira B">
                </div></div>
                <div class="col-12 col-md-4"><div class="form-group">
                    <label for="minimo_setor_${s.setor}">Estoque mínimo no setor</label>
                    <input type="text" inputmode="decimal" class="form-control setor-minimo" id="minimo_setor_${s.setor}" autocomplete="off" value="${s.estoque_minimo ? qtd(s.estoque_minimo) : ""}">
                </div></div>
            </div>
            <div class="setor-historico-lista d-none mb-2"></div>
        </div>`).join("")}</div>`);
    $("#btn_gravar_setores").removeClass("d-none");
    travar($("#lista_setores_produto .setor-local"), avisoDe("produto_setores", "local"));
    travar($("#lista_setores_produto .setor-minimo"), avisoDe("produto_setores", "minimo"));
}

async function carregarSetores() {
    const r = await api_requisicao("GET", url("/setores"));
    if (!r.ok) {
        $("#lista_setores_produto").html(`<p class="text-muted mb-0">${escapar(r.status === 403 ? "Sem permissão para consultar os setores do produto." : "Não foi possível carregar os setores.")}</p>`);
        return;
    }
    setores = r.dados.setores || [];
    desenharSetores();
}

async function historicoSetor($item) {
    const $lista = $item.find(".setor-historico-lista");
    const $botao = $item.find(".setor-historico");
    if (!$lista.hasClass("d-none")) { $lista.addClass("d-none"); $botao.attr("aria-expanded", "false"); return; }
    const aviso = avisoDe("produto_setores", "local");
    if (aviso) return negar(aviso);
    $lista.removeClass("d-none").html('<p class="text-muted small mb-0">Carregando...</p>');
    $botao.attr("aria-expanded", "true");
    const r = await api_requisicao("GET", url(`/setores/${$item.data("setor")}/historico`));
    if (!r.ok) { $lista.html('<p class="text-muted small mb-0">Não foi possível carregar o histórico.</p>'); return; }
    const linhas = r.dados.data || [];
    $lista.html(linhas.length
        ? `<ul class="list-unstyled small mb-0 border-top pt-2">${linhas.map((h) => `
            <li class="mb-1"><span class="grid-numero">${dataBr(h.data)} ${escapar(h.hora || "")}</span> · ${escapar(h.usuario || "")}<br>
                <span class="text-muted">${escapar(h.anterior || "(vazio)")}</span> <i class="fas fa-arrow-right mx-1" aria-hidden="true"></i> <strong class="text-break">${escapar(h.atual || "(vazio)")}</strong></li>`).join("")}</ul>`
        : '<p class="text-muted small mb-0 border-top pt-2">Nenhuma troca de local neste setor.</p>');
}

async function gravarSetores() {
    const mudancas = [];
    const pendentes = [];
    $("#lista_setores_produto .item-editavel").each(function () {
        const setor = Number($(this).data("setor"));
        const atual = setores.find((s) => s.setor === setor);
        const local = String($(this).find(".setor-local").val() || "").trim();
        const minimo = lerNumero($(this).find(".setor-minimo").val());
        if (Number.isNaN(minimo) || minimo < 0) { pendentes.push(`${atual.nome}: estoque mínimo inválido`); return; }
        const item = { setor };
        if (local !== (atual.local || "")) item.local = local;
        if (Math.abs(minimo - (Number(atual.estoque_minimo) || 0)) > 1e-7) item.estoque_minimo = minimo;
        if (Object.keys(item).length > 1) mudancas.push(item);
    });
    if (pendentes.length) return Swal.fire({ icon: "warning", title: "Confira os setores", html: pendentes.map(escapar).join("<br>"), confirmButtonColor: "#1e1d3f" });
    if (!mudancas.length) return toastr["info"]("Nada foi alterado nos setores.");
    const r = await api_requisicao("PUT", url("/setores"), { setores: mudancas });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os setores");
    toastr["success"](r.dados.message || "Setores gravados.", "Sucesso");
    carregarSetores();
}

// ---------- Códigos extras ----------

let codigos = [];

function linhaCodigo(c = { codigo_extra: "", codigo_barras: "" }) {
    return `
        <div class="item-editavel item-codigo">
            <div class="row">
                <div class="col-12 col-sm-6"><div class="form-group"><label>Código extra</label><input type="text" class="form-control codigo-extra" maxlength="20" autocomplete="off" value="${escapar(c.codigo_extra)}"></div></div>
                <div class="col-9 col-sm-5"><div class="form-group"><label>Código de barras</label><input type="text" class="form-control codigo-barras" maxlength="15" inputmode="numeric" autocomplete="off" value="${escapar(c.codigo_barras)}"></div></div>
                <div class="col-3 col-sm-1 d-flex align-items-end"><div class="form-group w-100"><button type="button" class="btn btn-outline-danger w-100 codigo-remover" title="Remover código" aria-label="Remover código"><i class="fas fa-trash-alt"></i></button></div></div>
            </div>
        </div>`;
}

function desenharCodigos() {
    $("#codigos_extras_qtd").text(codigos.length).toggleClass("d-none", !codigos.length);
    $("#lista_codigos_extras").html(`<div class="lista-editavel">${codigos.map(linhaCodigo).join("")}</div>${codigos.length ? "" : '<p class="text-muted mb-0 sem-codigos">Nenhum código extra.</p>'}`);
    travar($("#lista_codigos_extras input"), avisoDe("produto_codigos_extras", "codigos"));
}

async function carregarCodigos() {
    const r = await api_requisicao("GET", url("/codigos_extras"));
    if (!r.ok) { $("#lista_codigos_extras").html('<p class="text-muted mb-0">Não foi possível carregar os códigos extras.</p>'); return; }
    codigos = r.dados.itens || [];
    desenharCodigos();
}

async function gravarCodigos() {
    const lista = $("#lista_codigos_extras .item-codigo").map(function () {
        return { codigo_extra: String($(this).find(".codigo-extra").val() || "").trim(), codigo_barras: String($(this).find(".codigo-barras").val() || "").trim() };
    }).get();
    const problemas = [];
    const vistos = new Set();
    lista.forEach((c, i) => {
        if (!c.codigo_extra && c.codigo_barras) problemas.push(`Linha ${i + 1}: informe o código extra.`);
        const chave = c.codigo_extra.toLowerCase();
        if (c.codigo_extra && vistos.has(chave)) problemas.push(`O código "${c.codigo_extra}" está repetido.`);
        vistos.add(chave);
    });
    if (problemas.length) return Swal.fire({ icon: "warning", title: "Confira os códigos", html: problemas.map(escapar).join("<br>"), confirmButtonColor: "#1e1d3f" });
    const r = await api_requisicao("PUT", url("/codigos_extras"), { codigos: lista.filter((c) => c.codigo_extra) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os códigos extras");
    toastr["success"](r.dados.message || "Códigos gravados.", "Sucesso");
    codigos = r.dados.itens || codigos;
    desenharCodigos();
}

// ---------- Comissão de montagem ----------

let comissao = { itens: [], empresas: [], setores: [] };

function opcoesSetores(filial, escolhido) {
    const lista = comissao.setores.filter((s) => Number(s.filial) === Number(filial));
    return `<option value="">${filial ? "Escolha o setor" : "Escolha a empresa antes"}</option>${lista.map((s) => `<option value="${s.codigo}"${Number(s.codigo) === Number(escolhido) ? " selected" : ""}>${escapar(s.nome)}</option>`).join("")}`;
}

function linhaComissao(c = { filial: "", setor: "", valor: "" }) {
    return `
        <div class="item-editavel item-comissao">
            <div class="row">
                <div class="col-12 col-md-4"><div class="form-group"><label>Empresa</label>
                    <select class="form-control comissao-empresa"><option value="">Escolha a empresa</option>${comissao.empresas.map((e) => `<option value="${e.filial}"${Number(e.filial) === Number(c.filial) ? " selected" : ""}>${e.filial} - ${escapar(e.nome)}</option>`).join("")}</select>
                </div></div>
                <div class="col-12 col-md-4"><div class="form-group"><label>Setor</label><select class="form-control comissao-setor">${opcoesSetores(c.filial, c.setor)}</select></div></div>
                <div class="col-9 col-md-3"><div class="form-group"><label>Valor (R$)</label><input type="text" inputmode="decimal" class="form-control comissao-valor" autocomplete="off" value="${c.valor ? formatarNumero(c.valor, 7, 2) : ""}"></div></div>
                <div class="col-3 col-md-1 d-flex align-items-end"><div class="form-group w-100"><button type="button" class="btn btn-outline-danger w-100 comissao-remover" title="Remover comissão" aria-label="Remover comissão"><i class="fas fa-trash-alt"></i></button></div></div>
            </div>
        </div>`;
}

function desenharComissao() {
    $("#comissao_montagem_qtd").text(comissao.itens.length).toggleClass("d-none", !comissao.itens.length);
    $("#lista_comissao_montagem").html(`<div class="lista-editavel">${comissao.itens.map(linhaComissao).join("")}</div>${comissao.itens.length ? "" : '<p class="text-muted mb-0 sem-comissao">Nenhuma comissão de montagem.</p>'}`);
    const aviso = avisoDe("produto_comissao_montagem", "comissao");
    if (aviso) {
        $("#lista_comissao_montagem select").prop("disabled", true);
        travar($("#lista_comissao_montagem input"), aviso);
    }
}

async function carregarComissao() {
    const r = await api_requisicao("GET", url("/comissao_montagem"));
    if (!r.ok) { $("#lista_comissao_montagem").html('<p class="text-muted mb-0">Não foi possível carregar a comissão de montagem.</p>'); return; }
    comissao = { itens: r.dados.itens || [], empresas: r.dados.empresas || [], setores: r.dados.setores || [] };
    desenharComissao();
}

async function gravarComissao() {
    const lista = [];
    const problemas = [];
    const vistos = new Set();
    $("#lista_comissao_montagem .item-comissao").each(function (i) {
        const filial = Number($(this).find(".comissao-empresa").val()) || 0;
        const setor = Number($(this).find(".comissao-setor").val()) || 0;
        const valor = lerNumero($(this).find(".comissao-valor").val());
        if (!filial) problemas.push(`Linha ${i + 1}: escolha a empresa.`);
        else if (!setor) problemas.push(`Linha ${i + 1}: escolha o setor.`);
        else if (Number.isNaN(valor) || valor <= 0) problemas.push(`Linha ${i + 1}: informe um valor maior que zero.`);
        else if (vistos.has(`${filial}:${setor}`)) problemas.push(`Linha ${i + 1}: empresa e setor já estão na lista.`);
        vistos.add(`${filial}:${setor}`);
        lista.push({ filial, setor, valor });
    });
    if (problemas.length) return Swal.fire({ icon: "warning", title: "Confira a comissão", html: problemas.map(escapar).join("<br>"), confirmButtonColor: "#1e1d3f" });
    const r = await api_requisicao("PUT", url("/comissao_montagem"), { comissoes: lista });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a comissão de montagem");
    toastr["success"](r.dados.message || "Comissão gravada.", "Sucesso");
    comissao.itens = r.dados.itens || comissao.itens;
    desenharComissao();
}

// ---------- Classificação do produto ----------

let classificacao = null;

function desenharClassificacao() {
    const c = classificacao;
    $("#classificacao_produto_qtd").text(c ? "1" : "").toggleClass("d-none", !c);
    $("#btn_remover_classificacao").toggleClass("d-none", !c);
    if (!c) { $("#classificacao_atual").html('<p class="text-muted mb-0">Produto sem classificação.</p>'); return; }
    $("#classificacao_atual").html(`
        <div class="grid-titulo">${escapar(c.nome || `Classificação ${c.id} (não encontrada)`)}${c.ativo === "N" ? ' <span class="badge badge-secondary">Inativa</span>' : ""}</div>
        <div class="grid-subtitulo"><span class="grid-numero">${escapar(c.classificacao || "")}</span>${c.caminho && c.caminho.length ? ` · ${c.caminho.map(escapar).join(" › ")}` : ""}</div>`);
}

async function carregarClassificacao() {
    const r = await api_requisicao("GET", url("/classificacao"));
    if (!r.ok) { $("#classificacao_atual").html('<p class="text-muted mb-0">Não foi possível carregar a classificação.</p>'); return; }
    classificacao = r.dados.classificacao;
    desenharClassificacao();
}

async function gravarClassificacao(id) {
    const r = await api_requisicao("PUT", url("/classificacao"), { classificacao_id: id });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a classificação");
    toastr["success"](r.dados.message || "Classificação gravada.", "Sucesso");
    classificacao = r.dados.classificacao;
    desenharClassificacao();
}

const caminho = (v) => (Array.isArray(v) ? (v.length ? ` · ${v.join(" › ")}` : "") : v ? ` · ${v}` : "");

function escolherClassificacao() {
    abrirBusca({
        titulo: "Classificação do produto",
        endpoint: "/classificacao_produto",
        placeholder: "Nome ou código da classificação",
        ordem: { campo: "classificacao", ordem: "asc" },
        ordemBusca: { campo: "classificacao", ordem: "asc" },
        item: (c) => ({ codigo: c.id, titulo: c.nome, subtitulo: `${c.classificacao} · nível ${c.nivel}${caminho(c.caminho)}` }),
        aoSelecionar: (c) => gravarClassificacao(c.id),
        aoLimpar: () => gravarClassificacao(0),
        temValor: () => !!classificacao,
    });
}

// ---------- Ligação ----------

function ligar() {
    // Estas seções gravam sozinhas: os eventos não chegam ao formulário do cadastro (não marcam "alterações não salvas",
    // Enter não aciona o Salvar e a formatação de números do formulário não age aqui)
    $("#produto_setores, #produto_codigos_extras, #produto_comissao_montagem, #produto_classificacao").on("input change keydown focusout", (e) => {
        if (e.type === "keydown" && e.key === "Enter" && $(e.target).is("input")) e.preventDefault();
        e.stopPropagation();
    });
    // Setores
    $("#lista_setores_produto").on("click", ".setor-historico", function () { historicoSetor($(this).closest(".item-editavel")); });
    $("#lista_setores_produto").on("blur", ".setor-minimo", function () {
        const n = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(n) || n < 0);
        if (!Number.isNaN(n) && String($(this).val()).trim()) $(this).val(qtd(n));
    });
    $("#btn_gravar_setores").on("click", () => {
        const aviso = avisoDe("produto_setores", "local") && avisoDe("produto_setores", "minimo");
        if (aviso) return negar(avisoDe("produto_setores", "local"));
        gravarSetores();
    });
    // Códigos extras
    const avisoCodigos = avisoDe("produto_codigos_extras", "codigos");
    botaoTravado($("#btn_incluir_codigo_extra, #btn_gravar_codigos_extras"), avisoCodigos);
    $("#btn_incluir_codigo_extra").on("click", () => {
        if (avisoCodigos) return negar(avisoCodigos);
        $("#lista_codigos_extras .sem-codigos").remove();
        $("#lista_codigos_extras .lista-editavel").append(linhaCodigo());
        $("#lista_codigos_extras .codigo-extra").last().trigger("focus");
    });
    $("#lista_codigos_extras").on("click", ".codigo-remover", function () {
        if (avisoCodigos) return negar(avisoCodigos);
        $(this).closest(".item-codigo").remove();
    });
    $("#btn_gravar_codigos_extras").on("click", () => (avisoCodigos ? negar(avisoCodigos) : gravarCodigos()));
    // Comissão de montagem
    const avisoComissao = avisoDe("produto_comissao_montagem", "comissao");
    botaoTravado($("#btn_incluir_comissao, #btn_gravar_comissao"), avisoComissao);
    $("#btn_incluir_comissao").on("click", () => {
        if (avisoComissao) return negar(avisoComissao);
        $("#lista_comissao_montagem .sem-comissao").remove();
        $("#lista_comissao_montagem .lista-editavel").append(linhaComissao());
    });
    $("#lista_comissao_montagem").on("change", ".comissao-empresa", function () {
        $(this).closest(".item-comissao").find(".comissao-setor").html(opcoesSetores($(this).val(), 0));
    });
    $("#lista_comissao_montagem").on("click", ".comissao-remover", function () {
        if (avisoComissao) return negar(avisoComissao);
        $(this).closest(".item-comissao").remove();
    });
    $("#lista_comissao_montagem").on("blur", ".comissao-valor", function () {
        const n = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(n) || n < 0);
        if (!Number.isNaN(n) && String($(this).val()).trim()) $(this).val(formatarNumero(n, 7, 2));
    });
    $("#btn_gravar_comissao").on("click", () => (avisoComissao ? negar(avisoComissao) : gravarComissao()));
    // Classificação
    const avisoClassificacao = avisoDe("produto_classificacao", "classificacao");
    botaoTravado($("#btn_escolher_classificacao, #btn_remover_classificacao"), avisoClassificacao);
    $("#btn_escolher_classificacao").on("click", () => (avisoClassificacao ? negar(avisoClassificacao) : escolherClassificacao()));
    $("#btn_remover_classificacao").on("click", async () => {
        if (avisoClassificacao) return negar(avisoClassificacao);
        const r = await Swal.fire({ icon: "question", title: "Tirar a classificação do produto?", showCancelButton: true, confirmButtonText: "Tirar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f" });
        if (r.isConfirmed) gravarClassificacao(0);
    });
}

/** modo: create | edit | view; codigo: o código do produto na rota da API. Carrega cada seção ao abrir. */
export function iniciarSecoesDesktop(modo, codigo) {
    if (!document.getElementById("produto_setores")) return;
    iniciarCargas(modo, codigo);
    if (modo !== "create" && codigo) {
        produto = codigo;
        ligar();
        const umaVez = (seletor, carregar) => {
            let feito = false;
            $(seletor).on("show.bs.collapse", () => { if (!feito) { feito = true; carregar(); } });
        };
        umaVez("#secao_setores", carregarSetores);
        umaVez("#secao_codigos_extras", carregarCodigos);
        umaVez("#secao_comissao_montagem", carregarComissao);
        umaVez("#secao_classificacao", carregarClassificacao);
    }
    // Links com #setores, #codigos_extras ou #comissao_montagem: abre a seção e rola até ela
    const ancora = { "#setores": "#secao_setores", "#codigos_extras": "#secao_codigos_extras", "#comissao_montagem": "#secao_comissao_montagem", "#classificacao": "#secao_classificacao" }[location.hash];
    if (ancora) {
        $(ancora).collapse("show");
        setTimeout(() => $(ancora).closest(".card")[0]?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    }
}
