import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Mercos — página única no padrão de formulário (molde: Loja Integrada), com os
 * parâmetros da tela "Integração MERCOS" do SAX desktop.
 * Empresas: as liberadas ao usuário com a Mercos ativada na Loja de integrações (GET /integracoes/ativas).
 * API: GET/PUT /mercos/empresa/:id (os setores de estoque, as tabelas de preço e o status por tipo de pedido trocam a
 * lista inteira) e POST /mercos/testar (só consultas: formas e condições de pagamento e segmentos).
 * Os tokens nunca voltam da API: em branco, mantêm os atuais. Enquanto a importação pelo Maestria ERP não estiver pronta
 * (ambiente.importacao_web_disponivel = false), "Quem processa" fica no SAX desktop.
 */

let empresa = null;
let atual = null;
let alterado = false;
const listas = { setores: [], tabelas: [], tipos: [], formas: [], status: [], tiposPedido: [], centros: [], empresas: [] };

// Chaves S/N por bloco: [campo, rótulo, ajuda]
const SWITCHES = {
    desktop: [
        ["automatica_desktop", "Integração automática pelo SAX desktop", "O SAX desktop faz a integração sozinho, a cada 5 minutos. Desligada, só pelo botão do desktop."],
    ],
    produtos: [
        ["integrar_produtos", "Enviar os produtos", "Cadastro dos produtos (descrição, unidade, preço) vai para a Mercos."],
        ["integrar_produtos_automatico", "Enviar o produto ao gravar o cadastro", "Sem esperar a próxima rodada da integração."],
        ["somente_site", "Somente sincronizar itens com o campo \"Site\"", "Marcada, só vão à Mercos os itens com \"Site\" no cadastro (produtos com o estoque e os preços, tabelas de preço, formas de pagamento, tipos de pedido). Desmarcada, nenhum desses itens é enviado, como no SAX desktop."],
        ["concatenar_marca", "Acrescentar a marca na descrição do produto", ""],
        ["concatenar_identificacao", "Acrescentar a Identificação 1 na descrição do produto", ""],
        ["integrar_impostos", "Calcular IPI e ST nos pedidos importados", "Os impostos do pedido são calculados pelas regras fiscais do Maestria ERP."],
    ],
    estoque: [
        ["integrar_estoque", "Enviar o estoque", "O saldo dos produtos vai para a Mercos sempre que muda no Maestria ERP."],
    ],
    clientes: [
        ["atualizar_cliente", "Atualizar o cadastro do cliente ao importar o pedido", "Desligada, o Maestria ERP só preenche os campos vazios do cliente que já existe."],
        ["cliente_novo_bloqueado", "Cliente novo entra inativo", "Para alguém conferir o cadastro antes de liberar."],
        ["vendedor_que_cadastrou", "Vendedor do cliente novo = quem o cadastrou na Mercos", ""],
        ["enviar_vinculo_vendedor", "Não limitar o acesso do vendedor aos clientes", "Ligado (como no desktop, \"Enviar vínculo do vendedor com cliente\"), todo vendedor vê todos os clientes na Mercos e o vendedor do cliente não é enviado. Desligado, cada vendedor vê na Mercos só os clientes dele no Maestria ERP."],
        ["integrar_contas_receber", "Enviar os títulos vencidos do contas a receber", "O vendedor vê na Mercos os títulos em atraso do cliente."],
        ["bloquear_vencidos", "Bloquear na Mercos o cliente com títulos vencidos", ""],
    ],
    pedidos: [
        ["importar_pedidos", "Importar os pedidos", ""],
        ["importar_orcamentos", "Importar os orçamentos", ""],
        ["atualizar_orcamento", "Aprovar no Maestria ERP o orçamento que virou pedido na Mercos", ""],
        ["atualizar_cancelado", "Cancelar no Maestria ERP o pedido cancelado na Mercos", ""],
        ["enviar_alteracao_pedido", "Enviar à Mercos as alterações do pedido feitas no Maestria ERP", "Ligada, a alteração de um pedido vindo da Mercos (itens, quantidades, cliente, transportadora, condição de pagamento e observações) feita no Maestria ERP vai para a Mercos."],
        ["desconto_explicito", "Itens com o preço de tabela e o desconto à parte", "Desligada, o item entra com o preço já com desconto."],
        ["separar_automaticamente", "Pedido importado já separado", ""],
        ["vendedor_do_cliente", "Vendedor do pedido = vendedor do cliente", "Desligada, vale o vendedor que fez o pedido na Mercos."],
        ["transportadora_do_cliente", "Transportadora do pedido = transportadora do cliente", ""],
        ["frete_campo_extra", "Modalidade do frete (CIF/FOB) pelo campo extra do pedido", ""],
        ["solicitacao_compra", "Gerar solicitação de compra do item sem estoque", ""],
        ["pendencia_estoque", "Reenviar o estoque dos itens ao importar o pedido", ""],
    ],
};
const URL_PADRAO = "https://app.mercos.com/api/v1";
const TODOS_SWITCHES = Object.values(SWITCHES).flat().map(([c]) => c);
const CODIGOS = ["status_pedido_id", "setor_estoque_id", "centro_custo_id", "empresa_pedido_id", "tipo_recebimento_padrao_id", "forma_pagamento_padrao_id", "tipo_pedido_compra_id"];

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataHoraBr = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}${v.length > 10 ? ` ${v.slice(11, 16)}` : ""}` : "");
const paraCampo = (v) => (v ? String(v).slice(0, 16).replace(" ", "T") : "");
const doCampo = (v) => (v ? `${v.replace("T", " ")}:00`.slice(0, 19) : null);
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

function desenharSwitches() {
    for (const [bloco, itens] of Object.entries(SWITCHES)) {
        $(`[data-switches="${bloco}"]`).html(itens.map(([campo, rotulo, ajuda]) => `<div class="col-lg-4 col-md-6 col-12 form-group">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input campo-mc" id="mc_${campo}">
                <label class="custom-control-label" for="mc_${campo}">${escapar(rotulo)}</label>
            </div>${ajuda ? `<p class="ajuda mb-0">${escapar(ajuda)}</p>` : ""}</div>`).join(""));
    }
}

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, faltam os tokens</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#mc_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=mc_processado]:checked").val() === "WEB";
    $("#mc_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP:</b> ele importa os pedidos e envia à Mercos os cadastros (produtos, clientes, tabelas de preço...), o estoque, os preços, a situação dos pedidos, as notas, os títulos vencidos, as fotos dos produtos, as promoções e as alterações dos pedidos (fila de envio, no fim desta tela). O SAX desktop deixa de fazer isso para esta empresa.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop faz a integração desta empresa com a Mercos, com os parâmetros desta tela. Alterações salvas aqui valem na próxima rodada do desktop.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 500, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, status, tiposPedido, centros, empresas] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }),
        pegar("/forma_pagamento/"), pegar("/status/", { situacao: "" }), pegar("/tipo_pedido/", { limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }),
        pegar("/centro_custo/"), pegar("/empresa/"),
    ]);
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    listas.status = status.filter((s) => s.situacao !== "False");
    listas.tiposPedido = tiposPedido.filter((t) => String(t.ativo) !== "0" && t.ativo !== "N");
    listas.centros = centros.filter((c) => c.ativo !== "N");
    listas.empresas = empresas.filter((e) => e.ativo !== "N");
    $("#mc_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input mc-setor" id="mc_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="mc_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#mc_status_pedido_id", listas.status, (s) => `${s.codigo} - ${s.descricao}`, "O status padrão do Maestria ERP");
    opcoes("#mc_setor_estoque_id", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "Escolha");
    opcoes("#mc_centro_custo_id", listas.centros, (c) => `${c.codigo} - ${c.nome}`, "Nenhum");
    opcoes("#mc_empresa_pedido_id", listas.empresas, (e) => `${e.codigo} - ${e.nome_fantasia || e.razao_social}`, "A empresa da integração");
    opcoes("#mc_tipo_recebimento_padrao_id", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Nenhum");
    opcoes("#mc_forma_pagamento_padrao_id", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
    opcoes("#mc_tipo_pedido_compra_id", listas.tiposPedido, (t) => `${t.codigo} - ${t.tipo}`, "Nenhum");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined || Number(valor) === 0 ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

// ------------------------------------------------------------------------------------- tabelas de preço
function linhaTabela(t = {}) {
    const extra = t.tabela && !listas.tabelas.some((x) => Number(x.codigo) === Number(t.tabela)) ? `<option value="${t.tabela}" selected>${escapar(`${t.tabela} - ${t.nome || "inativa"}`)}</option>` : "";
    return `<tr>
        <td><select class="form-control form-control-sm t-tabela" aria-label="Tabela de preço"><option value="">Escolha</option>${extra}${listas.tabelas.map((x) => `<option value="${x.codigo}" ${Number(t.tabela) === Number(x.codigo) ? "selected" : ""}>${escapar(`${x.codigo} - ${x.descricao}`)}</option>`).join("")}</select></td>
        <td class="text-center align-middle"><input type="radio" name="mc_tabela_padrao" class="t-padrao" aria-label="Tabela padrão" ${t.padrao === "S" ? "checked" : ""}></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaTabelaVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhuma tabela: os produtos vão com o preço de venda do cadastro.</td></tr>';
