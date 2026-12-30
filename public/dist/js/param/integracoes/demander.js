import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Demander — página única no padrão de formulário (molde: Loja Integrada).
 * Empresas: as liberadas ao usuário com a Demander ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/demander/empresa/:id (inclui tipos de pedido × status e faturamento por empresa, que trocam a
 * lista inteira); "Testar conexão" (POST /integracao/demander/testar) lê o arquivo da última hora sem importar nada;
 * "Sincronizar pedidos" (POST .../sincronizar, 433.94); log em GET .../log.
 * O token nunca volta da API: em branco, mantém o atual. A Demander aceita 2 chamadas a cada 5 minutos: o teste e a
 * sincronização gastam essa janela (a API responde 429 com o tempo de espera).
 */

let empresa = null;
let atual = null;
let alterado = false;
const listas = { status: [], tipos: [], setores: [], tabelas: [], centros: [], empresas: [], transacoes: [], series: [], planos: [] };
const SWITCHES = ["importar_orcamentos", "importar_pedidos", "orcamento_para_pedido", "pedido_para_cancelado", "separar_automaticamente",
    "transportadora_do_cliente", "automatica_desktop", "aviso_faturamento"];
const SELECTS = ["status_pedido_id", "setor_estoque_id", "centro_custo_id", "tabela_preco_padrao_id", "tipo_pedido_padrao_id"];
// "Faturar e receber" (gravado pelo desktop) não é tratado na Demander: aparece só na linha que já o tem, e vale como "Faturar"
const FATURAR = { FATURAR: "Faturar", FATURAR_TRANSMITIR: "Faturar e transmitir (NF-e/NFC-e)" };
const FATURAR_RECEBER = "Faturar e receber (vale como Faturar)";
let logOffset = 0;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
// "AAAA-MM-DD HH:MM:SS" (horário de Brasília) ⇄ campo datetime-local
const dataHoraBr = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}` : "");
const paraCampo = (v) => (v ? String(v).slice(0, 16).replace(" ", "T") : "");
const doCampo = (v) => (v ? `${v.replace("T", " ")}:00`.slice(0, 19) : null);
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");
const numero = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#dm_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=dm_processado]:checked").val() === "WEB";
    $("#dm_bloco_automatica").toggleClass("d-none", web);
    $("#dm_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da Demander (a cada 5 minutos e pelo botão "Sincronizar pedidos"). Ao salvar, a integração automática do SAX desktop desta empresa é desligada, para o mesmo pedido não entrar duas vezes. Os pedidos que o SAX desktop já importou continuam valendo.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa. O Maestria ERP não lê pedidos desta empresa.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [status, tipos, setores, tabelas, centros, empresas, transacoes, series, planos] = await Promise.all([
        pegar("/status/", { situacao: "" }), pegar("/tipo_pedido/", { limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }),
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/centro_custo/"),
        api_get("/transacoes/empresas", {}).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []),
        pegar("/transacoes/", { limit: 500 }), pegar("/serie/"), pegar("/plano_financeiro/", { limit: 1000 }),
    ]);
    listas.status = status;
    listas.tipos = tipos.filter((t) => Number(t.ativo) !== 0);
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.centros = centros.filter((c) => c.ativo !== "N");
    listas.empresas = empresas;
    listas.transacoes = transacoes.filter((t) => t.ent_sai === "S");
    listas.series = series;
    listas.planos = planos.filter((p) => p.ativo !== "N" && p.tipo !== "S");
    opcoes("#dm_status_pedido_id", listas.status, (s) => `${s.codigo} - ${s.descricao}`, "Nenhum");
    opcoes("#dm_setor_estoque_id", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "Escolha");
    opcoes("#dm_centro_custo_id", listas.centros, (c) => `${c.codigo} - ${c.nome}`, "Nenhum");
    opcoes("#dm_tabela_preco_padrao_id", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#dm_tipo_pedido_padrao_id", listas.tipos, (t) => `${t.codigo} - ${t.tipo}`, "Nenhum");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

// ------------------------------------------------------------------------------- tipos de pedido × status

function select(classe, rotulo, lista, texto, valor, vazio = "Escolha") {
    const tem = valor && lista.some((x) => Number(x.codigo) === Number(valor));
    return `<select class="form-control form-control-sm ${classe}" aria-label="${rotulo}"><option value="">${vazio}</option>${valor && !tem ? `<option value="${escapar(valor)}" selected>${escapar(valor)}</option>` : ""}${lista.map((x) => `<option value="${x.codigo}" ${Number(valor) === Number(x.codigo) ? "selected" : ""}>${escapar(texto(x))}</option>`).join("")}</select>`;
}

function linhaTipo(t = {}) {
    return `<tr>
        <td>${select("t-tipo", "Tipo de pedido", listas.tipos, (x) => `${x.codigo} - ${x.tipo}`, t.tipo_pedido_id)}</td>
        <td>${select("t-status", "Status no Maestria ERP", listas.status, (x) => `${x.codigo} - ${x.descricao}`, t.status_id)}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaTipoVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum tipo: os pedidos entram com o status padrão.</td></tr>';

