import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > Wapstore — página única no padrão de formulário (molde: Tray).
 * Empresas: as liberadas ao usuário com a Wapstore ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/wapstore/empresa/:id (os setores do estoque trocam a lista inteira) e as ligações (formas de
 * pagamento e cupons por empresa; canais, fretes e vendedores valem para todas) em PUT .../ligacoes, só as listas mudadas.
 * As situações da loja vêm de GET .../situacoes; "Testar conexão" (POST /integracao/wapstore/testar) sugere os códigos vistos
 * nos últimos pedidos; "Sincronizar pedidos" (POST .../sincronizar, 433.36); situação final (POST .../situacao_final, 433.96);
 * o aviso dos códigos do estoque diferentes do cadastro vem de GET .../codigos; log em GET .../log. Fila de envio em
 * GET .../fila: reenviar, "Enviar agora" e "Enviar estoque e preço de todos" com 433.35, excluir com 433.37.
 * As chaves da loja nunca voltam da API: em branco, mantêm as atuais.
 */

let empresa = null;
let atual = null;
let alterado = false;
const ligacoesAlteradas = new Set();
const listas = { tipos: [], formas: [], setores: [], tabelas: [], situacoes: [], vistos: {} };
const SWITCHES = ["pedido_fila", "consultar_final", "utilizar_vendedor_padrao", "pedido_sem_filial", "frete_cif", "frete_zerado", "separar_produtos", "ipi_incluso", "estoque_ao_importar", "integrar_estoque", "integrar_preco", "integrar_preco_grade", "integrar_preco_kit", "conferencia_noturna", "integrar_produto", "integrar_grade", "integrar_kit", "alterar_produto", "integrar_foto", "integrar_nota", "enviado_ao_faturar", "integrar_reversa"];
const OPCOES = { sincronizar_pedidos: "AUTOMATICA", formato_acesso: "CORPO", calculo_estoque: "ESTOQUE_ATUAL", codigo_estoque: "IDENTIFICACAO_1", formato_produto: "SKU", descricao_produto: "DESCRICAO_ECOMMERCE" };
const SITUACOES = [["status_orcamento_id", "orçamento"], ["status_pedido_id", "pedido"], ["status_cancelado_id", "cancelado"], ["status_final_id", "final"]];
// campo da API → select da tela e o nome usado quando o código não está na lista
const CODIGOS = {
    status_sax_id: ["#ws_status_sax_id", "Status"], setor_pedido_id: ["#ws_setor", "Setor"], tabela_preco_pedido_id: ["#ws_tabela_pedido", "Tabela"],
    tipo_recebimento_padrao_id: ["#ws_tipo_padrao", "Tipo"], forma_pagamento_padrao_id: ["#ws_forma_padrao", "Forma"], tabela_preco_id: ["#ws_tabela_produto", "Tabela"],
    tabela_especial_id: ["#ws_tabela_especial", "Tabela"], caracteristica_tamanho_id: ["#ws_caracteristica_tamanho", "Característica"], caracteristica_largura_id: ["#ws_caracteristica_largura", "Característica"],
    caracteristica_altura_id: ["#ws_caracteristica_altura", "Característica"], caracteristica_comprimento_id: ["#ws_caracteristica_comprimento", "Característica"],
};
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
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o acesso à loja</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#ws_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=ws_processado]:checked").val() === "WEB";
    $("#ws_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja e envia os produtos, as fotos, o estoque, o preço, a nota e o rastreio. Ao salvar, a integração automática do SAX desktop desta empresa é desligada. <b>Não use mais a Wapstore pelo SAX desktop nesta empresa</b>: os dois juntos repetiriam pedidos e envios.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio. O Maestria ERP não lê pedidos nem envia nada desta empresa.');
}

const ACESSO = {
    valido: ["success", "fa-check-circle", "Chaves gravadas. Use \"Testar conexão\" para conferir se a loja as aceita."],
    recusado: ["danger", "fa-times-circle", "A loja recusou as chaves"],
    sem_acesso: ["warning", "fa-exclamation-triangle", "Falta o acesso: informe a chave da API e a chave secreta da loja e salve."],
};

