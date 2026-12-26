import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { carregarVendedores, iniciarLojas, salvarVendedores, sugerirSites, vendedoresAlterados, vendedoresDaTela } from "./magento2_lojas.js";

/*
 * Parâmetros e Configurações > Integrações > Magento 2 — página única no padrão de formulário (molde: MaestriaTech Chat).
 * Empresas: as liberadas ao usuário com o Magento 2 ativado na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/magento2/empresa/:id e o de-para em PUT .../pagamentos; "Testar conexão" (POST
 * /integracao/magento2/testar); "Sincronizar pedidos" (POST .../sincronizar, 433.69); log em GET .../log.
 * Token e chaves OAuth nunca voltam da API: em branco, mantêm os atuais.
 * Estoque, preço e situação de volta para a loja (etapas 3 a 5) gravam no mesmo PUT (setores_estoque, tabelas_preco e as
 * opções); a fila de envio à loja vem de GET .../fila (reenviar e "Enviar agora" 433.68, excluir 433.70).
 * Catálogo (etapa 6) no mesmo PUT: conjunto de atributos (lista do "Testar conexão"), categoria raiz, fotos, códigos dos
 * atributos, características das medidas e o de-para característica da grade → atributo (atributos_grade).
 * Lojas (sites) e vendedor de cada loja: magento2_lojas.js.
 * As datas da loja estão em UTC: a tela mostra e grava no horário local.
 */