// ---------------------------------------------------------------------------------- faturamento por empresa

function linhaFaturamento(f = {}) {
    const transacoes = listas.transacoes.filter((t) => !f.empresa_id || Number(t.filial) === Number(f.empresa_id));
    return `<tr>
        <td>${select("f-empresa", "Empresa", listas.empresas, (x) => `${x.codigo} - ${x.nome}`, f.empresa_id)}</td>
        <td><select class="form-control form-control-sm f-faturar" aria-label="Ação">${Object.entries(f.faturar === "FATURAR_RECEBER" ? { ...FATURAR, FATURAR_RECEBER } : FATURAR).map(([v, t]) => `<option value="${v}" ${(f.faturar || "FATURAR") === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
        <td>${select("f-transacao", "Transação", transacoes, (x) => `${x.codigo} - ${x.nome}`, f.transacao_id)}</td>
        <td>${select("f-serie", "Série", listas.series, (x) => `${x.codigo} - ${x.nome}${x.filial ? ` (empresa ${x.filial})` : ""}`, f.serie_id)}</td>
        <td>${select("f-plano", "Plano financeiro", listas.planos, (x) => `${x.codigo} - ${x.nome}`, f.plano_financeiro_id, "Nenhum")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFaturamentoVazia = () => '<tr class="vazio"><td colspan="6" class="text-muted">Nenhuma empresa configurada para o faturamento automático.</td></tr>';

// -------------------------------------------------------------------------------------------- tela

function preencher(c) {
    atual = c;
    $("#dm_ativo").prop("checked", c.ativo === "S");
    $(`input[name=dm_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#dm_url").val(c.url || "");
    $("#dm_token").val("").attr("placeholder", c.possui_token ? (c.token_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    for (const k of SWITCHES) $(`#dm_${k}`).prop("checked", c[k] === "S");
    for (const k of SELECTS) valorSelect(`#dm_${k}`, c[k], c[k.replace(/_id$/, "_nome")] ? `${c[k]} - ${c[k.replace(/_id$/, "_nome")]}` : c[k]);
    $("#dm_status_orcamento_demander").val(c.status_orcamento_demander ?? "");
    $("#dm_status_pedido_demander").val(c.status_pedido_demander ?? "");
    for (const k of ["observacao_interna", "observacao_cliente", "observacao_integracao"]) $(`#dm_${k}`).val(c[k] || "OBSERVACAO_1");
    $("#dm_tipos").html((c.tipos_pedido || []).map(linhaTipo).join("") || linhaTipoVazia());
    $("#dm_faturamentos").html((c.faturamentos || []).map(linhaFaturamento).join("") || linhaFaturamentoVazia());
    $("#dm_ler_desde").val(paraCampo(c.ultima_leitura));
    $("#dm_ultima_leitura").text(c.ultima_leitura ? dataHoraBr(c.ultima_leitura) : "ainda não lidos");
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à Demander estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o token não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#dm_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    contagens(c.contagens);
    prontaEntrega(c.pronta_entrega || {});
    estado(c);
    avisoTrava();
    alterado = false;
}

/** Cartão "Pronta entrega": endereço para a Demander, parâmetros da API que podem enviar e o último recebimento. */
function prontaEntrega(pe) {
    // api_url (global de api_config.js) já leva /cnpj/<cnpj> quando a instalação atende várias empresas
    const raiz = (typeof api_url !== "undefined" ? String(api_url) : "").replace(/\/$/, "");
    $("#dm_pe_url").val(raiz ? `${raiz}/integracao/demander/pronta-entrega` : "");
    $("#dm_pe_qtd").text(Number(pe.pedidos_recebidos || 0).toLocaleString("pt-BR"));
    $("#dm_link_pronta_entrega").attr("href", `${base()}/param/integracoes/demander/pedidos?origem=PRONTA_ENTREGA&empresa=${encodeURIComponent(empresa)}`);
    const lista = pe.parametros || [];
    $("#dm_pe_parametros").html(lista.length
        ? lista.map((p) => `<li class="mb-1"><i class="fas fa-key text-muted mr-1"></i><b>${escapar(p.descricao || `Parâmetro ${p.id}`)}</b> <span class="text-muted">· usuário ${escapar(p.usuario)}</span>${p.empresas_ativas > 1
            ? ` <span class="badge badge-warning" title="A Demander só pode enviar por um parâmetro que libere uma empresa com a integração ativa">libera ${p.empresas_ativas} empresas com a Demander: restrinja a uma</span>` : ""}</li>`).join("")
        : '<li class="text-muted">Nenhum parâmetro ativo com usuário e senha libera esta empresa. Cadastre em Parâmetros &gt; Parâmetros da API, na seção "Acesso da Demander".</li>');
    const u = pe.ultimo_recebimento;
    $("#dm_pe_ultimo").html(u ? `${dataHoraBr(u.data)} <span class="badge ${u.status >= 400 ? "badge-danger" : "badge-success"}" title="${escapar(u.resumo || "")}">${u.status}</span>` : "nenhum ainda");
}

function contagens(cont = {}) {
    $("#dm_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

function dadosTela() {
    const d = {
        ativo: $("#dm_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=dm_processado]:checked").val() || "DESKTOP",
        url: $("#dm_url").val().trim(), ultima_leitura: doCampo($("#dm_ler_desde").val()),
        status_orcamento_demander: numero($("#dm_status_orcamento_demander").val()), status_pedido_demander: numero($("#dm_status_pedido_demander").val()),
        tipos_pedido: $("#dm_tipos tr").not(".vazio").map(function () {
            return { tipo_pedido_id: numero($(this).find(".t-tipo").val()), status_id: numero($(this).find(".t-status").val()) };
        }).get(),
        faturamentos: $("#dm_faturamentos tr").not(".vazio").map(function () {
            const $l = $(this);
            return { empresa_id: numero($l.find(".f-empresa").val()), faturar: $l.find(".f-faturar").val(), transacao_id: numero($l.find(".f-transacao").val()),
                serie_id: numero($l.find(".f-serie").val()), plano_financeiro_id: numero($l.find(".f-plano").val()) };
        }).get(),
    };
    for (const k of SWITCHES) d[k] = $(`#dm_${k}`).is(":checked") ? "S" : "N";
    for (const k of SELECTS) d[k] = numero($(`#dm_${k}`).val());
    for (const k of ["observacao_interna", "observacao_cliente", "observacao_integracao"]) d[k] = $(`#dm_${k}`).val();
    const token = $("#dm_token").val().trim();
    if (token) d.token = token;
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["dm_url", "Endereço (URL): comece com https://"]);
    if (d.status_orcamento_demander !== null && d.status_orcamento_demander === d.status_pedido_demander) pendencias.push(["dm_status_pedido_demander", "Os códigos de status de orçamento e de pedido na Demander precisam ser diferentes"]);
    if (d.ativo === "S") {
        if (!d.token && !(atual && atual.possui_token)) pendencias.push(["dm_token", "Para ligar, informe o token da Demander"]);
        if (d.processado_por === "WEB") {
            if (!d.setor_estoque_id) pendencias.push(["dm_setor_estoque_id", "Para importar pelo Maestria ERP, escolha o setor de estoque"]);
            if (d.importar_orcamentos === "N" && d.importar_pedidos === "N" && d.orcamento_para_pedido === "N") pendencias.push(["dm_importar_orcamentos", "Marque ao menos \"Importar orçamentos\", \"Importar pedidos\" ou \"Atualizar orçamentos para pedidos\""]);
            if (d.importar_orcamentos === "S" && d.status_orcamento_demander === null) pendencias.push(["dm_status_orcamento_demander", "Com \"Importar orçamentos\", informe o status de orçamento na Demander"]);
            if ((d.importar_pedidos === "S" || d.orcamento_para_pedido === "S") && d.status_pedido_demander === null) pendencias.push(["dm_status_pedido_demander", "Com \"Importar pedidos\" ou \"Atualizar orçamentos para pedidos\", informe o status de pedido na Demander"]);
        }
    }
    const tipos = new Set();
    d.tipos_pedido.forEach((t, i) => {
        if (!t.tipo_pedido_id) pendencias.push(["dm_tipos", `Tipos de pedido, linha ${i + 1}: escolha o tipo de pedido`]);
        if (!t.status_id) pendencias.push(["dm_tipos", `Tipos de pedido, linha ${i + 1}: escolha o status`]);
        if (t.tipo_pedido_id && tipos.has(t.tipo_pedido_id)) pendencias.push(["dm_tipos", `Tipo de pedido ${t.tipo_pedido_id} repetido`]);
        tipos.add(t.tipo_pedido_id);
    });
    const empresas = new Set();
    d.faturamentos.forEach((f, i) => {
        const r = `Faturamento, linha ${i + 1}`;
        if (!f.empresa_id) pendencias.push(["dm_faturamentos", `${r}: escolha a empresa`]);
        if (!f.transacao_id) pendencias.push(["dm_faturamentos", `${r}: escolha a transação`]);
        if (!f.serie_id) pendencias.push(["dm_faturamentos", `${r}: escolha a série`]);
        if (f.empresa_id && empresas.has(f.empresa_id)) pendencias.push(["dm_faturamentos", `Faturamento da empresa ${f.empresa_id} repetido`]);
        empresas.add(f.empresa_id);
    });
    $("#form_demander .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#dm_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

const espera = (s) => (s ? ` Tente de novo em ${Math.ceil(Number(s) / 60)} minuto(s).` : "");

async function testar() {
    if (bloqueado("#btn_dm_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_dm_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à Demander...');
    const corpo = { empresa_id: empresa, url: d.url };
    if (d.token) corpo.token = d.token;
    const r = await api_requisicao("POST", "/integracao/demander/testar", corpo);
    $b.prop("disabled", false);
    const t = r.dados || {};
    if (!r.ok && r.status !== 429) {
        if (r.status === 403) { $("#dm_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.message || "Não foi possível testar.")}`);
    }
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.message)}${escapar(espera(t.esperar_segundos))}`);
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${escapar(t.message)}`
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/demander/empresa/${empresa}`);
    if (!c.ok) {
        $("#dm_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_dm_salvar")) return;
    const d = dadosTela();
    if (!validar(d)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos da Demander desta empresa. <b>A integração automática do SAX desktop desta empresa será desligada</b>, para o mesmo pedido não entrar duas vezes.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_dm_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/demander/empresa/${empresa}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success("Integração Demander salva.");
    await carregar();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/demander/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (r.status === 429) return Swal.fire({ icon: "info", title: "Aguarde a Demander", text: `${(r.dados && r.dados.message) || "A Demander aceita 2 leituras a cada 5 minutos."}${espera(r.dados && r.dados.esperar_segundos)}` });
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const ver = await Swal.fire({
        icon: r.dados.com_erro || r.dados.com_pendencia ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        text: r.dados.message,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/demander/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#dm_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/demander/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#dm_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#dm_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#dm_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#dm_log tr").length) $("#dm_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#dm_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_demander").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#dm_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Demander ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "demander");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Demander não está ativada", "Nenhuma empresa liberada para você tem a Demander ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Demander não está ativada para esta empresa", `A empresa ${pedida} não tem a Demander ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#dm_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/demander/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/demander/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#dm_link_erros").attr("href", `${base()}/param/integracoes/demander/pedidos?situacao=COM_ERRO&empresa=${encodeURIComponent(empresa)}`);
    $("#dm_link_pendencia").attr("href", `${base()}/param/integracoes/demander/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/demander/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_demander").removeClass("d-none");

    $("#form_demander").on("input change", ".campo-dm", () => { alterado = true; });
    $("input[name=dm_processado]").on("change", avisoTrava);
    $("#btn_tipo_novo").on("click", () => {
        if (bloqueado("#btn_tipo_novo")) return;
        $("#dm_tipos tr.vazio").remove();
        $("#dm_tipos").append(linhaTipo());
        $("#dm_tipos tr:last .t-tipo").trigger("focus");
        alterado = true;
    });
    $("#btn_faturamento_novo").on("click", () => {
        if (bloqueado("#btn_faturamento_novo")) return;
        $("#dm_faturamentos tr.vazio").remove();
        $("#dm_faturamentos").append(linhaFaturamento());
        $("#dm_faturamentos tr:last .f-empresa").trigger("focus");
        alterado = true;
    });
    $("#dm_tipos, #dm_faturamentos").on("input change", "select", () => { alterado = true; })
        .on("click", ".btn-remover", function () {
            const $corpo = $(this).closest("tbody");
            $(this).closest("tr").remove();
            if (!$corpo.find("tr").length) $corpo.html($corpo.is("#dm_tipos") ? linhaTipoVazia() : linhaFaturamentoVazia());
            alterado = true;
        });
    // A transação é da empresa da linha
    $("#dm_faturamentos").on("change", ".f-empresa", function () {
        const $l = $(this).closest("tr");
        const empresaLinha = Number($(this).val()) || null;
        const atualTransacao = $l.find(".f-transacao").val();
        const lista = listas.transacoes.filter((t) => !empresaLinha || Number(t.filial) === empresaLinha);
        $l.find(".f-transacao").replaceWith(select("f-transacao", "Transação", lista, (x) => `${x.codigo} - ${x.nome}`, lista.some((t) => String(t.codigo) === atualTransacao) ? atualTransacao : null));
    });
    $("#btn_pe_copiar").on("click", async () => {
        const texto = $("#dm_pe_url").val();
        try { await navigator.clipboard.writeText(texto); toastr.success("Endereço copiado."); } catch (e) { $("#dm_pe_url").trigger("select"); }
    });
    $("#btn_dm_testar").on("click", testar);
    $("#btn_dm_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#dm_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    iniciarHistorico({ tabela: "integracao_demander", registroId: empresa });
}

$(iniciar);
