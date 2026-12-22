import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > AnyMarket — página única no padrão de formulário (molde: Loja Integrada).
 * Empresas: as liberadas ao usuário com a AnyMarket ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/anymarket/empresa/:id (inclui vendedores por marketplace e setores do estoque, que trocam a
 * lista inteira; o token em branco mantém o atual; estoque_por_local e as características das medidas do catálogo); "Testar conexão" (POST /integracao/anymarket/testar) confere o token
 * e o feed de pedidos; "Sincronizar agora" (POST .../empresa/:id/sincronizar, 433.51); log em GET .../log. Fila de envio
 * (catálogo — produto, grade, fotos, marca, categoria, grupo, subgrupo e local de estoque —, estoque, preço, nota, XML,
 * rastreio e cancelamento) em GET .../fila (filtros situacao e objeto): reenviar, "Enviar agora" e "Enviar estoque e preço
 * de todos" com 433.50, excluir com 433.52 (DELETE .../fila). As datas da API vêm no horário de Brasília.
 */

let empresa = null;
let atual = null;
let alterado = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], tiposPedido: [], caracteristicas: [] };
const SWITCHES = ["importar_pagos", "importar_pendentes", "importar_fulfillment", "remover_full_sem_endereco", "cancelar_no_sax", "cancelar_aprovados",
    "transportadora_por_estado", "separar_produtos", "estoque_ao_importar", "confirmar_feed", "nome_cobranca", "endereco_cobranca", "calcular_ipi",
    "integrar_estoque", "integrar_preco", "integrar_produto", "enviado_ao_faturar", "atualizar_conemb", "atualizar_ocoren", "estoque_por_local",
    "faturar_full", "avisar_faturamento_full"];
