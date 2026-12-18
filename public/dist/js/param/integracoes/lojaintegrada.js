import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > Loja Integrada — página única no padrão de formulário (molde: Magento 2).
 * Empresas: as liberadas ao usuário com a Loja Integrada ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/lojaintegrada/empresa/:id (inclui cupons × vendedores e setores do estoque, que trocam a lista
 * inteira) e o de-para das formas de pagamento em PUT .../pagamentos; "Testar conexão" (POST /integracao/lojaintegrada/testar)
 * lista as situações de pedido (situação ao faturar) e as formas de pagamento da loja (sugestões do de-para);
 * "Sincronizar pedidos" (POST .../sincronizar, 433.66); log em GET .../log. Fila de envio à loja (estoque, preço, nota,
 * rastreio e situação do pedido) em GET .../fila: reenviar, "Enviar agora" e "Enviar estoque e preço de todos" com 433.65,
 * excluir com 433.67 (DELETE .../fila).
 * As chaves nunca voltam da API: em branco, mantêm as atuais. A Loja Integrada usa o horário de Brasília: as datas vêm e
 * vão sem conversão de fuso.
 */

let empresa = null;
let atual = null;
let alterado = false;
let formasAlteradas = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], formasLoja: [] };
const SWITCHES = ["importar_pagos", "importar_aguardando", "importar_em_analise", "cancelar_no_sax", "transportadora_por_estado", "integrar_estoque",
    "integrar_preco", "enviar_custo", "conferencia_noturna", "enviar_nota", "enviado_ao_faturar", "enviar_rastreio", "enviar_cancelamento"];