function tabelasDaTela() {
    return $("#mc_tabelas tr").not(".vazio").map(function () {
        return { tabela: Number($(this).find(".t-tabela").val()) || null, padrao: $(this).find(".t-padrao").is(":checked") ? "S" : "N" };
    }).get();
}

// ------------------------------------------------------------------------------------- status por tipo de pedido
function linhaTipo(t = {}) {
    const extraTipo = t.tipo && !listas.tiposPedido.some((x) => Number(x.codigo) === Number(t.tipo)) ? `<option value="${t.tipo}" selected>${escapar(`${t.tipo} - ${t.tipo_nome || "inativo"}`)}</option>` : "";
    const extraStatus = t.status && !listas.status.some((x) => Number(x.codigo) === Number(t.status)) ? `<option value="${t.status}" selected>${escapar(`${t.status} - ${t.status_nome || "inativo"}`)}</option>` : "";
    return `<tr>
        <td><select class="form-control form-control-sm p-tipo" aria-label="Tipo de pedido"><option value="">Escolha</option>${extraTipo}${listas.tiposPedido.map((x) => `<option value="${x.codigo}" ${Number(t.tipo) === Number(x.codigo) ? "selected" : ""}>${escapar(`${x.codigo} - ${x.tipo}`)}</option>`).join("")}</select></td>
        <td><select class="form-control form-control-sm p-status" aria-label="Status do pedido"><option value="">Escolha</option>${extraStatus}${listas.status.map((x) => `<option value="${x.codigo}" ${Number(t.status) === Number(x.codigo) ? "selected" : ""}>${escapar(`${x.codigo} - ${x.descricao}`)}</option>`).join("")}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaTipoVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum tipo: todos os pedidos entram com o status inicial.</td></tr>';
function tiposDaTela() {
    return $("#mc_tipos tr").not(".vazio").map(function () {
        return { tipo: Number($(this).find(".p-tipo").val()) || null, status: Number($(this).find(".p-status").val()) || null };
    }).get();
}

// ------------------------------------------------------------------------------------- estoque
function desenharComponentes(disponiveis) {
    $("#mc_componentes").html(disponiveis.map((c) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input mc-componente campo-mc" id="mc_comp_${c.chave}" value="${c.chave}"><label class="custom-control-label" for="mc_comp_${c.chave}">${escapar(c.rotulo)}</label></div>`).join(""));
}
function textoFormula() {
    const marcados = $(".mc-componente:checked").map(function () { return $(this).next("label").text(); }).get();
    $("#mc_formula_texto").text(marcados.length ? marcados.join(" ") : "nenhum item marcado");
}

