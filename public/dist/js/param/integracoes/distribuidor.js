import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { abrirTelaFiltrada } from "../../helpers/acoes_registro.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";

/*
 * Parâmetros e Configurações > Integrações > API Distribuidor — página única no padrão de formulário (molde: Commerceplus).
 * Empresas: as liberadas ao usuário com a API Distribuidor ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/distribuidor/empresa/:id (os setores do estoque trocam a lista inteira) e as formas de pagamento em
 * PUT .../pagamentos; "Testar conexão" (POST /integracao/distribuidor/testar) pede um token e lê os pedidos de hoje;
 * "Sincronizar pedidos" (POST .../sincronizar, 1069.02); log em GET .../log. Fila de envio em GET .../fila: reenviar, "Enviar
 * agora" e "Enviar todos os produtos" com 1069.03, excluir com 1069.04 (DELETE .../fila).
 * A senha e o identificador nunca voltam da API: em branco, mantêm os atuais.
 */

let empresa = null;
let atual = null;
let alterado = false;
let formasAlteradas = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], formasVistas: [] };
let logOffset = 0;
let filaOffset = 0;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
// "AAAA-MM-DD HH:MM:SS" → "DD/MM/AAAA HH:MM"
const dataHoraBr = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}` : "");
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#ds_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=ds_processado]:checked").val() === "WEB";
    $("#ds_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos (a cada 5 minutos, relendo os últimos 3 dias, e pelo botão "Sincronizar pedidos") e envia os produtos, se o envio estiver ligado. <b>Não use mais o botão de leitura dos pedidos do SAX desktop nesta empresa</b>: ele continua lá e importaria os mesmos pedidos de novo.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: os pedidos entram pelo botão de leitura de lá. O Maestria ERP não lê pedidos nem envia produtos desta empresa.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
    ]);
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    $("#ds_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input ds-setor" id="ds_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="ds_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#ds_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "Escolha");
    opcoes("#ds_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#ds_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#ds_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#ds_ativo").prop("checked", c.ativo === "S");
    $(`input[name=ds_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#ds_url").val(c.url || "");
    $("#ds_usuario").val(c.usuario || "");
    $("#ds_senha").val("").attr("placeholder", c.possui_senha ? (c.acesso_do_desktop ? "•••••• a do SAX desktop" : "•••••• configurada") : "Não configurada");
    $("#ds_identificador").val("").attr("placeholder", c.possui_identificador ? (c.acesso_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    $("#ds_situacao").val(c.situacao_pedido || "ORCAMENTO");
    $("#ds_sku").val(c.sku_produto || "CODIGO");
    $("#ds_status_cancelados").val(c.status_cancelados || "");
    $("#ds_comissao").val(c.produto_comissao_id || "");
    $("#ds_comissao_texto").val(c.produto_comissao_id ? `${c.produto_comissao_id} - ${c.produto_comissao_nome || ""}` : "");
    $("#ds_enviar_produtos").prop("checked", c.enviar_produtos === "S");
    $("#ds_vendedor").val(c.vendedor_padrao_id || "");
    $("#ds_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    valorSelect("#ds_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#ds_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#ds_tipo_padrao", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#ds_forma_padrao", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    $("#ds_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL");
    $(".ds-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#ds_setor_${s.setor}`).length) $("#ds_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ds-setor" id="ds_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="ds_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#ds_setor_${s.setor}`).prop("checked", true);
    });
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à API Distribuidor estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o acesso não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#ds_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#ds_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#ds_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=ds_processado]:checked").val() || "DESKTOP",
        url: $("#ds_url").val().trim(), usuario: $("#ds_usuario").val().trim(),
        situacao_pedido: $("#ds_situacao").val(), sku_produto: $("#ds_sku").val(), status_cancelados: $("#ds_status_cancelados").val().trim(),
        produto_comissao_id: n("#ds_comissao"), vendedor_padrao_id: n("#ds_vendedor"), setor_pedido_id: n("#ds_setor"),
        tipo_recebimento_padrao_id: n("#ds_tipo_padrao"), forma_pagamento_padrao_id: n("#ds_forma_padrao"),
        enviar_produtos: $("#ds_enviar_produtos").is(":checked") ? "S" : "N", calculo_estoque: $("#ds_calculo_estoque").val(), tabela_preco_produto_id: n("#ds_tabela_produto"),
        setores_estoque: $(".ds-setor:checked").map(function () { return Number($(this).val()); }).get(),
    };
    for (const k of ["senha", "identificador"]) { const v = $(`#ds_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d, formas) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["ds_url", "Endereço da API: comece com https://"]);
    if (d.status_cancelados && !/^[\d\s,;]+$/.test(d.status_cancelados)) pendencias.push(["ds_status_cancelados", "Status de cancelado: informe só números, separados por vírgula"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["ds_url", "Para ligar, informe o endereço da API"]);
        if (!d.usuario) pendencias.push(["ds_usuario", "Para ligar, informe o usuário"]);
        if (!d.senha && !(atual && atual.possui_senha)) pendencias.push(["ds_senha", "Para ligar, informe a senha"]);
        if (!d.identificador && !(atual && atual.possui_identificador)) pendencias.push(["ds_identificador", "Para ligar, informe o identificador"]);
    }
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if (!d.vendedor_padrao_id) pendencias.push(["ds_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (!d.setor_pedido_id) pendencias.push(["ds_setor", "Para importar pelo Maestria ERP, escolha o setor de estoque dos pedidos"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["ds_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
        if (d.enviar_produtos === "S" && !d.tabela_preco_produto_id) pendencias.push(["ds_tabela_produto", "Para enviar os produtos, escolha a tabela de preços"]);
        if (d.enviar_produtos === "S" && !d.setores_estoque.length) pendencias.push(["ds_setores_estoque", "Para enviar os produtos, marque ao menos um setor de estoque"]);
    }
    const vistas = new Set();
    formas.forEach((f, i) => {
        const nome = f.forma || `da linha ${i + 1}`;
        if (!/^[1-9]\d{0,8}$/.test(f.forma)) pendencias.push(["ds_formas", `Forma ${nome}: informe o código no distribuidor (número)`]);
        if (!f.forma_pagamento_id) pendencias.push(["ds_formas", `Forma ${nome}: escolha a forma de pagamento do Maestria ERP`]);
        if (f.forma && vistas.has(f.forma)) pendencias.push(["ds_formas", `Forma ${nome} repetida`]);
        vistas.add(f.forma);
    });
    $("#form_distribuidor .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#ds_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_ds_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_ds_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso ao distribuidor...');
    const corpo = { empresa_id: empresa, url: d.url, usuario: d.usuario };
    for (const k of ["senha", "identificador"]) if (d[k]) corpo[k] = d[k];
    const r = await api_requisicao("POST", "/integracao/distribuidor/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#ds_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    listas.formasVistas = (t.formas || []).map(Number);
    avisarFormas();
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${Number(t.pedidos).toLocaleString("pt-BR")} pedido(s) hoje no distribuidor.${(t.formas || []).length ? ` Formas de pagamento vistas: ${escapar(t.formas.join(", "))}.` : ""}${(t.status || []).length ? ` Status vistos: ${escapar(t.status.join(", "))}.` : ""}`
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------------ formas de pagamento

let semLigacao = [];

function linhaForma(m = {}) {
    const lista = (itens, escolhido, texto, rotulo) => {
        const id = Number(escolhido) || 0;
        const extra = id && !itens.some((x) => Number(x.codigo) === id) ? `<option value="${id}" selected>${id} (inativo)</option>` : "";
        return `<option value="">${rotulo}</option>${extra}` + itens.map((x) => `<option value="${x.codigo}" ${id === Number(x.codigo) ? "selected" : ""}>${escapar(`${x.codigo} - ${texto(x)}`)}</option>`).join("");
    };
    return `<tr>
        <td><input type="text" class="form-control form-control-sm f-forma" maxlength="9" inputmode="numeric" value="${escapar(m.forma || "")}" aria-label="Código no distribuidor"></td>
        <td><input type="text" class="form-control form-control-sm f-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm f-forma-sax" aria-label="Forma de pagamento no Maestria ERP">${lista(listas.formas, m.forma_pagamento_id, (f) => f.descricao, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm f-tipo" aria-label="Tipo de recebimento">${lista(listas.tipos, m.tipo_recebimento_id, (t) => t.nome, "O padrão")}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-forma-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFormaVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhuma ligação: cada pedido usa a forma do Maestria ERP com o mesmo código.</td></tr>';

async function carregarFormas() {
    const r = await api_requisicao("GET", `/integracao/distribuidor/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#ds_formas").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar as formas de pagamento.</td></tr>');
    const lista = r.dados.data || [];
    $("#ds_formas").html(lista.length ? lista.map(linhaForma).join("") : linhaFormaVazia());
    semLigacao = r.dados.formas_sem_ligacao || [];
    formasAlteradas = false;
    avisarFormas();
}

/** Códigos vistos (nos pedidos lidos e no teste) sem ligação e sem forma de mesmo código no Maestria ERP. */
function avisarFormas() {
    const usadas = new Set(formasDaTela().map((f) => String(f.forma)));
    const noSax = new Set(listas.formas.map((f) => String(f.codigo)));
    const vistas = new Map(semLigacao.filter((s) => !s.forma_sax).map((s) => [String(s.forma), s.pedidos]));
    listas.formasVistas.forEach((f) => { if (!noSax.has(String(f)) && !vistas.has(String(f))) vistas.set(String(f), 0); });
    const faltam = [...vistas].filter(([f]) => !usadas.has(f));
    $("#ds_sem_ligacao").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Formas do distribuidor que o Maestria ERP não reconhece</b>: ${faltam.map(([f, q]) => `<a href="#" class="f-adicionar text-dark font-weight-bold" data-forma="${escapar(f)}">${escapar(f)}</a>${q ? ` (${q} pedido(s))` : ""}`).join(", ")}. Clique para ligar.`
        : "");
}

function formasDaTela() {
    return $("#ds_formas tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma: $l.find(".f-forma").val()?.trim() || "", descricao: $l.find(".f-descricao").val()?.trim() || "", forma_pagamento_id: Number($l.find(".f-forma-sax").val()) || null, tipo_recebimento_id: Number($l.find(".f-tipo").val()) || null };
    }).get().filter((m) => m.forma || m.forma_pagamento_id || m.tipo_recebimento_id);
}

function adicionarForma(forma = "") {
    $("#ds_formas tr.vazio").remove();
    $("#ds_formas").append(linhaForma({ forma }));
    $("#ds_formas tr:last").find(forma ? ".f-forma-sax" : ".f-forma").trigger("focus");
    formasAlteradas = true;
    avisarFormas();
}

// ------------------------------------------------------------------------------------------------ fila

const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", nao_enviado: "badge-secondary" };

function marcadosFila() {
    return $(".ds-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#ds_fila").empty(); $("#ds_fila_todos").prop("checked", false); }
    const situacao = $("#ds_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/distribuidor/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#ds_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#ds_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="ds-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#ds_fila tr").length) $("#ds_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: o distribuidor está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#ds_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/distribuidor/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/distribuidor/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#ds_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/distribuidor/empresa/${empresa}`);
    if (!c.ok) {
        $("#ds_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_ds_salvar")) return;
    const d = dadosTela();
    const formas = formasDaTela();
    if (!validar(d, formas)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos do distribuidor desta empresa. Os que o SAX desktop já importou não entram de novo.<br><br><b>Não use mais o botão de leitura dos pedidos do SAX desktop nesta empresa</b>: ele continua lá e importaria os mesmos pedidos outra vez.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_ds_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/distribuidor/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (formasAlteradas) {
        const p = await api_requisicao("PUT", `/integracao/distribuidor/empresa/${empresa}/pagamentos`, { formas });
        if (!p.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(p, "A configuração foi salva, mas as formas de pagamento não"); }
        formasAlteradas = false;
    }
    $b.prop("disabled", false);
    toastr.success("Integração API Distribuidor salva.");
    await carregar();
    carregarFormas();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || formasAlteradas) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/distribuidor/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/distribuidor/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#ds_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/distribuidor/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#ds_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#ds_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#ds_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#ds_log tr").length) $("#ds_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#ds_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_distribuidor").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#ds_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a API Distribuidor ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "distribuidor");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A API Distribuidor não está ativada", "Nenhuma empresa liberada para você tem a API Distribuidor ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A API Distribuidor não está ativada para esta empresa", `A empresa ${pedida} não tem a API Distribuidor ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#ds_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/distribuidor/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/distribuidor/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#ds_link_erros").attr("href", `${base()}/param/integracoes/distribuidor/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#ds_link_alterados").on("click", (e) => {
        e.preventDefault();
        abrirTelaFiltrada({ chave: "distribuidor_pedidos", rota: `param/integracoes/distribuidor/pedidos?empresa=${encodeURIComponent(empresa)}`, condicao: { op: "E", itens: [{ campo: "alterado", operador: "sim" }] } });
    });
    $("#ds_link_pendencia").attr("href", `${base()}/param/integracoes/distribuidor/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/distribuidor/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_distribuidor").removeClass("d-none");

    $("#form_distribuidor").on("input change", ".campo-ds", () => { alterado = true; });
    $("input[name=ds_processado]").on("change", avisoTrava);
    const campoBusca = (campo, buscar, textoDe, titulo) => buscar({
        titulo, aoSelecionar: (x) => { $(`#ds_${campo}`).val(x.codigo); $(`#ds_${campo}_texto`).val(textoDe(x)); alterado = true; },
        aoLimpar: () => { $(`#ds_${campo}, #ds_${campo}_texto`).val(""); alterado = true; }, temValor: () => !!$(`#ds_${campo}`).val(),
    });
    $("#btn_vendedor").on("click", () => campoBusca("vendedor", buscarColaborador, textoColaborador, "Vendedor padrão dos pedidos do distribuidor"));
    $("#btn_comissao").on("click", () => campoBusca("comissao", buscarProduto, textoProduto, "Produto da comissão do integrador"));
    // Formas de pagamento
    $("#btn_forma_nova").on("click", () => { if (!bloqueado("#btn_forma_nova")) adicionarForma(); });
    $("#ds_formas").on("click", ".btn-forma-remover", function () { $(this).closest("tr").remove(); if (!$("#ds_formas tr").length) $("#ds_formas").html(linhaFormaVazia()); formasAlteradas = true; avisarFormas(); })
        .on("input change", "input, select", () => { formasAlteradas = true; })
        .on("change", ".f-forma", avisarFormas);
    $("#ds_sem_ligacao").on("click", ".f-adicionar", function (e) {
        e.preventDefault();
        if (!bloqueado("#btn_forma_nova")) adicionarForma(String($(this).data("forma")));
    });
    $("#ds_setores_estoque").on("change", ".ds-setor", () => { alterado = true; });
    $("#btn_ds_testar").on("click", testar);
    $("#btn_ds_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#ds_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#ds_fila").on("change", ".ds-fila-item", atualizarBotoesFila);
    $("#ds_fila_todos").on("change", function () { $(".ds-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_conferir").on("click", async () => {
        if (bloqueado("#btn_fila_conferir")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar todos os produtos?", text: "Todos os produtos marcados para o distribuidor entram na fila e vão nos próximos minutos, com o preço e o estoque atuais.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_conferir", "POST", "/conferir", {}, "Não foi possível pôr os produtos na fila");
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado ao distribuidor. Para enviar de novo, use \"Enviar todos os produtos\" ou o \"Enviar agora\" do produto.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#ds_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || formasAlteradas) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarFormas();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_distribuidor", registroId: empresa });
}

$(iniciar);