let logOffset = 0;
let filaOffset = 0;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
// "AAAA-MM-DD HH:MM:SS" (horário de Brasília) ⇄ campo datetime-local
const dataHoraBr = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}` : "");
const paraCampo = (v) => (v ? String(v).slice(0, 16).replace(" ", "T") : "");
const doCampo = (v) => (v ? `${v.replace("T", " ")}:00`.slice(0, 19) : null);
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#li_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=li_processado]:checked").val() === "WEB";
    $("#li_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja (a cada 5 minutos e pelo botão "Sincronizar pedidos"). Ao salvar, a integração automática do SAX desktop desta empresa é desligada, para o mesmo pedido não entrar duas vezes.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela o estoque, o preço e a situação dos pedidos. O Maestria ERP não lê pedidos desta empresa.');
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
    $("#li_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input li-setor" id="li_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="li_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#li_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#li_tabela", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#li_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#li_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#li_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#li_ativo").prop("checked", c.ativo === "S");
    $(`input[name=li_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#li_url").val(c.url || "");
    const marcador = (possui) => (possui ? (c.chaves_do_desktop ? "•••••• a do SAX desktop" : "•••••• configurada") : "Não configurada");
    $("#li_chave_api").val("").attr("placeholder", marcador(c.possui_chave_api));
    $("#li_chave_aplicacao").val("").attr("placeholder", marcador(c.possui_chave_aplicacao));
    for (const k of SWITCHES) $(`#li_${k}`).prop("checked", c[k] === "S");
    $("#li_pagos_como").val(c.pagos_como === "ORCAMENTO" ? "ORCAMENTO" : "PEDIDO");
    $("#li_vendedor").val(c.vendedor_padrao_id || "");
    $("#li_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#li_transportadora").val(c.transportadora_padrao_id || "");
    $("#li_transportadora_texto").val(c.transportadora_padrao_id ? `${c.transportadora_padrao_id} - ${c.transportadora_padrao_nome || ""}` : "");
    valorSelect("#li_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#li_tabela", c.tabela_preco_pedido_id, `Tabela ${c.tabela_preco_pedido_id}`);
    valorSelect("#li_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#li_tipo_padrao", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#li_forma_padrao", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    $("#li_frete").val(c.frete_pedido || "C");
    $("#li_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $("#li_formula_estoque").val(c.formula_estoque || "");
    valorSelect("#li_situacao_faturado", c.situacao_faturado || "", c.situacao_faturado);
    $(".li-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#li_setor_${s.setor}`).length) $("#li_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input li-setor" id="li_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="li_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#li_setor_${s.setor}`).prop("checked", true);
    });
    $("#li_cupons").html((c.vendedores_cupom || []).map(linhaCupom).join("") || linhaCupomVazia());
    $("#li_ler_desde").val(paraCampo(c.ultima_leitura_pedidos));
    $("#li_ultima_leitura").text(c.ultima_leitura_pedidos ? dataHoraBr(c.ultima_leitura_pedidos) : "ainda não lidos");
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à Loja Integrada estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: as chaves não podem ser gravadas. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#li_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#li_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#li_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=li_processado]:checked").val() || "DESKTOP",
        url: $("#li_url").val().trim(), pagos_como: $("#li_pagos_como").val(),
        vendedor_padrao_id: n("#li_vendedor"), transportadora_padrao_id: n("#li_transportadora"), setor_pedido_id: n("#li_setor"),
        tabela_preco_pedido_id: n("#li_tabela"), frete_pedido: $("#li_frete").val(),
        tipo_recebimento_padrao_id: n("#li_tipo_padrao"), forma_pagamento_padrao_id: n("#li_forma_padrao"),
        ultima_leitura_pedidos: doCampo($("#li_ler_desde").val()),
        calculo_estoque: $("#li_calculo_estoque").val(), formula_estoque: $("#li_formula_estoque").val().trim(),
        tabela_preco_produto_id: n("#li_tabela_produto"), situacao_faturado: $("#li_situacao_faturado").val() || "",
        setores_estoque: $(".li-setor:checked").map(function () { return Number($(this).val()); }).get(),
        vendedores_cupom: $("#li_cupons tr").not(".vazio").map(function () {
            return { cupom: $(this).find(".c-cupom").val().trim(), vendedor: Number($(this).find(".c-vendedor").val()) || null };
        }).get(),
    };
    for (const k of SWITCHES) d[k] = $(`#li_${k}`).is(":checked") ? "S" : "N";
    for (const k of ["chave_api", "chave_aplicacao"]) { const v = $(`#li_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d, formas) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["li_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.chave_api && !(atual && atual.possui_chave_api)) pendencias.push(["li_chave_api", "Para ligar, informe a chave da API"]);
        if (!d.chave_aplicacao && !(atual && atual.possui_chave_aplicacao)) pendencias.push(["li_chave_aplicacao", "Para ligar, informe a chave da aplicação"]);
    }
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !/fun[A-Za-z]+/.test(d.formula_estoque)) pendencias.push(["li_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque (ex.: funEstoqueAtual - funProdVenda)"]);
    if (d.integrar_estoque === "S" && d.processado_por === "WEB" && !d.setores_estoque.length) pendencias.push(["li_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    const vistos = new Set();
    d.vendedores_cupom.forEach((c, i) => {
        if (!c.cupom) pendencias.push(["li_cupons", `Cupom da linha ${i + 1}: informe o código do cupom`]);
        else if (c.cupom.length > 20) pendencias.push(["li_cupons", `Cupom ${c.cupom}: use até 20 caracteres`]);
        if (!c.vendedor) pendencias.push(["li_cupons", `Cupom ${c.cupom || `da linha ${i + 1}`}: escolha o vendedor`]);
        if (c.cupom && vistos.has(c.cupom.toLowerCase())) pendencias.push(["li_cupons", `Cupom "${c.cupom}" repetido`]);
        vistos.add(c.cupom.toLowerCase());
    });
    const formasVistas = new Set();
    formas.forEach((f, i) => {
        const nome = f.forma || `linha ${i + 1}`;
        if (!f.forma) pendencias.push(["li_formas", `Forma de pagamento da linha ${i + 1}: informe o código da forma na loja`]);
        else if (!/^[A-Za-z0-9_.:-]{1,100}$/.test(f.forma)) pendencias.push(["li_formas", `Forma ${nome}: use só letras, números e _ . : - no código`]);
        if (!f.tipo_recebimento_id) pendencias.push(["li_formas", `Forma ${nome}: escolha o tipo de recebimento`]);
        if (f.forma && formasVistas.has(f.forma.toLowerCase())) pendencias.push(["li_formas", `Forma ${nome} repetida`]);
        formasVistas.add(f.forma.toLowerCase());
    });
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if (d.importar_pagos === "N" && d.importar_aguardando === "N") pendencias.push(["li_importar_pagos", "Marque ao menos \"Importar os pedidos pagos\" ou \"Importar aguardando pagamento\" para o Maestria ERP ler os pedidos"]);
        if (!d.vendedor_padrao_id) pendencias.push(["li_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["li_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
    }
    $("#form_lojaintegrada .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#li_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_li_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_li_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const corpo = { empresa_id: empresa, url: d.url };
    if (d.chave_api) corpo.chave_api = d.chave_api;
    if (d.chave_aplicacao) corpo.chave_aplicacao = d.chave_aplicacao;
    const r = await api_requisicao("POST", "/integracao/lojaintegrada/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#li_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const situacoes = t.situacoes || [];
    if (situacoes.length) {
        const sel = $("#li_situacao_faturado").val();
        $("#li_situacao_faturado").html('<option value="">Não muda a situação</option>' + situacoes.map((s) => `<option value="${escapar(s.codigo)}">${escapar(s.nome && s.nome !== s.codigo ? `${s.nome} (${s.codigo})` : s.codigo)}</option>`).join(""));
        valorSelect("#li_situacao_faturado", sel, sel);
    }
    listas.formasLoja = t.formas_pagamento || [];
    sugerirFormas();
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${Number(t.pedidos_total || 0).toLocaleString("pt-BR")} pedido(s) na loja, ${situacoes.length} situação(ões) e ${listas.formasLoja.length} forma(s) de pagamento.`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------------- cupons × vendedores

function linhaCupom(c = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm c-cupom" maxlength="20" value="${escapar(c.cupom || "")}" placeholder="VENDEDOR10" aria-label="Cupom na loja"></td>
        <td><div class="input-group input-group-sm">
            <input type="text" class="form-control c-vendedor-texto" readonly value="${c.vendedor ? escapar(`${c.vendedor} - ${c.nome || ""}`) : ""}" placeholder="Escolha o vendedor" aria-label="Vendedor">
            <input type="hidden" class="c-vendedor" value="${c.vendedor || ""}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-cupom-vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
        </div></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-cupom-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaCupomVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum cupom: os pedidos entram com o vendedor padrão.</td></tr>';

// ------------------------------------------------------------------------------------- de-para de pagamento

function linhaForma(m = {}) {
    const tipo = listas.tipos.map((t) => `<option value="${t.codigo}" ${Number(m.tipo_recebimento_id) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join("");
    const tipoExtra = m.tipo_recebimento_id && !listas.tipos.some((t) => Number(t.codigo) === Number(m.tipo_recebimento_id)) ? `<option value="${m.tipo_recebimento_id}" selected>${m.tipo_recebimento_id}</option>` : "";
    const forma = listas.formas.map((f) => `<option value="${f.codigo}" ${Number(m.forma_pagamento_id) === Number(f.codigo) ? "selected" : ""}>${escapar(`${f.codigo} - ${f.descricao}`)}</option>`).join("");
    return `<tr>
        <td><input type="text" class="form-control form-control-sm f-forma" maxlength="100" list="li_formas_sugestoes" value="${escapar(m.forma || "")}" placeholder="pix" aria-label="Forma da loja"></td>
        <td><input type="text" class="form-control form-control-sm f-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm f-tipo" aria-label="Tipo de recebimento"><option value="">Escolha</option>${tipoExtra}${tipo}</select></td>
        <td><select class="form-control form-control-sm f-forma-sax" aria-label="Forma de pagamento"><option value="">Pelo tipo de recebimento</option>${forma}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-forma-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFormaVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhuma forma: todos os pedidos usam o tipo de recebimento padrão.</td></tr>';

async function carregarFormas() {
    const r = await api_requisicao("GET", `/integracao/lojaintegrada/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#li_formas").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar as formas de pagamento.</td></tr>');
    const lista = r.dados.data || [];
    $("#li_formas").html(lista.length ? lista.map(linhaForma).join("") : linhaFormaVazia());
    const sem = r.dados.formas_sem_depara || [];
    $("#li_sem_depara").toggleClass("d-none", !sem.length).html(sem.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Formas sem de-para</b> nos pedidos lidos (entraram com o tipo padrão): ${sem.map((s) => `<a href="#" class="f-adicionar" data-forma="${escapar(s.forma)}">${escapar(s.forma)}</a> (${s.pedidos})`).join(", ")}. Clique para adicionar.`
        : "");
    formasAlteradas = false;
    sugerirFormas();
}

/** Formas da loja (do "Testar conexão") que ainda não estão no de-para: sugestões para adicionar. */
function sugerirFormas() {
    const usadas = new Set(formasDaTela().map((f) => f.forma.toLowerCase()));
    const ativas = listas.formasLoja.filter((f) => f.ativo !== false);
    $("#li_formas_sugestoes").html(ativas.map((f) => `<option value="${escapar(f.codigo)}">${escapar(f.nome)}</option>`).join(""));
    const faltam = ativas.filter((f) => !usadas.has(String(f.codigo).toLowerCase()));
    $("#li_formas_loja").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Formas ativas na loja sem de-para</b>: ${faltam.map((f) => `<a href="#" class="f-adicionar" data-forma="${escapar(f.codigo)}" data-descricao="${escapar(f.nome)}">${escapar(f.nome && f.nome !== f.codigo ? `${f.nome} (${f.codigo})` : f.codigo)}</a>`).join(", ")}. Clique para adicionar.`
        : "");
}

function formasDaTela() {
    return $("#li_formas tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma: $l.find(".f-forma").val().trim(), descricao: $l.find(".f-descricao").val().trim(), tipo_recebimento_id: Number($l.find(".f-tipo").val()) || null, forma_pagamento_id: Number($l.find(".f-forma-sax").val()) || null };
    }).get().filter((m) => m.forma || m.tipo_recebimento_id);
}

function adicionarForma(forma = "", descricao = "") {
    $("#li_formas tr.vazio").remove();
    $("#li_formas").append(linhaForma({ forma, descricao }));
    $("#li_formas tr:last").find(forma ? ".f-tipo" : ".f-forma").trigger("focus");
    formasAlteradas = true;
    sugerirFormas();
}

// ------------------------------------------------------------------------------------------------ fila

const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", nao_enviado: "badge-secondary" };

function marcadosFila() {
    return $(".li-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#li_fila").empty(); $("#li_fila_todos").prop("checked", false); }
    const situacao = $("#li_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/lojaintegrada/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#li_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#li_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="li-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#li_fila tr").length) $("#li_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#li_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/lojaintegrada/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/lojaintegrada/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#li_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/lojaintegrada/empresa/${empresa}`);
    if (!c.ok) {
        $("#li_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_li_salvar")) return;
    const d = dadosTela();
    const formas = formasDaTela();
    if (!validar(d, formas)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja. <b>A integração automática do SAX desktop desta empresa será desligada</b>, para o mesmo pedido não entrar duas vezes.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_li_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/lojaintegrada/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (formasAlteradas) {
        const p = await api_requisicao("PUT", `/integracao/lojaintegrada/empresa/${empresa}/pagamentos`, { formas });
        if (!p.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(p, "A configuração foi salva, mas as formas de pagamento não"); }
    }
    $b.prop("disabled", false);
    toastr.success("Integração Loja Integrada salva.");
    await carregar();
    carregarFormas();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || formasAlteradas) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/lojaintegrada/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/lojaintegrada/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#li_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/lojaintegrada/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#li_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#li_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#li_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#li_log tr").length) $("#li_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#li_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_lojaintegrada").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#li_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Loja Integrada ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "lojaintegrada");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Loja Integrada não está ativada", "Nenhuma empresa liberada para você tem a Loja Integrada ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Loja Integrada não está ativada para esta empresa", `A empresa ${pedida} não tem a Loja Integrada ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#li_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/lojaintegrada/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/lojaintegrada/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#li_link_erros").attr("href", `${base()}/param/integracoes/lojaintegrada/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#li_link_pendencia").attr("href", `${base()}/param/integracoes/lojaintegrada/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/lojaintegrada/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_lojaintegrada").removeClass("d-none");

    $("#form_lojaintegrada").on("input change", ".campo-li", () => { alterado = true; });
    $("input[name=li_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#li_vendedor").val(c.codigo); $("#li_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#li_vendedor, #li_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#li_vendedor").val(),
    }));
    $("#btn_transportadora").on("click", () => buscarFornecedor({
        titulo: "Transportadora padrão",
        aoSelecionar: (f) => { $("#li_transportadora").val(f.codigo); $("#li_transportadora_texto").val(textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { $("#li_transportadora, #li_transportadora_texto").val(""); alterado = true; }, temValor: () => !!$("#li_transportadora").val(),
    }));
    // Cupons × vendedores
    $("#btn_cupom_novo").on("click", () => {
        if (bloqueado("#btn_cupom_novo")) return;
        $("#li_cupons tr.vazio").remove();
        $("#li_cupons").append(linhaCupom());
        $("#li_cupons tr:last .c-cupom").trigger("focus");
        alterado = true;
    });
    $("#li_cupons").on("click", ".btn-cupom-remover", function () { $(this).closest("tr").remove(); if (!$("#li_cupons tr").length) $("#li_cupons").html(linhaCupomVazia()); alterado = true; })
        .on("input", ".c-cupom", () => { alterado = true; })
        .on("click", ".btn-cupom-vendedor", function () {
            const $l = $(this).closest("tr");
            buscarColaborador({
                titulo: `Vendedor do cupom ${$l.find(".c-cupom").val().trim()}`.trim(),
                aoSelecionar: (c) => { $l.find(".c-vendedor").val(c.codigo); $l.find(".c-vendedor-texto").val(textoColaborador(c)); alterado = true; },
                aoLimpar: () => { $l.find(".c-vendedor, .c-vendedor-texto").val(""); alterado = true; }, temValor: () => !!$l.find(".c-vendedor").val(),
            });
        });
    // De-para das formas de pagamento
    $("#btn_forma_nova").on("click", () => { if (!bloqueado("#btn_forma_nova")) adicionarForma(); });
    $("#li_formas").on("click", ".btn-forma-remover", function () { $(this).closest("tr").remove(); if (!$("#li_formas tr").length) $("#li_formas").html(linhaFormaVazia()); formasAlteradas = true; sugerirFormas(); })
        .on("input change", "input, select", () => { formasAlteradas = true; })
        .on("change", ".f-forma", function () {
            const $l = $(this).closest("tr");
            const f = listas.formasLoja.find((x) => String(x.codigo) === $(this).val().trim());
            if (f && !$l.find(".f-descricao").val().trim()) $l.find(".f-descricao").val(f.nome);
            sugerirFormas();
        });
    $("#li_sem_depara, #li_formas_loja").on("click", ".f-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_forma_nova")) return;
        adicionarForma(String($(this).data("forma")), String($(this).data("descricao") || ""));
    });
    $("#li_calculo_estoque").on("change", function () { $("#li_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#li_setores_estoque").on("change", ".li-setor", () => { alterado = true; });
    $("#btn_li_testar").on("click", testar);
    $("#btn_li_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#li_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#li_fila").on("change", ".li-fila-item", atualizarBotoesFila);
    $("#li_fila_todos").on("change", function () { $(".li-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_conferir").on("click", async () => {
        if (bloqueado("#btn_fila_conferir")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar estoque e preço de todos?", text: "Todos os produtos marcados para a loja entram na fila; a loja recebe nos próximos minutos.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_conferir", "POST", "/conferir", {}, "Não foi possível pôr o estoque e o preço na fila");
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à loja. Nota, rastreio e cancelamento excluídos não voltam para a fila.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#li_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || formasAlteradas) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarFormas();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_lojaintegrada", registroId: empresa });
}

$(iniciar);