function mostrarAcesso(c) {
    const [tipo, icone, texto] = ACESSO[c.situacao_acesso] || ACESSO.sem_acesso;
    const recusa = c.situacao_acesso === "recusado" ? `${c.acesso_recusado_em ? ` em ${dataHoraBr(c.acesso_recusado_em)}` : ""}. Confira com a Wapstore se elas continuam valendo, informe as chaves novas e salve.` : "";
    const desktop = c.acesso_do_desktop && c.situacao_acesso === "valido" ? " São as chaves gravadas pelo SAX desktop." : "";
    $("#ws_acesso").removeClass("alert-success alert-danger alert-warning alert-info").addClass(`alert-${tipo}`).html(`<i class="fas ${icone} mr-1"></i>${texto}${recusa}${desktop}`);
}

// ------------------------------------------------------------------------------- situações da loja

/** Preenche os selects das situações com as da loja, mantendo o que está escolhido. */
function desenharSituacoes(valores) {
    for (const [campo] of SITUACOES) {
        const v = valores ? valores[campo] : $(`#ws_${campo}`).val();
        opcoes(`#ws_${campo}`, listas.situacoes.map((s) => ({ codigo: s.id, nome: s.nome })), (s) => `${s.codigo} - ${s.nome}`, "Não usa");
        valorSelect(`#ws_${campo}`, v, `Situação ${v}`);
    }
}