let empresa = null;
let atual = null;
let alterado = false;
let metodosAlterados = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], caracteristicas: [], caracGrade: [], conjuntos: [] };
let filaOffset = 0;
const SWITCHES = ["integrar_estoque", "integrar_preco", "comentario_faturado", "enviar_fatura", "enviar_rastreio", "enviado_ao_faturar", "enviar_cancelamento", "notificar_cliente", "conferencia_noturna", "enviar_fotos"];
const ATRIBUTOS = ["marca", "codigo_barras", "largura", "altura", "comprimento"];
const MEDIDAS = ["largura", "altura", "comprimento"];
let logOffset = 0;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const p2 = (n) => String(n).padStart(2, "0");
// "AAAA-MM-DD HH:MM:SS" em UTC → Date local
const deUtc = (v) => (v ? new Date(`${String(v).replace(" ", "T")}Z`) : null);
const dataHoraBr = (d) => (d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}` : "");
const paraCampoLocal = (d) => (d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}` : "");
const localParaUtc = (v) => (v ? new Date(v).toISOString().slice(0, 19).replace("T", " ") : null);
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurado</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligado</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligado, falta o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligado, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligado, pelo Maestria ERP</span>';
    $("#m2_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=m2_processado]:checked").val() === "WEB";
    $("#m2_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja (a cada 5 minutos e pelo botão "Sincronizar pedidos") e envia à loja, pela fila de envio abaixo, o estoque, o preço, a nota, o rastreio e o cancelamento dos pedidos, as marcas, os grupos e subgrupos (categorias), os produtos, as grades e as fotos. Só o serviço padronizado continua sendo enviado pelo SAX desktop. Desligue a importação de pedidos do Magento 2 no SAX desktop desta empresa, para o mesmo pedido não entrar duas vezes.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela o catálogo, as fotos, o estoque, o preço e a situação dos pedidos. O Maestria ERP não lê pedidos nem envia dados desta empresa à loja.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, caracteristicas, caracGrade] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/caracteristica/"), pegar("/carac_grade/"),
    ]);
    listas.caracteristicas = caracteristicas;
    listas.caracGrade = caracGrade;
    for (const m of MEDIDAS) opcoes(`#m2_caracteristica_${m}`, caracteristicas, (c) => `${c.codigo} - ${c.descricao}`, "Não envia");
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    $("#m2_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input m2-setor" id="m2_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="m2_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#m2_tabela_base", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    opcoes("#m2_setor", setores.filter((s) => s.ativo !== "N"), (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#m2_tabela", tabelas.filter((t) => t.ativo !== "N"), (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#m2_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#m2_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

function preencher(c) {
    atual = c;
    $("#m2_ativo").prop("checked", c.ativo === "S");
    $(`input[name=m2_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#m2_url").val(c.url || "");
    $("#m2_autenticacao").val(c.autenticacao || "BEARER").trigger("change");
    $("#m2_token").val("").attr("placeholder", c.possui_token ? (c.token_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    for (const k of ["consumer_key", "consumer_secret", "access_token", "token_secret"]) $(`#m2_${k}`).val("").attr("placeholder", c[`possui_${k}`] ? "•••••• configurado" : "Não configurado");
    if (c.website_id && !$(`#m2_website option[value="${c.website_id}"]`).length) $("#m2_website").append(`<option value="${c.website_id}">Site ${c.website_id}</option>`);
    $("#m2_website").val(c.website_id ? String(c.website_id) : "");
    $("#m2_modo_estoque").val(c.modo_estoque || "LEGADO");
    $("#m2_fonte").val(c.fonte_estoque || "");
    $("#m2_vendedor").val(c.vendedor_padrao_id || "");
    $("#m2_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#m2_transportadora").val(c.transportadora_padrao_id || "");
    $("#m2_transportadora_texto").val(c.transportadora_padrao_id ? `${c.transportadora_padrao_id} - ${c.transportadora_padrao_nome || ""}` : "");
    $("#m2_setor").val(c.setor_pedido_id ? String(c.setor_pedido_id) : "");
    $("#m2_tabela").val(c.tabela_preco_pedido_id ? String(c.tabela_preco_pedido_id) : "");
    $("#m2_frete").val(c.frete_pedido || "C");
    $("#m2_atributo").val(c.atributo_documento && c.atributo_documento !== "cpf" ? c.atributo_documento : "");
    $("#m2_tipo_padrao").val(c.tipo_recebimento_padrao_id ? String(c.tipo_recebimento_padrao_id) : "");
    $("#m2_forma_padrao").val(c.forma_pagamento_padrao_id ? String(c.forma_pagamento_padrao_id) : "");
    for (const k of SWITCHES) $(`#m2_${k}`).prop("checked", c[k] === "S");
    $("#m2_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $("#m2_formula_estoque").val(c.formula_estoque || "");
    $("#m2_status_faturado").val(c.status_faturado || "");
    $(".m2-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#m2_setor_${s.setor}`).length) $("#m2_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input m2-setor" id="m2_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="m2_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#m2_setor_${s.setor}`).prop("checked", true);
    });
    const base = (c.tabelas_preco || []).find((t) => !t.grupo);
    $("#m2_tabela_base").val(base ? String(base.tabela) : "");
    $("#m2_grupos").html((c.tabelas_preco || []).filter((t) => t.grupo).map(linhaGrupo).join("") || linhaGrupoVazia());
    // Catálogo (etapa 6)
    if (c.conjunto_atributos_id && !$(`#m2_conjunto option[value="${c.conjunto_atributos_id}"]`).length) $("#m2_conjunto").append(`<option value="${c.conjunto_atributos_id}">Conjunto ${c.conjunto_atributos_id}</option>`);
    $("#m2_conjunto").val(c.conjunto_atributos_id ? String(c.conjunto_atributos_id) : "");
    $("#m2_categoria_raiz").val(c.categoria_raiz_id || "");
    for (const a of ATRIBUTOS) $(`#m2_atributo_${a}`).val(c[`atributo_${a}`] ?? "");
    for (const m of MEDIDAS) $(`#m2_caracteristica_${m}`).val(c[`caracteristica_${m}_id`] ? String(c[`caracteristica_${m}_id`]) : "");
    $("#m2_fator_peso").val(c.fator_peso ? String(c.fator_peso).replace(".", ",") : "");
    $("#m2_atributos_grade").html((c.atributos_grade || []).map(linhaAtributo).join("") || linhaAtributoVazia());
    const ultima = deUtc(c.ultima_leitura_pedidos);
    $("#m2_ler_desde").val(paraCampoLocal(ultima));
    $("#m2_ultima_leitura").text(ultima ? dataHoraBr(ultima) : "ainda não lidos");
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas a esta loja estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o token não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#m2_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#m2_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#m2_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=m2_processado]:checked").val() || "DESKTOP",
        url: $("#m2_url").val().trim(), autenticacao: $("#m2_autenticacao").val(), website_id: n("#m2_website"),
        modo_estoque: $("#m2_modo_estoque").val(), fonte_estoque: $("#m2_fonte").val().trim(),
        vendedor_padrao_id: n("#m2_vendedor"), transportadora_padrao_id: n("#m2_transportadora"), setor_pedido_id: n("#m2_setor"),
        tabela_preco_pedido_id: n("#m2_tabela"), frete_pedido: $("#m2_frete").val(), atributo_documento: $("#m2_atributo").val().trim() || "cpf",
        tipo_recebimento_padrao_id: n("#m2_tipo_padrao"), forma_pagamento_padrao_id: n("#m2_forma_padrao"),
        ultima_leitura_pedidos: localParaUtc($("#m2_ler_desde").val()),
        calculo_estoque: $("#m2_calculo_estoque").val(), formula_estoque: $("#m2_formula_estoque").val().trim(), status_faturado: $("#m2_status_faturado").val().trim(),
        setores_estoque: $(".m2-setor:checked").map(function () { return Number($(this).val()); }).get(),
        tabelas_preco: [
            ...($("#m2_tabela_base").val() ? [{ tabela: Number($("#m2_tabela_base").val()), grupo: "" }] : []),
            ...$("#m2_grupos tr").not(".vazio").map(function () { return { tabela: Number($(this).find(".g-tabela").val()) || null, grupo: $(this).find(".g-grupo").val().trim() }; }).get(),
        ],
    };
    for (const k of SWITCHES) d[k] = $(`#m2_${k}`).is(":checked") ? "S" : "N";
    d.conjunto_atributos_id = n("#m2_conjunto");
    d.categoria_raiz_id = n("#m2_categoria_raiz");
    for (const a of ATRIBUTOS) d[`atributo_${a}`] = $(`#m2_atributo_${a}`).val().trim();
    for (const m of MEDIDAS) d[`caracteristica_${m}_id`] = n(`#m2_caracteristica_${m}`);
    d.fator_peso = $("#m2_fator_peso").val().trim() || null;
    d.atributos_grade = $("#m2_atributos_grade tr").not(".vazio").map(function () {
        return { caracteristica_id: Number($(this).find(".a-carac").val()) || null, atributo: $(this).find(".a-codigo").val().trim() };
    }).get();
    for (const k of ["token", "consumer_key", "consumer_secret", "access_token", "token_secret"]) { const v = $(`#m2_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["m2_url", "Endereço da loja: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["m2_url", "Para ligar, informe o endereço da loja"]);
        if (d.autenticacao === "BEARER" && !d.token && !(atual && atual.possui_token)) pendencias.push(["m2_token", "Para ligar, informe o token de integração"]);
        if (d.autenticacao === "OAUTH") {
            ["consumer_key", "consumer_secret", "access_token", "token_secret"].filter((k) => !d[k] && !(atual && atual[`possui_${k}`]))
                .forEach((k) => pendencias.push([`m2_${k}`, `Para ligar, informe ${$(`label[for=m2_${k}]`).text()}`]));
        }
    }
    if (d.modo_estoque === "MSI" && !d.fonte_estoque) pendencias.push(["m2_fonte", "Com o estoque MSI, informe a fonte de estoque"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !d.formula_estoque) pendencias.push(["m2_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque"]);
    if (d.status_faturado && !/^[a-z0-9_]{1,50}$/.test(d.status_faturado)) pendencias.push(["m2_status_faturado", "Status na loja ao faturar: use o código do status (letras minúsculas, números e _)"]);
    for (const a of ATRIBUTOS) {
        if (d[`atributo_${a}`] && !/^[a-z][a-z0-9_]{0,59}$/.test(d[`atributo_${a}`])) pendencias.push([`m2_atributo_${a}`, `Atributo da loja (${$(`label[for=m2_atributo_${a}]`).text() || a}): use o código do atributo (letras minúsculas, números e _)`]);
    }
    if (d.fator_peso && !(Number(String(d.fator_peso).replace(",", ".")) > 0)) pendencias.push(["m2_fator_peso", "Fator de peso: informe um número maior que zero"]);
    d.atributos_grade.forEach((x, i) => {
        if (!x.caracteristica_id) pendencias.push(["m2_atributos_grade", `Atributos da grade, linha ${i + 1}: escolha a característica`]);
        if (!/^[a-z][a-z0-9_]{0,59}$/.test(x.atributo)) pendencias.push(["m2_atributos_grade", `Atributos da grade, linha ${i + 1}: informe o código do atributo na loja (letras minúsculas, números e _)`]);
    });
    if (new Set(d.atributos_grade.map((x) => x.caracteristica_id)).size !== d.atributos_grade.length) pendencias.push(["m2_atributos_grade", "Atributos da grade: a mesma característica aparece duas vezes"]);
    if (d.integrar_estoque === "S" && d.processado_por === "WEB" && !d.setores_estoque.length) pendencias.push(["m2_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    const grupos = d.tabelas_preco.filter((t) => t.grupo !== "" || !t.tabela);
    grupos.forEach((t, i) => {
        if (!t.tabela) pendencias.push(["m2_grupos", `Grupo de cliente da linha ${i + 1}: escolha a tabela de preços`]);
        if (!t.grupo) pendencias.push(["m2_grupos", `Grupo de cliente da linha ${i + 1}: informe o código do grupo na loja`]);
    });
    const vistos = grupos.map((t) => t.grupo.toLowerCase()).filter(Boolean);
    if (new Set(vistos).size !== vistos.length) pendencias.push(["m2_grupos", "Há grupo de cliente repetido nas tabelas de preços"]);
    if (d.processado_por === "WEB") {
        if (!d.vendedor_padrao_id) pendencias.push(["m2_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["m2_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
    }
    $("#form_magento2 .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#m2_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    const $b = $("#btn_m2_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const r = await api_requisicao("POST", "/integracao/magento2/testar", { empresa_id: empresa, ...d });
    $b.prop("disabled", false);
    if (!r.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const sel = $("#m2_website").val();
    $("#m2_website").html('<option value="">Todos os sites</option>' + (t.websites || []).map((w) => `<option value="${w.id}">${escapar(w.nome)} (${escapar(w.codigo)})</option>`).join("")).val(sel || "");
    if ((t.conjuntos || []).length) {
        const conj = $("#m2_conjunto").val();
        $("#m2_conjunto").html('<option value="">Escolha</option>' + t.conjuntos.map((c) => `<option value="${c.id}">${escapar(`${c.nome} (${c.id})`)}</option>`).join("")).val(conj || "");
    }
    sugerirSites(t.websites);
    if (t.msi && $("#m2_modo_estoque").val() !== "MSI") t.avisos = [...(t.avisos || []), `A loja usa várias fontes de estoque (MSI): ${(t.fontes || []).map((f) => f.codigo).join(", ")}.`];
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${(t.websites || []).length} site(s) e ${(t.lojas || []).length} loja(s) encontrados.`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------------- de-para de pagamento

function linhaMetodo(m = {}) {
    const tipo = listas.tipos.map((t) => `<option value="${t.codigo}" ${Number(m.tipo_recebimento_id) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join("");
    const forma = listas.formas.map((f) => `<option value="${f.codigo}" ${Number(m.forma_pagamento_id) === Number(f.codigo) ? "selected" : ""}>${escapar(`${f.codigo} - ${f.descricao}`)}</option>`).join("");
    return `<tr>
        <td><input type="text" class="form-control form-control-sm m-metodo" maxlength="100" value="${escapar(m.metodo || "")}" placeholder="pagarme_creditcard" aria-label="Método da loja"></td>
        <td><input type="text" class="form-control form-control-sm m-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm m-tipo" aria-label="Tipo de recebimento"><option value="">Escolha</option>${tipo}</select></td>
        <td><select class="form-control form-control-sm m-forma" aria-label="Forma de pagamento"><option value="">Pelo tipo de recebimento</option>${forma}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-metodo-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}

async function carregarMetodos() {
    const r = await api_requisicao("GET", `/integracao/magento2/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#m2_metodos").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar os métodos.</td></tr>');
    const lista = r.dados.data || [];
    $("#m2_metodos").html(lista.length ? lista.map(linhaMetodo).join("") : '<tr class="vazio"><td colspan="5" class="text-muted">Nenhum método. Todos os pedidos usam o tipo de recebimento padrão.</td></tr>');
    const sem = r.dados.metodos_sem_depara || [];
    $("#m2_sem_depara").toggleClass("d-none", !sem.length).html(sem.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Métodos sem de-para</b> nos pedidos importados (entraram com o tipo padrão): ${sem.map((s) => `<a href="#" class="m-adicionar" data-metodo="${escapar(s.metodo)}">${escapar(s.metodo)}</a> (${s.pedidos})`).join(", ")}. Clique para adicionar.`
        : "");
    metodosAlterados = false;
}

function metodosDaTela() {
    return $("#m2_metodos tr").not(".vazio").map(function () {
        const $l = $(this);
        return { metodo: $l.find(".m-metodo").val().trim(), descricao: $l.find(".m-descricao").val().trim(), tipo_recebimento_id: Number($l.find(".m-tipo").val()) || null, forma_pagamento_id: Number($l.find(".m-forma").val()) || null };
    }).get().filter((m) => m.metodo || m.tipo_recebimento_id);
}

function adicionarMetodo(metodo = "") {
    $("#m2_metodos tr.vazio").remove();
    $("#m2_metodos").append(linhaMetodo({ metodo }));
    $("#m2_metodos tr:last .m-tipo").trigger("focus");
    metodosAlterados = true;
}

// ------------------------------------------------------------------------------------- grupos de cliente (preço)

function linhaGrupo(g = {}) {
    const tabelas = listas.tabelas.map((t) => `<option value="${t.codigo}" ${Number(g.tabela) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.descricao}`)}</option>`).join("");
    return `<tr>
        <td><select class="form-control form-control-sm g-tabela" aria-label="Tabela de preços"><option value="">Escolha</option>${tabelas}</select></td>
        <td><input type="text" class="form-control form-control-sm g-grupo" maxlength="50" value="${escapar(g.grupo || "")}" placeholder="Wholesale" aria-label="Grupo de cliente na loja"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-grupo-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaGrupoVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum grupo de cliente: todos pagam o preço da loja.</td></tr>';

// ------------------------------------------------------------------------------------- atributos da grade (catálogo)

function linhaAtributo(a = {}) {
    const caracs = listas.caracGrade.map((c) => `<option value="${c.codigo}" ${Number(a.caracteristica_id) === Number(c.codigo) ? "selected" : ""}>${escapar(`${c.codigo} - ${c.descricao}`)}</option>`).join("");
    const extra = a.caracteristica_id && !listas.caracGrade.some((c) => Number(c.codigo) === Number(a.caracteristica_id)) ? `<option value="${a.caracteristica_id}" selected>${a.caracteristica_id}</option>` : "";
    return `<tr>
        <td><select class="form-control form-control-sm a-carac" aria-label="Característica da grade"><option value="">Escolha</option>${extra}${caracs}</select></td>
        <td><input type="text" class="form-control form-control-sm a-codigo" maxlength="60" value="${escapar(a.atributo || "")}" placeholder="size" aria-label="Código do atributo na loja"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-atributo-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaAtributoVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum: as características são procuradas na loja pelo nome.</td></tr>';

// ------------------------------------------------------------------------------------------------ fila

const dataBr = (v) => (v ? dataHoraBr(new Date(String(v).replace(" ", "T"))) : "");
const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", catalogo: "badge-secondary" }; // catalogo = serviço padronizado, ainda pelo desktop

function marcadosFila() {
    return $(".m2-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    $("#btn_fila_reenviar").prop("disabled", !n).html(`<i class="fas fa-redo mr-1"></i> Reenviar${n ? ` (${n})` : ""}`);
    $("#btn_fila_excluir").prop("disabled", !n).html(`<i class="fas fa-trash mr-1"></i> Excluir${n ? ` (${n})` : ""}`);
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#m2_fila").empty(); $("#m2_fila_todos").prop("checked", false); }
    const situacao = $("#m2_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/magento2/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#m2_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro
    // dela, para a grid caber na tela sem rolagem lateral.
    const selo = (l, quebra = "") => `<span class="badge ${quebra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataBr(l.data_integracao)}` : ""}`;
    $("#m2_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="m2-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#m2_fila tr").length) $("#m2_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#m2_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.catalogo ? ` · ${c.catalogo} de serviço padronizado (pelo desktop)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/magento2/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, titulo);
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/magento2/empresa/${empresa}`);
    if (!c.ok) {
        $("#m2_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const metodos = metodosDaTela();
    const semTipo = metodos.filter((m) => !m.tipo_recebimento_id || !m.metodo);
    if (semTipo.length) return Swal.fire({ icon: "warning", title: "Revise os métodos de pagamento", text: "Informe o método da loja e o tipo de recebimento em todas as linhas (ou remova a linha)." });
    const vendedores = vendedoresDaTela();
    if (!vendedores) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja e envia a ela o catálogo, as fotos, o estoque, o preço e a situação dos pedidos (só o serviço padronizado continua pelo SAX desktop). <b>Desligue a importação de pedidos do Magento 2 desta empresa no SAX desktop</b>, para o mesmo pedido não entrar duas vezes.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_m2_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/magento2/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (metodosAlterados) {
        const p = await api_requisicao("PUT", `/integracao/magento2/empresa/${empresa}/pagamentos`, { metodos });
        if (!p.ok) { $b.prop("disabled", false); return avisarErroApi(p, "A conexão foi salva, mas os métodos de pagamento não"); }
        metodosAlterados = false;
    }
    if (vendedoresAlterados()) {
        const v = await salvarVendedores(vendedores);
        if (!v.ok) { alterado = false; $b.prop("disabled", false); return avisarErroApi(v, "A integração foi salva, mas o vendedor de cada loja não"); }
    }
    $b.prop("disabled", false);
    toastr.success("Integração Magento 2 salva.");
    await carregar();
    carregarMetodos();
    carregarVendedores();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (alterado || metodosAlterados || vendedoresAlterados()) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/magento2/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/magento2/pedidos`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#m2_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/magento2/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#m2_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#m2_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#m2_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(new Date(String(l.data).replace(" ", "T")))}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#m2_log tr").length) $("#m2_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#m2_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_magento2").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#m2_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com o Magento 2 ativado. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "magento2");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("O Magento 2 não está ativado", "Nenhuma empresa liberada para você tem o Magento 2 ativado. Ative-o na Loja de integrações para configurá-lo aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("O Magento 2 não está ativado para esta empresa", `A empresa ${pedida} não tem o Magento 2 ativado ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#m2_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/magento2/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/magento2/pedidos?empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/magento2/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_magento2").removeClass("d-none");

    $("#form_magento2").on("input change", ".campo-m2", () => { alterado = true; });
    $("#m2_autenticacao").on("change", function () {
        const oauth = $(this).val() === "OAUTH";
        $("#m2_bloco_oauth").toggleClass("d-none", !oauth);
        $("#m2_bloco_bearer").toggleClass("d-none", oauth);
    });
    $("input[name=m2_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#m2_vendedor").val(c.codigo); $("#m2_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#m2_vendedor, #m2_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#m2_vendedor").val(),
    }));
    $("#btn_transportadora").on("click", () => buscarFornecedor({
        titulo: "Transportadora padrão",
        aoSelecionar: (f) => { $("#m2_transportadora").val(f.codigo); $("#m2_transportadora_texto").val(textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { $("#m2_transportadora, #m2_transportadora_texto").val(""); alterado = true; }, temValor: () => !!$("#m2_transportadora").val(),
    }));
    $("#btn_m2_testar").on("click", testar);
    $("#btn_m2_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", () => { if (!bloqueado("#btn_sincronizar")) sincronizar(); });
    $("#btn_metodo_novo").on("click", () => { if (!bloqueado("#btn_metodo_novo")) adicionarMetodo(); });
    $("#m2_metodos").on("click", ".btn-metodo-remover", function () { $(this).closest("tr").remove(); metodosAlterados = true; });
    $("#m2_metodos").on("input change", "input, select", () => { metodosAlterados = true; });
    $("#m2_sem_depara").on("click", ".m-adicionar", function (e) { e.preventDefault(); adicionarMetodo($(this).data("metodo")); });
    const avisoMsiReal = () => $("#m2_aviso_msi_real").toggleClass("d-none", !($("#m2_calculo_estoque").val() === "ESTOQUE_REAL" && $("#m2_modo_estoque").val() === "MSI"));
    $("#m2_calculo_estoque").on("change", function () { $("#m2_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); avisoMsiReal(); });
    $("#m2_modo_estoque").on("change", avisoMsiReal);
    $("#m2_setores_estoque").on("change", ".m2-setor", () => { alterado = true; });
    $("#btn_grupo_novo").on("click", () => { if (bloqueado("#btn_grupo_novo")) return; $("#m2_grupos tr.vazio").remove(); $("#m2_grupos").append(linhaGrupo()); $("#m2_grupos tr:last .g-tabela").trigger("focus"); alterado = true; });
    $("#btn_atributo_novo").on("click", function () {
        if (bloqueado(this)) return;
        $("#m2_atributos_grade tr.vazio").remove();
        $("#m2_atributos_grade").append(linhaAtributo());
        alterado = true;
    });
    $("#m2_atributos_grade").on("click", ".btn-atributo-remover", function () { $(this).closest("tr").remove(); if (!$("#m2_atributos_grade tr").length) $("#m2_atributos_grade").html(linhaAtributoVazia()); alterado = true; })
        .on("change input", "select, input", () => { alterado = true; });
    $("#m2_grupos").on("click", ".btn-grupo-remover", function () { $(this).closest("tr").remove(); if (!$("#m2_grupos tr").length) $("#m2_grupos").html(linhaGrupoVazia()); alterado = true; });
    $("#m2_grupos").on("input change", "input, select", () => { alterado = true; });
    $("#m2_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#m2_fila").on("change", ".m2-fila-item", atualizarBotoesFila);
    $("#m2_fila_todos").on("change", function () { $(".m2-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_conferir").on("click", async () => {
        if (bloqueado("#btn_fila_conferir")) return;
        const c = await Swal.fire({ icon: "question", title: "Enviar estoque e preço de todos?", text: "Todos os produtos ligados à loja entram na fila; a loja recebe nos próximos minutos.", showCancelButton: true, confirmButtonText: "Sim, enviar", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_conferir", "POST", "/conferir", {}, "Não foi possível pôr o estoque e o preço na fila");
    });
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à loja. Nota, rastreio e cancelamento excluídos não voltam para a fila.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#m2_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || metodosAlterados || vendedoresAlterados()) { e.preventDefault(); e.returnValue = ""; } });

    iniciarLojas(empresa);
    await carregarListas();
    await carregar();
    carregarMetodos();
    carregarVendedores();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_magento2", registroId: empresa });
}

$(iniciar);