// ------------------------------------------------------------------------------------- preencher / ler
function preencher(c) {
    atual = c;
    if (c.componentes_disponiveis) desenharComponentes(c.componentes_disponiveis);
    $("#mc_ativo").prop("checked", c.ativo === "S");
    $(`input[name=mc_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    const webDisponivel = !!(c.ambiente && c.ambiente.importacao_web_disponivel);
    $("#mc_proc_web").prop("disabled", !webDisponivel && c.processado_por !== "WEB");
    $("#mc_web_em_breve").toggleClass("d-none", webDisponivel);
    $("#mc_url").val(c.url && c.url !== URL_PADRAO ? c.url : "");
    const marcador = (possui) => (possui ? (c.tokens_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    $("#mc_application_token").val("").attr("placeholder", marcador(c.possui_application_token));
    $("#mc_company_token").val("").attr("placeholder", marcador(c.possui_company_token));
    for (const k of TODOS_SWITCHES) $(`#mc_${k}`).prop("checked", c[k] === "S");
    $("#mc_unidade_produto").val(c.unidade_produto || "UNIDADE_PADRAO_SAIDA");
    $("#mc_registros_por_requisicao").val(Number(c.registros_por_requisicao) || 0);
    $("#mc_calculo_estoque").val(c.calculo_estoque === "ESTOQUE_CUSTOMIZADO" ? "ESTOQUE_CUSTOMIZADO" : "ESTOQUE_REAL");
    $("#mc_bloco_formula").toggleClass("d-none", c.calculo_estoque !== "ESTOQUE_CUSTOMIZADO");
    $(".mc-componente").prop("checked", false);
    (c.componentes_estoque || []).forEach((k) => $(`#mc_comp_${k}`).prop("checked", true));
    textoFormula();
    $(".mc-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#mc_setor_${s.setor}`).length) $("#mc_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input mc-setor" id="mc_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="mc_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#mc_setor_${s.setor}`).prop("checked", true);
    });
    $("#mc_tabelas").html((c.tabelas_preco || []).map(linhaTabela).join("") || linhaTabelaVazia());
    $("#mc_tipos").html((c.tipos_pedido_status || []).map(linhaTipo).join("") || linhaTipoVazia());
    $("#mc_observacao_cliente_novo").val(c.observacao_cliente_novo || "");
    $("#mc_pedidos_como").val(c.pedidos_como === "ORCAMENTO" ? "ORCAMENTO" : "PEDIDO");
    $("#mc_ler_pedidos_desde").val(paraCampo(c.ler_pedidos_desde));
    $("#mc_sem_cor").prop("checked", !c.cor_pedido);
    $("#mc_cor_pedido").val(c.cor_pedido || "#ffff00").prop("disabled", !c.cor_pedido);
    for (const k of CODIGOS) valorSelect(`#mc_${k}`, c[k], `${c[k]} (inativo)`);
    $("#mc_campo_extra_prazo_id").val(Number(c.campo_extra_prazo_id) || 0);
    $("#mc_ultima_importacao").text(c.ultima_importacao ? dataHoraBr(c.ultima_importacao) : "nenhuma");
    $("#mc_ultima_titulos").text(c.ultima_sincronia_titulos ? dataHoraBr(c.ultima_sincronia_titulos) : "nenhum");
    $("#mc_alteracao_web").text(c.data_alteracao_web ? dataHoraBr(c.data_alteracao_web) : "nenhuma");
    const amb = c.ambiente || {};
    const avisos = [];
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: os tokens não podem ser gravados. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#mc_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#mc_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=mc_processado]:checked").val() || "DESKTOP",
        url: $("#mc_url").val().trim(), unidade_produto: $("#mc_unidade_produto").val(),
        registros_por_requisicao: $("#mc_registros_por_requisicao").val() === "" ? 0 : Number($("#mc_registros_por_requisicao").val()),
        calculo_estoque: $("#mc_calculo_estoque").val(),
        componentes_estoque: $(".mc-componente:checked").map(function () { return $(this).val(); }).get(),
        setores_estoque: $(".mc-setor:checked").map(function () { return Number($(this).val()); }).get(),
        tabelas_preco: tabelasDaTela(), tipos_pedido_status: tiposDaTela(),
        observacao_cliente_novo: $("#mc_observacao_cliente_novo").val().trim(), pedidos_como: $("#mc_pedidos_como").val(),
        ler_pedidos_desde: doCampo($("#mc_ler_pedidos_desde").val()),
        cor_pedido: $("#mc_sem_cor").is(":checked") ? "" : $("#mc_cor_pedido").val(),
        campo_extra_prazo_id: $("#mc_campo_extra_prazo_id").val() === "" ? 0 : Number($("#mc_campo_extra_prazo_id").val()),
    };
    for (const k of CODIGOS) d[k] = n(`#mc_${k}`);
    for (const k of TODOS_SWITCHES) d[k] = $(`#mc_${k}`).is(":checked") ? "S" : "N";
    for (const k of ["application_token", "company_token"]) { const v = $(`#mc_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.url && !/^https:\/\/\S+/i.test(d.url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(d.url)) pendencias.push(["mc_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.application_token && !(atual && atual.possui_application_token)) pendencias.push(["mc_application_token", "Para ligar, informe o ApplicationToken"]);
        if (!d.company_token && !(atual && atual.possui_company_token)) pendencias.push(["mc_company_token", "Para ligar, informe o CompanyToken"]);
    }
    if (!Number.isInteger(d.registros_por_requisicao) || d.registros_por_requisicao < 0 || d.registros_por_requisicao > 500) pendencias.push(["mc_registros_por_requisicao", "Produtos por envio: informe um número inteiro de 0 a 500"]);
    if (!Number.isInteger(d.campo_extra_prazo_id) || d.campo_extra_prazo_id < 0) pendencias.push(["mc_campo_extra_prazo_id", "Campo extra do prazo de entrega: informe o número do campo (0 = não usa)"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !d.componentes_estoque.length) pendencias.push(["mc_componentes", "Com o estoque calculado, marque ao menos um item da fórmula"]);
    if (d.tabelas_preco.some((t) => !t.tabela)) pendencias.push(["mc_tabelas", "Tabelas de preço: escolha a tabela em cada linha (ou remova a linha)"]);
    const tabelas = d.tabelas_preco.filter((t) => t.tabela).map((t) => t.tabela);
    if (new Set(tabelas).size !== tabelas.length) pendencias.push(["mc_tabelas", "Tabelas de preço: a mesma tabela está em mais de uma linha"]);
    if (d.tabelas_preco.length && d.tabelas_preco.filter((t) => t.padrao === "S").length !== 1) pendencias.push(["mc_tabelas", "Tabelas de preço: marque a tabela padrão"]);
    if (d.tipos_pedido_status.some((t) => !t.tipo || !t.status)) pendencias.push(["mc_tipos", "Status por tipo de pedido: escolha o tipo e o status em cada linha (ou remova a linha)"]);
    const tipos = d.tipos_pedido_status.filter((t) => t.tipo).map((t) => t.tipo);
    if (new Set(tipos).size !== tipos.length) pendencias.push(["mc_tipos", "Status por tipo de pedido: o mesmo tipo está em mais de uma linha"]);
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if (!d.setor_estoque_id) pendencias.push(["mc_setor_estoque_id", "Para importar pelo Maestria ERP, escolha o setor de estoque do pedido"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["mc_tipo_recebimento_padrao_id", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
    }
    $("#form_mercos .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#mc_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_mc_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_mc_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à Mercos...');
    const corpo = { empresa_id: empresa, url: d.url };
    if (d.application_token) corpo.application_token = d.application_token;
    if (d.company_token) corpo.company_token = d.company_token;
    const r = await api_requisicao("POST", "/mercos/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#mc_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const nomes = (l) => (l || []).slice(0, 6).map((x) => escapar(x.nome)).join(", ") + ((l || []).length > 6 ? "…" : "");
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b>
        ${(t.formas_pagamento || []).length} forma(s) de pagamento${t.formas_pagamento && t.formas_pagamento.length ? ` (${nomes(t.formas_pagamento)})` : ""},
        ${(t.condicoes_pagamento || []).length} condição(ões) de pagamento e ${(t.segmentos || []).length} segmento(s) de clientes na Mercos.`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
}

// ---------------------------------------------------------------------------------------- fila de envio
const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", desktop: "badge-secondary" };
let filaOffset = 0;

function marcadosFila() {
    return $(".mc-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

/** A fila só aparece com a integração ligada pelo Maestria ERP (nas outras empresas quem envia é o desktop). */
function mostrarFila(c) {
    const web = c && c.ativo === "S" && c.processado_por === "WEB";
    $("#card_fila, #card_cargas").toggleClass("d-none", !web);
    if (web) carregarFila(true);
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#mc_fila").empty(); $("#mc_fila_todos").prop("checked", false); }
    const situacao = $("#mc_fila_situacao").val();
    const r = await api_requisicao("GET", `/mercos/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#mc_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#mc_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="mc-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#mc_fila tr").length) $("#mc_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a Mercos está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#mc_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.desktop ? ` · ${c.desktop} cadastro(s) para o SAX desktop` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/mercos/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || (r.dados.envio && r.dados.envio.itens) || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
}

const CARGAS = {
    auxiliares: ["cadastros auxiliares", "Tabelas de preço, grupos e subgrupos com \"Site\" e as transportadoras, condições e formas de pagamento, status e tipos de pedido marcados para a Mercos entram na fila."],
    clientes: ["clientes", "Os clientes marcados para a Mercos entram na fila, com as tabelas de preço e as condições de pagamento liberadas a eles. Envie antes os cadastros auxiliares."],
    produtos: ["produtos", "Os produtos ativos com \"Site\" entram na fila (com o saldo e o preço), e as fotos deles (só as que ainda não foram). Envie antes os cadastros auxiliares (grupos e subgrupos) e, se a Mercos já tem produtos, busque os códigos deles primeiro."],
    estoques: ["estoques", "O saldo de todos os produtos ativos com \"Site\", nos setores da integração, entra na fila."],
    precos: ["preços", "O preço de todos os produtos ativos com \"Site\", nas tabelas de preço com \"Site\", entra na fila."],
};

async function carga(botao) {
    if (bloqueado(botao)) return;
    const tipo = $(botao).data("carga");
    const [nome, texto] = CARGAS[tipo];
    const c = await Swal.fire({ icon: "question", title: `Carga inicial de ${nome}?`, text: texto, showCancelButton: true, confirmButtonText: "Sim, pôr na fila", cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao("POST", `/mercos/empresa/${empresa}/carga/${tipo}`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, `Não foi possível fazer a carga de ${nome}`);
    Swal.fire({ icon: r.dados.total ? "success" : "info", title: r.dados.total ? "Na fila" : "Nada a enviar", text: r.dados.message });
    carregarFila(true);
}

async function buscarCodigos() {
    if (bloqueado("#btn_carga_codigos")) return;
    const c = await Swal.fire({ icon: "question", title: "Buscar os códigos dos produtos na Mercos?", text: "O Maestria ERP lê todos os produtos cadastrados na Mercos e liga cada um ao produto do Maestria ERP pelo código (código do produto e sigla da unidade, ex.: 120-UN). Assim a carga de produtos atualiza os que já existem lá em vez de criar repetidos. Pode demorar: o sino avisa quando terminar.", showCancelButton: true, confirmButtonText: "Sim, buscar", cancelButtonText: "Voltar" });
    if (!c.isConfirmed) return;
    const $b = $("#btn_carga_codigos").prop("disabled", true);
    const r = await api_requisicao("POST", `/mercos/empresa/${empresa}/carga/codigos`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os códigos dos produtos");
    Swal.fire({ icon: "success", title: "Busca iniciada", text: r.dados.message });
}

function ligarFila() {
    $(".mc-carga").on("click", function () { carga(this); });
    $("#btn_carga_codigos").on("click", buscarCodigos);
    $("#mc_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#mc_fila").on("change", ".mc-fila-item", atualizarBotoesFila);
    $("#mc_fila_todos").on("change", function () { $(".mc-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_titulos").on("click", async () => {
        if (bloqueado("#btn_fila_titulos")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar os títulos vencidos?", text: "Os títulos vencidos e em aberto dos clientes com código da Mercos entram na fila, e a Mercos é avisada dos que foram pagos desde o último envio.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (!c.isConfirmed) return;
        await acaoFila("#btn_fila_titulos", "POST", "/titulos", {}, "Não foi possível enviar os títulos vencidos");
        carregar();
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à Mercos. Estoque e preço voltam para a fila na próxima mudança do produto.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
}

// ------------------------------------------------------------------------------------------- gravação
async function carregar() {
    const c = await api_requisicao("GET", `/mercos/empresa/${empresa}`);
    if (!c.ok) {
        $("#mc_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    mostrarFila(c.dados);
}
async function salvar() {
    if (bloqueado("#btn_mc_salvar")) return;
    const d = dadosTela();
    if (!validar(d)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o <b>Maestria ERP importa os pedidos e orçamentos</b> desta empresa (a cada 5 minutos ou pelo \"Sincronizar\" da tela Pedidos da Mercos) e <b>envia à Mercos</b> os cadastros (produtos, clientes, tabelas de preço, grupos, transportadoras, condições e formas de pagamento, status e tipos de pedido), o estoque, os preços, a situação dos pedidos, as notas e os títulos vencidos (fila de envio desta tela). O SAX desktop deixa de fazer isso para esta empresa, para nada ir duas vezes. Também vão as fotos dos produtos, as promoções e as alterações dos pedidos. Para começar, use as cargas iniciais no fim desta tela.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_mc_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/mercos/empresa/${empresa}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success("Integração Mercos salva.");
    await carregar();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

// ---------------------------------------------------------------------------------------------- início
function semEmpresa(titulo, texto) {
    $("#form_mercos").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#mc_sem_empresa").removeClass("d-none");
}
async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Mercos ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "mercos");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Mercos não está ativada", "Nenhuma empresa liberada para você tem a Mercos ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Mercos não está ativada para esta empresa", `A empresa ${pedida} não tem a Mercos ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#mc_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/mercos/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/mercos/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    desenharSwitches();
    await carregarListas();
    $("#form_mercos").removeClass("d-none");
    await carregar();
    $("#form_mercos").on("input change", ".campo-mc, .mc-setor, #mc_tabelas select, #mc_tabelas input, #mc_tipos select", () => { alterado = true; });
    $("input[name=mc_processado]").on("change", avisoTrava);
    $("#mc_calculo_estoque").on("change", function () { $("#mc_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#mc_componentes").on("change", ".mc-componente", textoFormula);
    $("#mc_sem_cor").on("change", function () { $("#mc_cor_pedido").prop("disabled", $(this).is(":checked")); });
    $("#btn_tabela_nova").on("click", () => {
        $("#mc_tabelas tr.vazio").remove();
        $("#mc_tabelas").append(linhaTabela({ padrao: $("#mc_tabelas tr").length ? "N" : "S" }));
        $("#mc_tabelas tr:last .t-tabela").trigger("focus");
        alterado = true;
    });
    $("#btn_tipo_novo").on("click", () => {
        $("#mc_tipos tr.vazio").remove();
        $("#mc_tipos").append(linhaTipo());
        $("#mc_tipos tr:last .p-tipo").trigger("focus");
        alterado = true;
    });
    $("#mc_tabelas, #mc_tipos").on("click", ".btn-linha-remover", function () {
        const $corpo = $(this).closest("tbody");
        $(this).closest("tr").remove();
        if (!$corpo.find("tr").length) $corpo.html($corpo.is("#mc_tabelas") ? linhaTabelaVazia() : linhaTipoVazia());
        alterado = true;
    });
    $("#btn_mc_testar").on("click", testar);
    $("#btn_mc_salvar").on("click", salvar);
    ligarFila();
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
    iniciarHistorico({ tabela: "integracao_mercos", registroId: empresa });
}

$(iniciar);