async function carregarSituacoes(avisar) {
    if (!atual || !atual.acesso_completo) return avisar ? Swal.fire({ icon: "info", title: "Falta o acesso", text: "Grave o endereço e as chaves da loja para ler as situações dela." }) : null;
    const $b = $("#btn_situacoes").prop("disabled", true);
    const r = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/situacoes`);
    $b.prop("disabled", false);
    if (!r.ok) return avisar ? avisarErroApi(r, "Não foi possível ler as situações da loja") : null;
    listas.situacoes = r.dados.data || [];
    desenharSituacoes();
    if (avisar) toastr.success(`${listas.situacoes.length} situações lidas da loja.`);
}

async function conferirSituacaoFinal() {
    if (bloqueado("#btn_situacao_final")) return;
    if (alterado) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de conferir a situação final." });
    const $b = $("#btn_situacao_final").prop("disabled", true);
    const r = await api_requisicao("POST", `/integracao/wapstore/empresa/${empresa}/situacao_final`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível conferir a situação final");
    Swal.fire({ icon: "success", title: "Situação final conferida", text: r.dados.message });
}

/** Aviso de decisão: quantos produtos usam no estoque um código diferente do cadastro da loja. */
async function conferirCodigos() {
    const q = new URLSearchParams({ codigo_estoque: $("#ws_codigo_estoque").val(), formato_produto: $("#ws_formato_produto").val() });
    const r = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/codigos?${q}`);
    const $a = $("#ws_codigos").addClass("d-none").removeClass("alert-warning alert-success");
    if (!r.ok || !Number(r.dados.produtos)) return;
    const c = r.dados;
    const n = (x) => Number(x || 0).toLocaleString("pt-BR");
    const partes = [];
    if (Number(c.diferentes)) partes.push(`<b>${n(c.diferentes)} de ${n(c.produtos)} produto(s)</b> marcados para a loja usam no estoque e no preço um código diferente do cadastrado na loja, que não vai encontrá-los. Escolha acima o mesmo código do cadastro.`);
    if (Number(c.sem_identificacao)) partes.push(`${n(c.sem_identificacao)} produto(s) sem a Identificação 1.`);
    if (Number(c.repetidas)) partes.push(`${n(c.repetidas)} identificação(ões) repetida(s) em mais de um produto.`);
    $a.removeClass("d-none").addClass(partes.length ? "alert-warning" : "alert-success").html(partes.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i>${partes.join("<br>")}` : `<i class="fas fa-check-circle mr-1"></i>O código é o mesmo do cadastro da loja nos ${n(c.produtos)} produto(s) marcados.`);
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, caracteristicas, caracteristicasGrade, status] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/caracteristica/"), pegar("/carac_grade/"), pegar("/status/", { situacao: "" }),
    ]);
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    $("#ws_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input ws-setor" id="ws_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="ws_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#ws_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#ws_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#ws_tabela_especial", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#ws_tabela_pedido", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#ws_status_sax_id", status.filter((x) => x.ativo !== "N"), (x) => `${x.codigo} - ${x.descricao || x.nome}`, "Nenhum");
    for (const m of ["largura", "altura", "comprimento"]) opcoes(`#ws_caracteristica_${m}`, caracteristicas, (c) => `${c.codigo} - ${c.descricao}`, "Não envia");
    opcoes("#ws_caracteristica_tamanho", caracteristicasGrade, (c) => `${c.codigo} - ${c.descricao}`, "Não informada");
    opcoes("#ws_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#ws_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#ws_ativo").prop("checked", c.ativo === "S");
    $(`input[name=ws_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#ws_url").val(c.url || "");
    mostrarAcesso(c);
    for (const [k, tem] of [["api_key", c.possui_api_key], ["secret_key", c.possui_secret_key]]) $(`#ws_${k}`).val("").attr("placeholder", tem ? "•••••• configurada" : "Não configurada");
    for (const [k, padrao] of Object.entries(OPCOES)) $(`#ws_${k}`).val(c[k] || padrao);
    for (const k of SWITCHES) $(`#ws_${k}`).prop("checked", c[k] === "S");
    $("#ws_limite_pedidos").val(c.limite_pedidos || "");
    $("#ws_quantidade_cancelados").val(c.quantidade_cancelados || 100);
    $("#ws_fator_peso").val(c.fator_peso || 1);
    $("#ws_vendedor").val(c.vendedor_padrao_id || "");
    $("#ws_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    desenharSituacoes(c);
    for (const [campo, [sel, nome]] of Object.entries(CODIGOS)) valorSelect(sel, c[campo], `${nome} ${c[campo]} (inativo)`);
    $("#ws_calculo_estoque").trigger("change");
    $("#ws_formula_estoque").val(c.formula_estoque || "");
    $(".ws-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#ws_setor_${s.setor}`).length) $("#ws_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ws-setor" id="ws_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="ws_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#ws_setor_${s.setor}`).prop("checked", true);
    });
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à Wapstore estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o acesso não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#ws_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#ws_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#ws_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=ws_processado]:checked").val() || "DESKTOP",
        url: $("#ws_url").val().trim(), limite_pedidos: n("#ws_limite_pedidos"), quantidade_cancelados: n("#ws_quantidade_cancelados"),
        vendedor_padrao_id: n("#ws_vendedor"), formula_estoque: $("#ws_formula_estoque").val().trim(), fator_peso: $("#ws_fator_peso").val().trim(),
        setores_estoque: $(".ws-setor:checked").map(function () { return Number($(this).val()); }).get(),
    };
    for (const k of Object.keys(OPCOES)) d[k] = $(`#ws_${k}`).val();
    for (const k of SWITCHES) d[k] = $(`#ws_${k}`).is(":checked") ? "S" : "N";
    for (const [k] of SITUACOES) d[k] = n(`#ws_${k}`);
    for (const [k, [sel]] of Object.entries(CODIGOS)) d[k] = n(sel);
    for (const k of ["api_key", "secret_key"]) { const v = $(`#ws_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d) {
    const pendencias = [];
    const web = d.ativo === "S" && d.processado_por === "WEB";
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["ws_url", "Endereço da API da loja: comece com https://"]);
    if (d.ativo === "S" && !d.url) pendencias.push(["ws_url", "Para ligar, informe o endereço da API da loja"]);
    if (atual && atual.url && atual.url !== d.url && (atual.possui_api_key || atual.possui_secret_key) && !(d.api_key && d.secret_key)) pendencias.push(["ws_api_key", "O endereço da loja mudou: informe a chave da API e a chave secreta"]);
    if (web) {
        if (!d.api_key && !(atual && atual.possui_api_key)) pendencias.push(["ws_api_key", "Para ligar, informe a chave da API"]);
        if (!d.secret_key && !(atual && atual.possui_secret_key)) pendencias.push(["ws_secret_key", "Para ligar, informe a chave secreta"]);
        if (d.sincronizar_pedidos !== "DESATIVADA") {
            if (!d.status_pedido_id && !d.status_orcamento_id) pendencias.push(["ws_status_pedido_id", "Escolha a situação da loja que entra como pedido ou como orçamento"]);
            if (!d.vendedor_padrao_id) pendencias.push(["ws_vendedor_texto", "Para importar os pedidos, escolha o vendedor padrão"]);
            if (!d.tipo_recebimento_padrao_id) pendencias.push(["ws_tipo_padrao", "Para importar os pedidos, escolha o tipo de recebimento padrão"]);
        }
        if (d.consultar_final === "S" && !d.status_final_id) pendencias.push(["ws_status_final_id", "Para acompanhar a situação final, escolha qual é ela"]);
        if ([d.integrar_preco, d.integrar_preco_grade, d.integrar_preco_kit].includes("S") && !d.tabela_preco_id) pendencias.push(["ws_tabela_produto", "Para enviar os preços, escolha a tabela de preços"]);
        if (d.integrar_estoque === "S" && !d.setores_estoque.length) pendencias.push(["ws_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    }
    const usadas = new Map();
    for (const [campo, nome] of SITUACOES.slice(0, 3)) {
        if (!d[campo]) continue;
        if (usadas.has(d[campo])) pendencias.push([`ws_${campo}`, `A mesma situação da loja foi escolhida para ${usadas.get(d[campo])} e ${nome}`]);
        else usadas.set(d[campo], nome);
    }
    if (d.limite_pedidos !== null && !(d.limite_pedidos >= 1 && d.limite_pedidos <= 999)) pendencias.push(["ws_limite_pedidos", "Pedidos por leitura: de 1 a 999, ou em branco"]);
    if (!(d.quantidade_cancelados >= 1 && d.quantidade_cancelados <= 100)) pendencias.push(["ws_quantidade_cancelados", "Cancelados conferidos por leitura: de 1 a 100"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !/fun[A-Za-z]+/.test(d.formula_estoque)) pendencias.push(["ws_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque (ex.: funEstoqueAtual - funProdVenda)"]);
    if (!(Number(d.fator_peso) > 0)) pendencias.push(["ws_fator_peso", "Peso: informe por quanto multiplicar (1 para não mudar)"]);
    for (const [nome, l] of Object.entries(LIGACOES)) {
        const vistas = new Set();
        ligacoesDaTela(nome).forEach((x, i) => {
            const qual = x.chave || `da linha ${i + 1}`;
            const chave = `${x.chave}|${x.canal || ""}`.toLowerCase();
            if (!x.chave) pendencias.push([`ws_l_${nome}`, `${l.coluna}, linha ${i + 1}: informe o que vem da loja`]);
            else if (l.numero && !/^\d{1,10}$/.test(x.chave)) pendencias.push([`ws_l_${nome}`, `${l.coluna} ${qual}: use só números`]);
            if (!x.alvo) pendencias.push([`ws_l_${nome}`, `${l.coluna} ${qual}: escolha ${l.escolha}`]);
            if (x.chave && vistas.has(chave)) pendencias.push([`ws_l_${nome}`, `${l.coluna} ${qual}: repetido`]);
            vistas.add(chave);
        });
    }
    $("#form_wapstore .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => { const el = document.getElementById(pendencias[0][0]); if (el) { el.scrollIntoView({ block: "center" }); el.focus(); } });
    return false;
}

function mostrarResultado(tipo, html) {
    $("#ws_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_ws_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_ws_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const corpo = { empresa_id: empresa, url: d.url, formato_acesso: d.formato_acesso };
    for (const k of ["api_key", "secret_key"]) if (d[k]) corpo[k] = d[k];
    const r = await api_requisicao("POST", "/integracao/wapstore/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#ws_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) { carregarLog(true); return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`); }
    listas.vistos = t.vistos || {};
    Object.keys(LIGACOES).forEach(sugerir);
    if ((t.situacoes || []).length) { listas.situacoes = t.situacoes; desenharSituacoes(); }
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${listas.situacoes.length} situação(ões) e ${Number(t.pedidos || 0).toLocaleString("pt-BR")} pedido(s) na loja.`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------- ligações (loja → Maestria ERP)

const LIGACOES = {
    pagamentos: { titulo: "Formas de pagamento × tipo de recebimento", coluna: "Forma de pagamento", exemplo: "pix", alvo: "Tipo de recebimento", escolha: "o tipo de recebimento", canal: true,
        ajuda: "Ligue cada forma de pagamento da loja, com o código que vem no pedido, a um tipo de recebimento do Maestria ERP. As parcelas seguem as da loja. Preencha \"Só na loja do canal\" quando a mesma forma tiver um tipo diferente num marketplace.", vazio: "Nenhuma forma: os pedidos usam o tipo de recebimento padrão." },
    canais: { titulo: "Canais de venda × intermediador", coluna: "Canal de venda", exemplo: "Marketplace", alvo: "Intermediador", escolha: "o fornecedor intermediador", busca: "fornecedor",
        ajuda: "O marketplace do pedido define o fornecedor intermediador da nota. Vale para todas as empresas.", vazio: "Nenhum canal ligado." },
    transportadoras: { titulo: "Fretes × transportadora", coluna: "Código do frete", exemplo: "12", alvo: "Transportadora", escolha: "a transportadora", busca: "fornecedor", numero: true,
        ajuda: "O código do frete escolhido no pedido define a transportadora. Cada transportadora guarda um código só. Vale para todas as empresas.", vazio: "Nenhum frete ligado." },
    vendedores: { titulo: "Vendedores da loja × vendedor do Maestria ERP", coluna: "Vendedor da loja", exemplo: "7", alvo: "Vendedor", escolha: "o vendedor do Maestria ERP", busca: "colaborador", numero: true,
        ajuda: "Cada vendedor do Maestria ERP guarda um código só. Vale para todas as empresas.", vazio: "Nenhum vendedor ligado." },
    cupons: { titulo: "Cupons × vendedor", coluna: "Código do cupom", exemplo: "15", alvo: "Vendedor", escolha: "o vendedor do Maestria ERP", busca: "colaborador", numero: true,
        ajuda: "O pedido feito com o cupom entra para o vendedor da linha. Vale só para esta empresa.", vazio: "Nenhum cupom ligado." },
};
const colunasLigacao = (l) => (l.canal ? 4 : 3);
const linhaVazia = (nome) => `<tr class="vazio"><td colspan="${colunasLigacao(LIGACOES[nome])}" class="text-muted">${LIGACOES[nome].vazio}</td></tr>`;

function linhaLigacao(nome, x = {}) {
    const l = LIGACOES[nome];
    const alvo = l.busca
        ? `<div class="input-group input-group-sm"><input type="text" class="form-control l-alvo-texto" readonly value="${x.alvo ? escapar(`${x.alvo} - ${x.alvo_nome || ""}`) : ""}" placeholder="Escolha ${l.escolha}" aria-label="${l.alvo}">
            <input type="hidden" class="l-alvo" value="${x.alvo || ""}"><div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-l-buscar" aria-label="Buscar ${l.alvo.toLowerCase()}"><i class="fas fa-search"></i></button></div></div>`
        : `<select class="form-control form-control-sm l-alvo" aria-label="${l.alvo}"><option value="">Escolha</option>${x.alvo && !listas.tipos.some((t) => Number(t.codigo) === Number(x.alvo)) ? `<option value="${x.alvo}" selected>${escapar(`${x.alvo} - ${x.alvo_nome || "inativo"}`)}</option>` : ""}${listas.tipos.map((t) => `<option value="${t.codigo}" ${Number(x.alvo) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join("")}</select>`;
    return `<tr>
        <td><input type="text" ${l.numero ? 'inputmode="numeric" maxlength="10"' : `maxlength="${l.canal ? 50 : 100}"`} class="form-control form-control-sm l-chave" list="ws_vistos_${nome}" value="${escapar(x.chave || "")}" placeholder="${l.exemplo}" aria-label="${l.coluna}"></td>
        ${l.canal ? `<td><input type="text" maxlength="50" class="form-control form-control-sm l-canal" value="${escapar(x.canal || "")}" placeholder="Todas" aria-label="Só na loja do canal"></td>` : ""}
        <td>${alvo}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-l-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}