const MEDIDAS = ["largura", "altura", "comprimento"];
const TIPOS_ANUNCIO = [["TODOS", "Todos"], ["MERCADOLIVRE_CLASSICO", "Mercado Livre clássico"], ["MERCADOLIVRE_PREMIUM", "Mercado Livre premium"]];
let logOffset = 0;
let filaOffset = 0;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataHoraBr = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 16)}` : "");
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o token</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#am_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=am_processado]:checked").val() === "WEB";
    $("#am_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da AnyMarket (a cada 5 minutos e pelo botão "Sincronizar agora") e envia a fila. Ao salvar, a integração automática do SAX desktop desta empresa é desligada, para o mesmo pedido não entrar duas vezes. Pedidos já importados pelo SAX desktop não são duplicados.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da AnyMarket e envia a ela o estoque, o preço e a situação dos pedidos. O Maestria ERP não lê pedidos desta empresa.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${escapar(x.codigo)}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, tiposPedido, caracteristicas] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/tipo_pedido/", { limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }), pegar("/caracteristica/"),
    ]);
    listas.caracteristicas = caracteristicas;
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    listas.tiposPedido = tiposPedido;
    $("#am_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input am-setor" id="am_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="am_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#am_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#am_tabela_pedido", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#am_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#am_tipo_recebimento", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#am_forma_pagamento", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
    opcoes("#am_tipo_pedido", listas.tiposPedido, (t) => `${t.codigo} - ${t.descricao || t.tipo || ""}`, "Nenhum");
    for (const m of MEDIDAS) opcoes(`#am_caracteristica_${m}`, listas.caracteristicas, (c) => `${c.codigo} - ${c.descricao}`, "Não envia");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function partesFormula(partes, marcadas) {
    $("#am_formula_partes").html((partes || []).map((p) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input am-formula" id="am_formula_${escapar(p.chave)}" value="${escapar(p.chave)}" ${(marcadas || []).includes(p.chave) ? "checked" : ""}>
        <label class="custom-control-label" for="am_formula_${escapar(p.chave)}">${escapar(p.rotulo)}</label></div>`).join(""));
}

function preencher(c) {
    atual = c;
    $("#am_ativo").prop("checked", c.ativo === "S");
    $(`input[name=am_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#am_url").val(c.url && c.url !== "https://api.anymarket.com.br/v2" ? c.url : "");
    $("#am_token").val("").attr("placeholder", c.possui_token ? (c.token_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    for (const k of SWITCHES) $(`#am_${k}`).prop("checked", c[k] === "S");
    $("#am_pagos_como").val(c.pagos_como === "ORCAMENTO" ? "ORCAMENTO" : "PEDIDO");
    $("#am_data_pedido").val(c.data_pedido || "DATA_ANYMARKET");
    $("#am_produto_pedido_por").val(c.produto_pedido_por || "SKU");
    $("#am_produto_estoque_por").val(c.produto_estoque_por || "SKU");
    $("#am_vendedor").val(c.vendedor_padrao_id || "");
    $("#am_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#am_transportadora").val(c.transportadora_padrao_id || "");
    $("#am_transportadora_texto").val(c.transportadora_padrao_id ? `${c.transportadora_padrao_id} - ${c.transportadora_padrao_nome || ""}` : "");
    valorSelect("#am_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#am_tabela_pedido", c.tabela_preco_pedido_id, `Tabela ${c.tabela_preco_pedido_id}`);
    valorSelect("#am_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#am_tipo_recebimento", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#am_forma_pagamento", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    valorSelect("#am_tipo_pedido", c.tipo_pedido_id, `Tipo de pedido ${c.tipo_pedido_id}`);
    for (const m of MEDIDAS) valorSelect(`#am_caracteristica_${m}`, c[`caracteristica_${m}_id`], `Característica ${c[`caracteristica_${m}_id`]}`);
    // Faturamento do Full: transações de venda e séries da empresa escolhida (vêm com a configuração)
    const of = c.opcoes_full || {};
    opcoes("#am_transacao_full", of.transacoes || [], (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#am_serie_full", of.series || [], (x) => `${x.codigo} - ${x.nome}${x.serie ? ` (série ${x.serie})` : ""}`, "Escolha");
    opcoes("#am_plano_full", of.planos || [], (x) => `${x.codigo} - ${x.nome}`, "O da transação");
    valorSelect("#am_transacao_full", c.transacao_full_id, `Transação ${c.transacao_full_id} (inativa ou de outro tipo)`);
    valorSelect("#am_serie_full", c.serie_full_id, `Série ${c.serie_full_id}`);
    valorSelect("#am_plano_full", c.plano_full_id, `Plano ${c.plano_full_id} (inativo)`);
    partesFormula(c.formula_partes, c.formula_marcacoes);
    $("#am_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $(".am-setor").prop("checked", false);
    const nomes = new Map((c.setores_nomes || []).map((s) => [Number(s.setor), s.nome]));
    (c.setores || []).forEach((s) => {
        if (!$(`#am_setor_${s}`).length) $("#am_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input am-setor" id="am_setor_${s}" value="${s}"><label class="custom-control-label" for="am_setor_${s}">${escapar(`${s} - ${nomes.get(Number(s)) || "inativo"}`)}</label></div>`);
        $(`#am_setor_${s}`).prop("checked", true);
    });
    $("#am_vendedores").html((c.vendedores || []).map(linhaVendedor).join("") || linhaVendedorVazia());
    const amb = c.ambiente || {};
    const avisos = [];
    if (amb.chamadas_liberadas === false) avisos.push("As chamadas à AnyMarket estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (amb.rotina_agendada === false) avisos.push("A leitura automática (a cada 5 minutos) e o envio da fila estão desligados neste servidor: os pedidos só entram pelo botão “Sincronizar agora” e a fila só vai pelo “Enviar agora”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o token não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#am_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    mostrarContagens(c.contagens);
    estado(c);
    avisoTrava();
    alterado = false;
}

function mostrarContagens(cont = {}) {
    $("#am_contagens [data-cont]").each(function () { const v = (cont || {})[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

function vendedoresDaTela() {
    return $("#am_vendedores tr").not(".vazio").map(function () {
        const $l = $(this);
        return {
            marketplace: $l.find(".v-marketplace").val().trim().toUpperCase().replace(/\s+/g, "_"), tipo_anuncio: $l.find(".v-anuncio").val(),
            vendedor: Number($l.find(".v-vendedor").val()) || null, gerar_parcela: $l.find(".v-parcela").val(), preencher_frete: $l.find(".v-frete").is(":checked") ? "S" : "N",
        };
    }).get();
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#am_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=am_processado]:checked").val() || "DESKTOP",
        url: $("#am_url").val().trim(), pagos_como: $("#am_pagos_como").val(), data_pedido: $("#am_data_pedido").val(),
        produto_pedido_por: $("#am_produto_pedido_por").val(), produto_estoque_por: $("#am_produto_estoque_por").val(),
        vendedor_padrao_id: n("#am_vendedor"), transportadora_padrao_id: n("#am_transportadora"), setor_pedido_id: n("#am_setor"),
        tabela_preco_pedido_id: n("#am_tabela_pedido"), tipo_pedido_id: n("#am_tipo_pedido"),
        tipo_recebimento_padrao_id: n("#am_tipo_recebimento"), forma_pagamento_padrao_id: n("#am_forma_pagamento"),
        calculo_estoque: $("#am_calculo_estoque").val(), tabela_preco_produto_id: n("#am_tabela_produto"),
        formula_marcacoes: $(".am-formula:checked").map(function () { return $(this).val(); }).get(),
        setores: $(".am-setor:checked").map(function () { return Number($(this).val()); }).get(),
        vendedores: vendedoresDaTela(),
    };
    for (const m of MEDIDAS) d[`caracteristica_${m}_id`] = n(`#am_caracteristica_${m}`);
    d.transacao_full_id = n("#am_transacao_full");
    d.serie_full_id = n("#am_serie_full");
    d.plano_full_id = n("#am_plano_full");
    for (const k of SWITCHES) d[k] = $(`#am_${k}`).is(":checked") ? "S" : "N";
    const token = $("#am_token").val().trim();
    if (token) d.token = token;
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["am_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S" && !d.token && !(atual && atual.possui_token)) pendencias.push(["am_token", "Para ligar, informe o token da AnyMarket"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !d.formula_marcacoes.length) pendencias.push(["am_formula_partes", "Com o estoque customizado, marque o que entra no cálculo"]);
    const vistos = new Set();
    d.vendedores.forEach((v, i) => {
        const nome = v.marketplace || `linha ${i + 1}`;
        if (!v.marketplace) pendencias.push(["am_vendedores", `Vendedores, linha ${i + 1}: informe o marketplace como a AnyMarket o chama (ex.: MERCADO_LIVRE)`]);
        else if (!/^[A-Z0-9_]{1,20}$/.test(v.marketplace)) pendencias.push(["am_vendedores", `Vendedores, ${nome}: use até 20 letras, números e _`]);
        if (!v.vendedor) pendencias.push(["am_vendedores", `Vendedores, ${nome}: escolha o vendedor`]);
        const chave = `${v.marketplace}|${v.tipo_anuncio}`;
        if (v.marketplace && vistos.has(chave)) pendencias.push(["am_vendedores", `Vendedores: ${v.marketplace} (${v.tipo_anuncio === "TODOS" ? "todos os anúncios" : v.tipo_anuncio}) repetido`]);
        vistos.add(chave);
    });
    if (d.faturar_full === "S") {
        if (d.importar_fulfillment !== "S") pendencias.push(["am_importar_fulfillment", "Para faturar o Full automaticamente, marque \"Importar os pedidos do Full\""]);
        if (!d.transacao_full_id) pendencias.push(["am_transacao_full", "Para faturar o Full automaticamente, escolha a transação"]);
        if (!d.serie_full_id) pendencias.push(["am_serie_full", "Para faturar o Full automaticamente, escolha a série"]);
    }
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if (d.importar_pagos === "N" && d.importar_pendentes === "N") pendencias.push(["am_importar_pagos", "Marque ao menos \"Importar os pedidos pagos\" ou \"Importar aguardando pagamento\" para o Maestria ERP ler os pedidos"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["am_tipo_recebimento", "Para importar pelo Maestria ERP, escolha o tipo de recebimento dos pedidos"]);
        if (!d.vendedor_padrao_id && !d.vendedores.length) pendencias.push(["am_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão ou os vendedores por marketplace"]);
        if (d.integrar_preco === "S" && !d.tabela_preco_produto_id) pendencias.push(["am_tabela_produto", "Para enviar os preços, escolha a tabela de preços enviada"]);
        if (d.integrar_estoque === "S" && !d.setores.length) pendencias.push(["am_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    }
    $("#form_anymarket .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => { const $c = $("#" + pendencias[0][0]); ($c.is(":input") ? $c : $c.find(":input").first()).trigger("focus"); });
    return false;
}

function mostrarResultado(tipo, html) {
    $("#am_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_am_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_am_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à AnyMarket...');
    const corpo = { empresa_id: empresa, url: d.url };
    if (d.token) corpo.token = d.token;
    const r = await api_requisicao("POST", "/integracao/anymarket/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#am_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const feed = t.feed_pendente === true ? " Há pedidos novos esperando no feed." : t.feed_pendente === false ? " Nenhum pedido novo no feed agora." : "";
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${Number(t.pedidos_total || 0).toLocaleString("pt-BR")} pedido(s) na conta da AnyMarket.${feed}`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    if ($("#secao_log").hasClass("show")) carregarLog(true);
}

// ------------------------------------------------------------------------------- vendedores por marketplace

function linhaVendedor(v = {}) {
    const anuncio = TIPOS_ANUNCIO.map(([valor, texto]) => `<option value="${valor}" ${(v.tipo_anuncio || "TODOS") === valor ? "selected" : ""}>${texto}</option>`).join("");
    const id = `am_frete_${Math.random().toString(36).slice(2, 9)}`;
    return `<tr>
        <td><input type="text" class="form-control form-control-sm v-marketplace" maxlength="20" list="am_marketplaces" value="${escapar(v.marketplace || "")}" placeholder="MERCADO_LIVRE" aria-label="Marketplace"></td>
        <td><select class="form-control form-control-sm v-anuncio" aria-label="Tipo de anúncio">${anuncio}</select></td>
        <td><div class="input-group input-group-sm">
            <input type="text" class="form-control v-vendedor-texto" readonly value="${v.vendedor ? escapar(`${v.vendedor} - ${v.nome || ""}`) : ""}" placeholder="Escolha o vendedor" aria-label="Vendedor">
            <input type="hidden" class="v-vendedor" value="${v.vendedor || ""}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-v-vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div>
        </div></td>
        <td><select class="form-control form-control-sm v-parcela" aria-label="Parcela"><option value="UNICA" ${v.gerar_parcela !== "TODAS" ? "selected" : ""}>Única</option><option value="TODAS" ${v.gerar_parcela === "TODAS" ? "selected" : ""}>Todas</option></select></td>
        <td class="text-center"><div class="custom-control custom-checkbox d-inline-block"><input type="checkbox" class="custom-control-input v-frete" id="${id}" ${v.preencher_frete !== "N" ? "checked" : ""}><label class="custom-control-label" for="${id}"><span class="sr-only">Preencher o frete</span></label></div></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-v-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaVendedorVazia = () => '<tr class="vazio"><td colspan="6" class="text-muted">Nenhum marketplace: os pedidos entram com o vendedor padrão.</td></tr>';

// ------------------------------------------------------------------------------------------------ fila

// Rótulo do código de cada objeto da fila (estoque: id_objeto é a linha do saldo; vale o produto_id)
const CODIGO_FILA = {
    PRODUTO: "produto", FOTO_PRODUTO: "produto", PRECO_PRODUTO: "produto", ESTOQUE_PRODUTO: "produto", GRADE: "grade", FOTO_GRADE: "grade", MARCA_PRODUTO: "marca",
    CATEGORIA_PRODUTO: "categoria", GRUPO_PRODUTO: "grupo", SUBGRUPO_PRODUTO: "subgrupo", SETOR_ESTOQUE: "setor",
};
const codigoFila = (l) => {
    const rotulo = CODIGO_FILA[l.objeto];
    const codigo = l.produto_id && String(l.produto_id) !== String(l.id_objeto) ? l.produto_id : l.id_objeto;
    return rotulo ? `${rotulo} ${codigo}` : String(codigo ?? "");
};
const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", nao_enviado: "badge-secondary" };

function marcadosFila() {
    return $(".am-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#am_fila").empty(); $("#am_fila_todos").prop("checked", false); }
    const situacao = $("#am_fila_situacao").val();
    const objeto = $("#am_fila_objeto").val();
    const r = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}${objeto ? `&objeto=${encodeURIComponent(objeto)}` : ""}`);
    if (!r.ok) return $("#am_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#am_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="am-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${escapar(codigoFila(l))}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#am_fila tr").length) $("#am_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a AnyMarket está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#am_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pelo Maestria ERP` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/anymarket/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length || r.dados.erros ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem || i.resultado || "")}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}`);
    if (c.ok) mostrarContagens(c.dados.contagens);
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}`);
    if (!c.ok) {
        $("#am_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    carregarWebhook();
}

// ------------------------------------------------------------------------------------------- notificações em tempo real

let webhook = null;

async function carregarWebhook() {
    $("#am_webhook_estado").html('<span class="badge badge-light">Consultando...</span>');
    const r = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}/webhook`);
    if (!r.ok) { $("#am_webhook_estado").html(""); return; }
    mostrarWebhook(r.dados);
}

function mostrarWebhook(w) {
    webhook = w;
    const pelaWeb = !!(atual && atual.ativo === "S" && atual.processado_por === "WEB");
    let selo = '<span class="badge badge-secondary">Desativadas</span>';
    let aviso = "";
    if (w.ativo && w.na_anymarket === false) {
        selo = '<span class="badge badge-danger">Regra apagada na AnyMarket</span>';
        aviso = 'A regra das notificações não existe mais na AnyMarket. Use "Ativar" para cadastrá-la de novo; enquanto isso, os pedidos entram pela leitura a cada 5 minutos.';
    } else if (w.ativo) {
        selo = '<span class="badge badge-success">Ativas</span>';
        if (w.erro) aviso = `Não foi possível conferir a regra na AnyMarket agora (${escapar(w.erro)}).`;
    }
    if (w.ativo && !pelaWeb) aviso = 'A integração está desligada ou com o SAX desktop: as notificações chegam e são ignoradas. Desative-as.';
    if (!w.ativo && !pelaWeb) aviso = 'Para ativar, ligue a integração, escolha "Maestria ERP" em "Quem processa", informe o token e salve.';
    if (!w.disponivel) aviso = escapar(w.motivo);
    $("#am_webhook_estado").html(selo);
    $("#am_webhook_aviso").toggleClass("d-none", !aviso).html(aviso);
    $("#am_webhook_url_grupo").toggleClass("d-none", !(w.ativo && w.url));
    $("#am_webhook_url").val(w.url || "");
    $("#btn_webhook_ativar").html(`<i class="fas fa-bolt mr-1"></i> ${w.ativo ? "Ativar de novo" : "Ativar"}`).prop("disabled", !w.disponivel || !pelaWeb);
    $("#btn_webhook_desativar").toggleClass("d-none", !w.ativo);
}

async function ativarWebhook() {
    if (bloqueado("#btn_webhook_ativar")) return;
    if (alterado) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de ativar as notificações." });
    const $b = $("#btn_webhook_ativar").prop("disabled", true);
    const r = await api_requisicao("POST", `/integracao/anymarket/empresa/${empresa}/webhook`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível ativar as notificações");
    toastr.success(r.dados.message);
    mostrarWebhook(r.dados.data);
}

async function desativarWebhook({ perguntar = true } = {}) {
    if (bloqueado("#btn_webhook_desativar")) return false;
    if (perguntar) {
        const c = await Swal.fire({
            icon: "question", title: "Desativar as notificações?", showCancelButton: true, confirmButtonText: "Desativar", cancelButtonText: "Voltar",
            text: "A regra é apagada na AnyMarket e os pedidos voltam a entrar só pela leitura a cada 5 minutos.",
        });
        if (!c.isConfirmed) return false;
    }
    const $b = $("#btn_webhook_desativar").prop("disabled", true);
    const r = await api_requisicao("DELETE", `/integracao/anymarket/empresa/${empresa}/webhook`);
    $b.prop("disabled", false);
    if (!r.ok) { avisarErroApi(r, "Não foi possível desativar as notificações"); return false; }
    toastr.success(r.dados.message);
    mostrarWebhook(r.dados.data);
    return true;
}

async function salvar() {
    if (bloqueado("#btn_am_salvar")) return;
    const d = dadosTela();
    if (!validar(d)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos da AnyMarket desta empresa e envia a fila. <b>A integração automática do SAX desktop desta empresa será desligada</b>, para o mesmo pedido não entrar duas vezes.",
        });
        if (!c.isConfirmed) return;
    }
    // Notificações ativas e a integração passando para o desktop (ou desligada): elas seriam recebidas e ignoradas
    let desativarDepois = false;
    if (webhook && webhook.ativo && (d.processado_por !== "WEB" || d.ativo !== "S") && !bloqueado("#btn_webhook_desativar")) {
        const c = await Swal.fire({
            icon: "question", title: "Desativar as notificações em tempo real?", showCancelButton: true, confirmButtonText: "Sim, desativar", cancelButtonText: "Manter",
            text: "Com a integração desligada ou feita pelo SAX desktop, as notificações da AnyMarket chegam ao Maestria ERP e são ignoradas. Recomendamos desativá-las.",
        });
        desativarDepois = c.isConfirmed;
    }
    const $b = $("#btn_am_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/anymarket/empresa/${empresa}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    if (r.dados && r.dados.message && r.dados.message !== "Integração AnyMarket salva.") toastr.warning(r.dados.message, "", { timeOut: 12000 });
    else toastr.success("Integração AnyMarket salva.");
    if (desativarDepois) await desativarWebhook({ perguntar: false });
    await carregar();
    carregarFila(true);
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/anymarket/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar agora');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/anymarket/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregarContagens();
    carregarFila(true);
    if ($("#secao_log").hasClass("show")) carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#am_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/anymarket/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#am_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#am_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#am_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td class="text-break"><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#am_log tr").length) $("#am_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#am_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_anymarket").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#am_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a AnyMarket ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "anymarket");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A AnyMarket não está ativada", "Nenhuma empresa liberada para você tem a AnyMarket ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A AnyMarket não está ativada para esta empresa", `A empresa ${pedida} não tem a AnyMarket ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#am_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/anymarket/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/anymarket/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#am_link_erros").attr("href", `${base()}/param/integracoes/anymarket/pedidos?situacao=COM_ERRO,AGUARDANDO&empresa=${encodeURIComponent(empresa)}`);
    $("#am_link_pendencia").attr("href", `${base()}/param/integracoes/anymarket/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/anymarket/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_anymarket").removeClass("d-none");

    $("#form_anymarket").on("input change", ".campo-am", () => { alterado = true; });
    $("input[name=am_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da AnyMarket",
        aoSelecionar: (c) => { $("#am_vendedor").val(c.codigo); $("#am_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#am_vendedor, #am_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#am_vendedor").val(),
    }));
    $("#btn_transportadora").on("click", () => buscarFornecedor({
        titulo: "Transportadora padrão",
        aoSelecionar: (f) => { $("#am_transportadora").val(f.codigo); $("#am_transportadora_texto").val(textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { $("#am_transportadora, #am_transportadora_texto").val(""); alterado = true; }, temValor: () => !!$("#am_transportadora").val(),
    }));
    // Vendedores por marketplace
    $("#btn_vendedor_novo").on("click", () => {
        if (bloqueado("#btn_vendedor_novo")) return;
        $("#am_vendedores tr.vazio").remove();
        $("#am_vendedores").append(linhaVendedor());
        $("#am_vendedores tr:last .v-marketplace").trigger("focus");
        alterado = true;
    });
    $("#am_vendedores").on("click", ".btn-v-remover", function () { $(this).closest("tr").remove(); if (!$("#am_vendedores tr").length) $("#am_vendedores").html(linhaVendedorVazia()); alterado = true; })
        .on("input change", "input, select", () => { alterado = true; })
        .on("change", ".v-marketplace", function () { $(this).val($(this).val().trim().toUpperCase().replace(/\s+/g, "_")); })
        .on("click", ".btn-v-vendedor", function () {
            const $l = $(this).closest("tr");
            buscarColaborador({
                titulo: `Vendedor dos pedidos ${$l.find(".v-marketplace").val().trim()}`.trim(),
                aoSelecionar: (c) => { $l.find(".v-vendedor").val(c.codigo); $l.find(".v-vendedor-texto").val(textoColaborador(c)); alterado = true; },
                aoLimpar: () => { $l.find(".v-vendedor, .v-vendedor-texto").val(""); alterado = true; }, temValor: () => !!$l.find(".v-vendedor").val(),
            });
        });
    $("#am_calculo_estoque").on("change", function () { $("#am_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#am_setores_estoque, #am_formula_partes").on("change", "input", () => { alterado = true; });
    $("#btn_am_testar").on("click", testar);
    $("#btn_am_salvar").on("click", salvar);
    $("#btn_webhook_ativar").on("click", ativarWebhook);
    $("#btn_webhook_desativar").on("click", () => desativarWebhook());
    $("#btn_webhook_copiar").on("click", () => {
        const url = $("#am_webhook_url").val();
        if (!url) return;
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toastr.success("Endereço copiado."))
            .catch(() => { $("#am_webhook_url").trigger("select"); toastr.info("Selecione e copie o endereço."); });
    });
    $("#btn_sincronizar").on("click", sincronizar);
    $("#am_fila_situacao, #am_fila_objeto").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#am_fila").on("change", ".am-fila-item", atualizarBotoesFila);
    $("#am_fila_todos").on("change", function () { $(".am-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#am_link_fila").on("click", (e) => { e.preventDefault(); document.getElementById("card_fila").scrollIntoView({ behavior: "smooth", block: "start" }); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_conferir").on("click", async () => {
        if (bloqueado("#btn_fila_conferir")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar estoque e preço de todos?", text: "Todos os produtos marcados para a AnyMarket entram na fila; os anúncios recebem nos próximos minutos.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_conferir", "POST", "/conferir", {}, "Não foi possível pôr o estoque e o preço na fila");
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à AnyMarket. Nota, rastreio e cancelamento excluídos não voltam para a fila.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#am_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_anymarket", registroId: empresa });
}

$(iniciar);
