import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > SIS eCommerce — página única no padrão de formulário (molde: Loja Integrada).
 * Empresas: as liberadas ao usuário com a SIS eCommerce ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/sisecommerce/empresa/:id (inclui cupons × vendedores e setores do estoque, que trocam a lista
 * inteira), o de-para das formas de pagamento em PUT .../pagamentos e os canais de venda e formas de envio (valem para
 * todas as empresas) em PUT /integracao/sisecommerce/canais; "Testar conexão" (POST /integracao/sisecommerce/testar)
 * lê a 1ª página dos pedidos e sugere as formas de pagamento e os canais vistos; "Sincronizar pedidos" (POST
 * .../sincronizar, 433.72); log em GET .../log. Fila de envio à loja (estoque e preço) em GET .../fila: reenviar, "Enviar
 * agora" e "Enviar estoque e preço de todos" com 433.71, excluir com 433.73 (DELETE .../fila).
 * O token nunca volta da API: em branco, mantém o atual.
 */

let empresa = null;
let atual = null;
let alterado = false;
let formasAlteradas = false;
let canaisAlterados = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], formasLoja: [], canaisLoja: [], empresas: [], centros: [] };
const SWITCHES = ["separar_produtos", "calcular_ipi", "estoque_ao_importar", "integrar_estoque", "integrar_preco", "conferencia_noturna"];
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
    $("#sis_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=sis_processado]:checked").val() === "WEB";
    $("#sis_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja (a cada 5 minutos e pelo botão "Sincronizar pedidos") e envia o estoque e o preço. Ao salvar, a integração automática do SAX desktop desta empresa é desligada, para o mesmo pedido não entrar duas vezes.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela o estoque e o preço. O Maestria ERP não lê pedidos desta empresa.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, empresas, centros] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/empresa/"), pegar("/centro_custo/", { ativo: "S" }),
    ]);
    listas.empresas = empresas.filter((e) => e.ativo !== "N");
    listas.centros = centros.filter((c) => c.ativo !== "N").sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    $("#sis_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input sis-setor" id="sis_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="sis_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#sis_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#sis_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#sis_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#sis_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#sis_ativo").prop("checked", c.ativo === "S");
    $(`input[name=sis_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#sis_url").val(c.url || "");
    $("#sis_apelido_loja").val(c.apelido_loja || "");
    $("#sis_token").val("").attr("placeholder", c.possui_token ? (c.token_do_desktop ? "•••••• o do SAX desktop" : "•••••• configurado") : "Não configurado");
    $("#sis_status_pedido").val(c.status_pedido_id || "");
    $("#sis_status_orcamento").val(c.status_orcamento_id || "");
    for (const k of SWITCHES) $(`#sis_${k}`).prop("checked", c[k] === "S");
    $("#sis_vendedor").val(c.vendedor_padrao_id || "");
    $("#sis_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#sis_transportadora").val(c.transportadora_padrao_id || "");
    $("#sis_transportadora_texto").val(c.transportadora_padrao_id ? `${c.transportadora_padrao_id} - ${c.transportadora_padrao_nome || ""}` : "");
    valorSelect("#sis_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#sis_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#sis_tipo_padrao", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#sis_forma_padrao", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    $("#sis_frete").val(c.frete_pedido || "C");
    $("#sis_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $("#sis_formula_estoque").val(c.formula_estoque || "");
    $(".sis-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#sis_setor_${s.setor}`).length) $("#sis_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input sis-setor" id="sis_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="sis_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#sis_setor_${s.setor}`).prop("checked", true);
    });
    $("#sis_cupons").html((c.vendedores_cupom || []).map(linhaCupom).join("") || linhaCupomVazia());
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à SIS eCommerce estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o token não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#sis_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#sis_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#sis_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=sis_processado]:checked").val() || "DESKTOP",
        url: $("#sis_url").val().trim(), apelido_loja: $("#sis_apelido_loja").val().trim(),
        status_pedido_id: $("#sis_status_pedido").val().trim(), status_orcamento_id: $("#sis_status_orcamento").val().trim(),
        vendedor_padrao_id: n("#sis_vendedor"), transportadora_padrao_id: n("#sis_transportadora"), setor_pedido_id: n("#sis_setor"),
        frete_pedido: $("#sis_frete").val(),
        tipo_recebimento_padrao_id: n("#sis_tipo_padrao"), forma_pagamento_padrao_id: n("#sis_forma_padrao"),
        calculo_estoque: $("#sis_calculo_estoque").val(), formula_estoque: $("#sis_formula_estoque").val().trim(),
        tabela_preco_produto_id: n("#sis_tabela_produto"),
        setores_estoque: $(".sis-setor:checked").map(function () { return Number($(this).val()); }).get(),
        vendedores_cupom: $("#sis_cupons tr").not(".vazio").map(function () {
            return { cupom: $(this).find(".c-cupom").val().trim(), vendedor: Number($(this).find(".c-vendedor").val()) || null };
        }).get(),
    };
    for (const k of SWITCHES) d[k] = $(`#sis_${k}`).is(":checked") ? "S" : "N";
    const token = $("#sis_token").val().trim();
    if (token) d.token = token;
    return d;
}

function validar(d, formas, canais) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["sis_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["sis_url", "Para ligar, informe o endereço da API"]);
        if (!d.apelido_loja) pendencias.push(["sis_apelido_loja", "Para ligar, informe o apelido da loja"]);
        if (!d.token && !(atual && atual.possui_token)) pendencias.push(["sis_token", "Para ligar, informe o token"]);
    }
    for (const [campo, id, rotulo] of [["status_pedido_id", "sis_status_pedido", "Status dos pedidos"], ["status_orcamento_id", "sis_status_orcamento", "Status dos orçamentos"]]) {
        if (d[campo] && !/^\d{1,9}$/.test(d[campo])) pendencias.push([id, `${rotulo}: use o código numérico do status na loja`]);
    }
    if (d.status_pedido_id && d.status_pedido_id === d.status_orcamento_id) pendencias.push(["sis_status_orcamento", "Os status dos pedidos e dos orçamentos devem ser diferentes"]);
    if (d.integrar_preco === "S" && d.ativo === "S" && d.processado_por === "WEB" && !d.tabela_preco_produto_id) pendencias.push(["sis_tabela_produto", "Para enviar os preços, escolha a tabela de preços"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !/fun[A-Za-z]+/.test(d.formula_estoque)) pendencias.push(["sis_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque (ex.: funEstoqueAtual - funProdVenda)"]);
    if (d.integrar_estoque === "S" && d.processado_por === "WEB" && !d.setores_estoque.length) pendencias.push(["sis_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    const vistos = new Set();
    d.vendedores_cupom.forEach((c, i) => {
        if (!c.cupom) pendencias.push(["sis_cupons", `Cupom da linha ${i + 1}: informe o código do cupom ou do canal`]);
        else if (c.cupom.length > 20) pendencias.push(["sis_cupons", `Cupom ${c.cupom}: use até 20 caracteres`]);
        if (!c.vendedor) pendencias.push(["sis_cupons", `Cupom ${c.cupom || `da linha ${i + 1}`}: escolha o vendedor`]);
        if (c.cupom && vistos.has(c.cupom.toLowerCase())) pendencias.push(["sis_cupons", `Cupom "${c.cupom}" repetido`]);
        vistos.add(c.cupom.toLowerCase());
    });
    const formasVistas = new Set();
    formas.forEach((f, i) => {
        const nome = f.forma || `linha ${i + 1}`;
        if (!f.forma) pendencias.push(["sis_formas", `Forma de pagamento da linha ${i + 1}: informe o código da forma na loja`]);
        else if (!/^[A-Za-z0-9_.:-]{1,100}$/.test(f.forma)) pendencias.push(["sis_formas", `Forma ${nome}: use o código da forma de pagamento na loja (número)`]);
        if (!f.tipo_recebimento_id) pendencias.push(["sis_formas", `Forma ${nome}: escolha o tipo de recebimento`]);
        if (f.forma && formasVistas.has(f.forma.toLowerCase())) pendencias.push(["sis_formas", `Forma ${nome} repetida`]);
        formasVistas.add(f.forma.toLowerCase());
    });
    const canaisVistos = new Set();
    canais.canais.forEach((c, i) => {
        const nome = c.canal || `da linha ${i + 1}`;
        if (!c.canal) pendencias.push(["sis_canais", `Canal da linha ${i + 1}: informe o nome ou o código do canal de venda`]);
        if (!c.fornecedor) pendencias.push(["sis_canais", `Canal ${nome}: escolha o fornecedor intermediador`]);
        if (c.canal && canaisVistos.has(c.canal.toLowerCase())) pendencias.push(["sis_canais", `Canal "${c.canal}" repetido`]);
        canaisVistos.add(c.canal.toLowerCase());
    });
    const enviosVistos = new Set();
    const transportadoras = new Set();
    canais.envios.forEach((e, i) => {
        const nome = e.forma_envio || `da linha ${i + 1}`;
        if (!e.forma_envio) pendencias.push(["sis_envios", `Forma de envio da linha ${i + 1}: informe o código da forma de envio na loja`]);
        if (!e.fornecedor) pendencias.push(["sis_envios", `Forma de envio ${nome}: escolha a transportadora`]);
        if (e.forma_envio && enviosVistos.has(e.forma_envio.toLowerCase())) pendencias.push(["sis_envios", `Forma de envio "${e.forma_envio}" repetida`]);
        if (e.fornecedor && transportadoras.has(e.fornecedor)) pendencias.push(["sis_envios", `A transportadora ${e.fornecedor} está em duas formas de envio: cada transportadora guarda um código só`]);
        enviosVistos.add(e.forma_envio.toLowerCase());
        transportadoras.add(e.fornecedor);
    });
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if (!d.status_pedido_id && !d.status_orcamento_id) pendencias.push(["sis_status_pedido", "Para importar pelo Maestria ERP, informe o status dos pedidos ou o dos orçamentos"]);
        if (!d.vendedor_padrao_id) pendencias.push(["sis_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (!d.tipo_recebimento_padrao_id) pendencias.push(["sis_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
    }
    $("#form_sisecommerce .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#sis_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_li_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_li_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const corpo = { empresa_id: empresa, url: d.url, apelido_loja: d.apelido_loja, status_pedido_id: d.status_pedido_id, status_orcamento_id: d.status_orcamento_id };
    if (d.token) corpo.token = d.token;
    const r = await api_requisicao("POST", "/integracao/sisecommerce/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#sis_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    listas.formasLoja = t.formas_pagamento || [];
    listas.canaisLoja = t.canais || [];
    sugerirFormas();
    sugerirCanais();
    const contagem = (v, nome) => (v === null || v === undefined ? "" : ` ${Number(v).toLocaleString("pt-BR")} ${nome} na 1ª página;`);
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b>${contagem(t.pedidos, "pedido(s)")}${contagem(t.orcamentos, "orçamento(s)")} ${listas.formasLoja.length} forma(s) de pagamento e ${listas.canaisLoja.length} canal(is) de venda vistos.`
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
        <td><input type="text" class="form-control form-control-sm f-forma" maxlength="100" list="sis_formas_sugestoes" value="${escapar(m.forma || "")}" placeholder="11" aria-label="Forma da loja"></td>
        <td><input type="text" class="form-control form-control-sm f-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm f-tipo" aria-label="Tipo de recebimento"><option value="">Escolha</option>${tipoExtra}${tipo}</select></td>
        <td><select class="form-control form-control-sm f-forma-sax" aria-label="Forma de pagamento"><option value="">Pelo tipo de recebimento</option>${forma}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-forma-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFormaVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhuma forma: todos os pedidos usam o tipo de recebimento padrão.</td></tr>';

async function carregarFormas() {
    const r = await api_requisicao("GET", `/integracao/sisecommerce/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#sis_formas").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar as formas de pagamento.</td></tr>');
    const lista = r.dados.data || [];
    $("#sis_formas").html(lista.length ? lista.map(linhaForma).join("") : linhaFormaVazia());
    const sem = r.dados.formas_sem_depara || [];
    $("#sis_sem_depara").toggleClass("d-none", !sem.length).html(sem.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Formas sem de-para</b> nos pedidos lidos (entraram com o tipo padrão): ${sem.map((s) => `<a href="#" class="f-adicionar" data-forma="${escapar(s.forma)}">${escapar(s.forma)}</a> (${s.pedidos})`).join(", ")}. Clique para adicionar.`
        : "");
    formasAlteradas = false;
    sugerirFormas();
}

/** Formas da loja (do "Testar conexão") que ainda não estão no de-para: sugestões para adicionar. */
function sugerirFormas() {
    const usadas = new Set(formasDaTela().map((f) => f.forma.toLowerCase()));
    const ativas = listas.formasLoja.filter((f) => f.ativo !== false);
    $("#sis_formas_sugestoes").html(ativas.map((f) => `<option value="${escapar(f.codigo)}">${escapar(f.nome)}</option>`).join(""));
    const faltam = ativas.filter((f) => !usadas.has(String(f.codigo).toLowerCase()));
    $("#sis_formas_loja").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Formas ativas na loja sem de-para</b>: ${faltam.map((f) => `<a href="#" class="f-adicionar" data-forma="${escapar(f.codigo)}" data-descricao="${escapar(f.nome)}">${escapar(f.nome && f.nome !== f.codigo ? `${f.nome} (${f.codigo})` : f.codigo)}</a>`).join(", ")}. Clique para adicionar.`
        : "");
}

function formasDaTela() {
    return $("#sis_formas tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma: $l.find(".f-forma").val().trim(), descricao: $l.find(".f-descricao").val().trim(), tipo_recebimento_id: Number($l.find(".f-tipo").val()) || null, forma_pagamento_id: Number($l.find(".f-forma-sax").val()) || null };
    }).get().filter((m) => m.forma || m.tipo_recebimento_id);
}

function adicionarForma(forma = "", descricao = "") {
    $("#sis_formas tr.vazio").remove();
    $("#sis_formas").append(linhaForma({ forma, descricao }));
    $("#sis_formas tr:last").find(forma ? ".f-tipo" : ".f-forma").trigger("focus");
    formasAlteradas = true;
    sugerirFormas();
}

// ------------------------------------------------------------------------------- canais de venda e envios

function opcoesDe(lista, valor, texto, vazio) {
    const extra = valor && !lista.some((x) => Number(x.codigo) === Number(valor)) ? `<option value="${valor}" selected>${valor}</option>` : "";
    return `<option value="">${escapar(vazio)}</option>${extra}${lista.map((x) => `<option value="${x.codigo}" ${Number(valor) === Number(x.codigo) ? "selected" : ""}>${escapar(texto(x))}</option>`).join("")}`;
}

function campoFornecedor(classe, f, placeholder, rotulo) {
    return `<div class="input-group input-group-sm">
        <input type="text" class="form-control ${classe}-texto" readonly value="${f.fornecedor ? escapar(`${f.fornecedor} - ${f.fornecedor_nome || ""}`) : ""}" placeholder="${placeholder}" aria-label="${rotulo}">
        <input type="hidden" class="${classe}" value="${f.fornecedor || ""}">
        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-${classe}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
    </div>`;
}

function linhaCanal(c = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm k-canal" maxlength="100" list="sis_canais_sugestoes" value="${escapar(c.canal || "")}" placeholder="Loja virtual" aria-label="Canal na loja"></td>
        <td>${campoFornecedor("k-fornecedor", c, "Escolha o intermediador", "Intermediador")}</td>
        <td><select class="form-control form-control-sm k-filial" aria-label="Empresa">${opcoesDe(listas.empresas, c.filial, (e) => `${e.codigo} - ${e.nome_fantasia || e.razao_social || ""}`, "Da integração")}</select></td>
        <td><select class="form-control form-control-sm k-centro" aria-label="Centro de custo">${opcoesDe(listas.centros, c.centro_custo, (x) => `${x.codigo} - ${x.nome}`, "Nenhum")}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaCanalVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhum canal: os pedidos ficam com erro até o canal ser cadastrado aqui.</td></tr>';

function linhaEnvio(e = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm e-forma" maxlength="50" value="${escapar(e.forma_envio || "")}" placeholder="21" aria-label="Forma de envio na loja"></td>
        <td>${campoFornecedor("e-fornecedor", e, "Escolha a transportadora", "Transportadora")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaEnvioVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhuma forma de envio: os pedidos entram com a transportadora padrão.</td></tr>';

async function carregarCanais() {
    const r = await api_requisicao("GET", "/integracao/sisecommerce/canais");
    if (!r.ok) {
        $("#sis_canais").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar os canais de venda.</td></tr>');
        return $("#sis_envios").html('<tr><td colspan="3" class="text-danger">Não foi possível carregar as formas de envio.</td></tr>');
    }
    const canais = r.dados.canais || [];
    const envios = r.dados.envios || [];
    $("#sis_canais").html(canais.length ? canais.map(linhaCanal).join("") : linhaCanalVazia());
    $("#sis_envios").html(envios.length ? envios.map(linhaEnvio).join("") : linhaEnvioVazia());
    canaisAlterados = false;
    sugerirCanais();
}

function canaisDaTela() {
    const canais = $("#sis_canais tr").not(".vazio").map(function () {
        const $l = $(this);
        return { canal: $l.find(".k-canal").val().trim(), fornecedor: Number($l.find(".k-fornecedor").val()) || null, filial: Number($l.find(".k-filial").val()) || null, centro_custo: Number($l.find(".k-centro").val()) || null };
    }).get().filter((c) => c.canal || c.fornecedor);
    const envios = $("#sis_envios tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma_envio: $l.find(".e-forma").val().trim(), fornecedor: Number($l.find(".e-fornecedor").val()) || null };
    }).get().filter((e) => e.forma_envio || e.fornecedor);
    return { canais, envios };
}

/** Canais vistos no "Testar conexão" que ainda não têm linha: sugestões para adicionar. */
function sugerirCanais() {
    const usados = new Set(canaisDaTela().canais.map((c) => c.canal.toLowerCase()));
    if (!$("#sis_canais_sugestoes").length) $("body").append('<datalist id="sis_canais_sugestoes"></datalist>');
    $("#sis_canais_sugestoes").html(listas.canaisLoja.map((c) => `<option value="${escapar(c.nome || c.codigo)}">${escapar(c.codigo)}</option>`).join(""));
    const faltam = listas.canaisLoja.filter((c) => !usados.has(String(c.nome || "").toLowerCase()) && !usados.has(String(c.codigo).toLowerCase()));
    $("#sis_canais_loja").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Canais vistos nos pedidos sem intermediador</b>: ${faltam.map((c) => `<a href="#" class="k-adicionar" data-canal="${escapar(c.nome || c.codigo)}">${escapar(c.nome ? `${c.nome} (${c.codigo})` : c.codigo)}</a>`).join(", ")}. Clique para adicionar.`
        : "");
}

function adicionarLinha(corpo, linha, foco) {
    $(`${corpo} tr.vazio`).remove();
    $(corpo).append(linha);
    $(`${corpo} tr:last`).find(foco).trigger("focus");
    canaisAlterados = true;
}

// ------------------------------------------------------------------------------------------------ fila

const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", nao_enviado: "badge-secondary" };

function marcadosFila() {
    return $(".sis-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#sis_fila").empty(); $("#sis_fila_todos").prop("checked", false); }
    const situacao = $("#sis_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/sisecommerce/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#sis_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#sis_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="sis-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#sis_fila tr").length) $("#sis_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#sis_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/sisecommerce/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/sisecommerce/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#sis_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/sisecommerce/empresa/${empresa}`);
    if (!c.ok) {
        $("#sis_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_li_salvar")) return;
    const d = dadosTela();
    const formas = formasDaTela();
    const canais = canaisDaTela();
    if (!validar(d, formas, canais)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja. <b>A integração automática do SAX desktop desta empresa será desligada</b>, para o mesmo pedido não entrar duas vezes.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_li_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/sisecommerce/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (formasAlteradas) {
        const p = await api_requisicao("PUT", `/integracao/sisecommerce/empresa/${empresa}/pagamentos`, { formas });
        if (!p.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(p, "A configuração foi salva, mas as formas de pagamento não"); }
        formasAlteradas = false;
    }
    if (canaisAlterados) {
        const k = await api_requisicao("PUT", "/integracao/sisecommerce/canais", canais);
        if (!k.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(k, "A configuração foi salva, mas os canais de venda e as formas de envio não"); }
    }
    $b.prop("disabled", false);
    toastr.success("Integração SIS eCommerce salva.");
    await carregar();
    carregarFormas();
    carregarCanais();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || formasAlteradas || canaisAlterados) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/sisecommerce/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/sisecommerce/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#sis_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/sisecommerce/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#sis_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#sis_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#sis_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#sis_log tr").length) $("#sis_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#sis_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_sisecommerce").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#sis_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a SIS eCommerce ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "sisecommerce");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A SIS eCommerce não está ativada", "Nenhuma empresa liberada para você tem a SIS eCommerce ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A SIS eCommerce não está ativada para esta empresa", `A empresa ${pedida} não tem a SIS eCommerce ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#sis_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/sisecommerce/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/sisecommerce/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#sis_link_erros").attr("href", `${base()}/param/integracoes/sisecommerce/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#sis_link_pendencia").attr("href", `${base()}/param/integracoes/sisecommerce/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/sisecommerce/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_sisecommerce").removeClass("d-none");

    $("#form_sisecommerce").on("input change", ".campo-sis", () => { alterado = true; });
    $("input[name=sis_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#sis_vendedor").val(c.codigo); $("#sis_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#sis_vendedor, #sis_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#sis_vendedor").val(),
    }));
    $("#btn_transportadora").on("click", () => buscarFornecedor({
        titulo: "Transportadora padrão",
        aoSelecionar: (f) => { $("#sis_transportadora").val(f.codigo); $("#sis_transportadora_texto").val(textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { $("#sis_transportadora, #sis_transportadora_texto").val(""); alterado = true; }, temValor: () => !!$("#sis_transportadora").val(),
    }));
    // Cupons × vendedores
    $("#btn_cupom_novo").on("click", () => {
        if (bloqueado("#btn_cupom_novo")) return;
        $("#sis_cupons tr.vazio").remove();
        $("#sis_cupons").append(linhaCupom());
        $("#sis_cupons tr:last .c-cupom").trigger("focus");
        alterado = true;
    });
    $("#sis_cupons").on("click", ".btn-cupom-remover", function () { $(this).closest("tr").remove(); if (!$("#sis_cupons tr").length) $("#sis_cupons").html(linhaCupomVazia()); alterado = true; })
        .on("input", ".c-cupom", () => { alterado = true; })
        .on("click", ".btn-cupom-vendedor", function () {
            const $l = $(this).closest("tr");
            buscarColaborador({
                titulo: `Vendedor do cupom ${$l.find(".c-cupom").val().trim()}`.trim(),
                aoSelecionar: (c) => { $l.find(".c-vendedor").val(c.codigo); $l.find(".c-vendedor-texto").val(textoColaborador(c)); alterado = true; },
                aoLimpar: () => { $l.find(".c-vendedor, .c-vendedor-texto").val(""); alterado = true; }, temValor: () => !!$l.find(".c-vendedor").val(),
            });
        });
    // Canais de venda e formas de envio (valem para todas as empresas)
    $("#btn_canal_novo").on("click", () => { if (!bloqueado("#btn_canal_novo")) adicionarLinha("#sis_canais", linhaCanal(), ".k-canal"); });
    $("#btn_envio_novo").on("click", () => { if (!bloqueado("#btn_envio_novo")) adicionarLinha("#sis_envios", linhaEnvio(), ".e-forma"); });
    $("#sis_canais, #sis_envios").on("click", ".btn-linha-remover", function () {
        const $corpo = $(this).closest("tbody");
        $(this).closest("tr").remove();
        if (!$corpo.find("tr").length) $corpo.html($corpo.is("#sis_canais") ? linhaCanalVazia() : linhaEnvioVazia());
        canaisAlterados = true;
        sugerirCanais();
    }).on("input change", "input, select", () => { canaisAlterados = true; })
        .on("click", ".btn-k-fornecedor, .btn-e-fornecedor", function () {
            const $l = $(this).closest("tr");
            const canal = $(this).hasClass("btn-k-fornecedor");
            const cls = canal ? "k-fornecedor" : "e-fornecedor";
            buscarFornecedor({
                titulo: canal ? `Intermediador do canal ${$l.find(".k-canal").val().trim()}`.trim() : `Transportadora da forma de envio ${$l.find(".e-forma").val().trim()}`.trim(),
                aoSelecionar: (f) => { $l.find(`.${cls}`).val(f.codigo); $l.find(`.${cls}-texto`).val(textoFornecedor(f)); canaisAlterados = true; },
                aoLimpar: () => { $l.find(`.${cls}, .${cls}-texto`).val(""); canaisAlterados = true; }, temValor: () => !!$l.find(`.${cls}`).val(),
            });
        });
    $("#sis_canais_loja").on("click", ".k-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_canal_novo")) return;
        adicionarLinha("#sis_canais", linhaCanal({ canal: String($(this).data("canal")) }), ".btn-k-fornecedor");
        sugerirCanais();
    });
    // De-para das formas de pagamento
    $("#btn_forma_nova").on("click", () => { if (!bloqueado("#btn_forma_nova")) adicionarForma(); });
    $("#sis_formas").on("click", ".btn-forma-remover", function () { $(this).closest("tr").remove(); if (!$("#sis_formas tr").length) $("#sis_formas").html(linhaFormaVazia()); formasAlteradas = true; sugerirFormas(); })
        .on("input change", "input, select", () => { formasAlteradas = true; })
        .on("change", ".f-forma", function () {
            const $l = $(this).closest("tr");
            const f = listas.formasLoja.find((x) => String(x.codigo) === $(this).val().trim());
            if (f && !$l.find(".f-descricao").val().trim()) $l.find(".f-descricao").val(f.nome);
            sugerirFormas();
        });
    $("#sis_sem_depara, #sis_formas_loja").on("click", ".f-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_forma_nova")) return;
        adicionarForma(String($(this).data("forma")), String($(this).data("descricao") || ""));
    });
    $("#sis_calculo_estoque").on("change", function () { $("#sis_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#sis_setores_estoque").on("change", ".sis-setor", () => { alterado = true; });
    $("#btn_li_testar").on("click", testar);
    $("#btn_li_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#sis_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#sis_fila").on("change", ".sis-fila-item", atualizarBotoesFila);
    $("#sis_fila_todos").on("change", function () { $(".sis-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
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
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado à loja. Para enviar de novo, use \"Enviar estoque e preço de todos\" ou o \"Enviar agora\" do produto.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "", { ids }, "Não foi possível excluir");
    });
    $("#sis_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || formasAlteradas || canaisAlterados) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarFormas();
    carregarCanais();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_sisecommerce", registroId: empresa });
}

$(iniciar);