/** Monta o bloco de cada lista (título, ajuda, sugestões e tabela) uma vez. */
function montarLigacoes() {
    const bloqueio = bloqueado("#btn_ws_salvar") ? `data-sem-permissao="${escapar($("#btn_ws_salvar").attr("data-sem-permissao"))}"` : "";
    $(".ws-ligacao").each(function () {
        const nome = $(this).data("lista");
        const l = LIGACOES[nome];
        $(this).html(`<div class="d-flex flex-wrap align-items-center mb-1" style="gap:.5rem"><h4 class="h6 font-weight-bold mb-0">${l.titulo}</h4>
                <button type="button" class="btn btn-sm btn-outline-primary ml-auto btn-l-novo" ${bloqueio}><i class="fas fa-plus mr-1"></i> Adicionar</button></div>
            <p class="ajuda">${l.ajuda}</p>
            <div class="alert alert-info small py-2 d-none ws-vistos" role="status"></div><datalist id="ws_vistos_${nome}"></datalist>
            <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th style="width:${l.canal ? 28 : 35}%">${l.coluna}${/loja/i.test(l.coluna) ? "" : " na loja"}</th>${l.canal ? '<th style="width:20%">Só na loja do canal</th>' : ""}<th style="min-width:170px">${l.alvo}</th><th style="width:50px"></th></tr></thead>
            <tbody id="ws_l_${nome}" tabindex="-1"><tr class="vazio"><td colspan="${colunasLigacao(l)}" class="text-muted">Carregando...</td></tr></tbody></table></div>`);
    });
}

async function carregarLigacoes() {
    const r = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/ligacoes`);
    for (const nome of Object.keys(LIGACOES)) {
        const lista = r.ok ? r.dados[nome] || [] : [];
        $(`#ws_l_${nome}`).html(!r.ok ? `<tr class="vazio"><td colspan="${colunasLigacao(LIGACOES[nome])}" class="text-danger">Não foi possível carregar.</td></tr>` : (lista.length ? lista.map((x) => linhaLigacao(nome, x)).join("") : linhaVazia(nome)));
        sugerir(nome);
    }
    ligacoesAlteradas.clear();
}

function ligacoesDaTela(nome) {
    return $(`#ws_l_${nome} tr`).not(".vazio").map(function () {
        const x = { chave: $(this).find(".l-chave").val().trim(), alvo: Number($(this).find(".l-alvo").val()) || null };
        if (LIGACOES[nome].canal) x.canal = $(this).find(".l-canal").val().trim();
        return x;
    }).get().filter((x) => x.chave || x.alvo);
}

/** Códigos vistos no "Testar conexão" que ainda não têm linha: sugestões para adicionar. */
function sugerir(nome) {
    const vistos = listas.vistos[nome] || [];
    const usados = new Set(ligacoesDaTela(nome).map((x) => x.chave.toLowerCase()));
    const texto = (x) => (x.nome && String(x.nome) !== String(x.codigo) ? `${x.codigo} - ${x.nome}` : String(x.codigo));
    $(`#ws_vistos_${nome}`).html(vistos.map((x) => `<option value="${escapar(x.codigo)}">${escapar(x.nome || "")}</option>`).join(""));
    const faltam = vistos.filter((x) => !usados.has(String(x.codigo).toLowerCase()));
    $(`.ws-ligacao[data-lista=${nome}] .ws-vistos`).toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Vistos nos pedidos da loja e ainda não ligados</b>: ${faltam.map((x) => `<a href="#" class="l-sugestao text-dark" style="text-decoration:underline" data-chave="${escapar(x.codigo)}">${escapar(texto(x))}</a>`).join(", ")}. Clique para adicionar.` : "");
}

function adicionarLigacao(nome, chave = "") {
    $(`#ws_l_${nome} tr.vazio`).remove();
    $(`#ws_l_${nome}`).append(linhaLigacao(nome, { chave }));
    $(`#ws_l_${nome} tr:last`).find(chave ? (LIGACOES[nome].busca ? ".btn-l-buscar" : ".l-alvo") : ".l-chave").trigger("focus");
    ligacoesAlteradas.add(nome);
    sugerir(nome);
}

function eventosLigacoes() {
    const nomeDe = (el) => $(el).closest(".ws-ligacao").data("lista");
    $(".ws-ligacao").on("click", ".btn-l-novo", function () { if (!$(this).is("[data-sem-permissao]")) adicionarLigacao(nomeDe(this)); })
        .on("click", ".l-sugestao", function (e) { e.preventDefault(); if (!bloqueado("#btn_ws_salvar")) adicionarLigacao(nomeDe(this), String($(this).attr("data-chave"))); })
        .on("click", ".btn-l-remover", function () {
            const nome = nomeDe(this);
            $(this).closest("tr").remove();
            if (!$(`#ws_l_${nome} tr`).length) $(`#ws_l_${nome}`).html(linhaVazia(nome));
            ligacoesAlteradas.add(nome);
            sugerir(nome);
        })
        .on("input change", "input, select", function () { ligacoesAlteradas.add(nomeDe(this)); })
        .on("change", ".l-chave", function () { sugerir(nomeDe(this)); })
        .on("click", ".btn-l-buscar", function () {
            const nome = nomeDe(this);
            const l = LIGACOES[nome];
            const $l = $(this).closest("tr");
            const [buscar, texto] = l.busca === "fornecedor" ? [buscarFornecedor, textoFornecedor] : [buscarColaborador, textoColaborador];
            buscar({
                titulo: `${l.alvo}: ${l.coluna.toLowerCase()} ${$l.find(".l-chave").val().trim()}`.trim(),
                aoSelecionar: (x) => { $l.find(".l-alvo").val(x.codigo); $l.find(".l-alvo-texto").val(texto(x)); ligacoesAlteradas.add(nome); },
                aoLimpar: () => { $l.find(".l-alvo, .l-alvo-texto").val(""); ligacoesAlteradas.add(nome); }, temValor: () => !!$l.find(".l-alvo").val(),
            });
        });
}

// ------------------------------------------------------------------------------------------------ fila

const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", nao_enviado: "badge-secondary" };

function marcadosFila() {
    return $(".ws-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#ws_fila").empty(); $("#ws_fila_todos").prop("checked", false); }
    const situacao = $("#ws_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#ws_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#ws_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="ws-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#ws_fila tr").length) $("#ws_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#ws_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/wapstore/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#ws_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}`);
    if (!c.ok) {
        $("#ws_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_ws_salvar")) return;
    const d = dadosTela();
    if (!validar(d)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja. <b>A integração automática do SAX desktop desta empresa será desligada</b>, porque os dois juntos repetiriam pedidos e envios.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_ws_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/wapstore/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (ligacoesAlteradas.size) {
        const corpo = Object.fromEntries([...ligacoesAlteradas].map((nome) => [nome, ligacoesDaTela(nome)]));
        const p = await api_requisicao("PUT", `/integracao/wapstore/empresa/${empresa}/ligacoes`, corpo);
        if (!p.ok) { $b.prop("disabled", false); await carregar(); return avisarErroApi(p, "A configuração foi salva, mas as ligações não"); }
    }
    $b.prop("disabled", false);
    toastr.success(r.dados.message || "Integração Wapstore salva.");
    await carregar();
    carregarLigacoes();
    carregarSituacoes(false);
    conferirCodigos();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || ligacoesAlteradas.size) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/wapstore/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/wapstore/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#ws_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/wapstore/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#ws_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#ws_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#ws_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#ws_log tr").length) $("#ws_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#ws_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_wapstore").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#ws_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Wapstore ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "wapstore");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Wapstore não está ativada", "Nenhuma empresa liberada para você tem a Wapstore ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Wapstore não está ativada para esta empresa", `A empresa ${pedida} não tem a Wapstore ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#ws_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/wapstore/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/wapstore/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#ws_link_erros").attr("href", `${base()}/param/integracoes/wapstore/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#ws_link_pendencia").attr("href", `${base()}/param/integracoes/wapstore/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/wapstore/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_wapstore").removeClass("d-none");

    $("#form_wapstore").on("input change", ".campo-ty", () => { alterado = true; });
    $("input[name=ws_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#ws_vendedor").val(c.codigo); $("#ws_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#ws_vendedor, #ws_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#ws_vendedor").val(),
    }));
    $("#btn_situacoes").on("click", () => carregarSituacoes(true));
    $("#btn_situacao_final").on("click", conferirSituacaoFinal);
    montarLigacoes();
    eventosLigacoes();
    $("#ws_codigo_estoque, #ws_formato_produto").on("change", conferirCodigos);
    $("#ws_calculo_estoque").on("change", function () { $("#ws_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#ws_setores_estoque").on("change", ".ws-setor", () => { alterado = true; });
    $("#btn_ws_testar").on("click", testar);
    $("#btn_ws_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#ws_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#ws_fila").on("change", ".ws-fila-item", atualizarBotoesFila);
    $("#ws_fila_todos").on("change", function () { $(".ws-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_conferir").on("click", async () => {
        if (bloqueado("#btn_fila_conferir")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar estoque e preço de todos?", text: "Todos os produtos e kits marcados para a loja entram na fila; a loja recebe nos próximos minutos.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_conferir", "POST", "/conferir", {}, "Não foi possível pôr o estoque e o preço na fila");
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à loja. Para enviar de novo, use \"Enviar estoque e preço de todos\" ou o \"Enviar agora\" do produto.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#ws_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || ligacoesAlteradas.size) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarSituacoes(false);
    carregarLigacoes();
    conferirCodigos();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_wapstore", registroId: empresa });
}

$(iniciar);
