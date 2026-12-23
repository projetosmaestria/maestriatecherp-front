import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > Commerceplus — página única no padrão de formulário (molde: SIS eCommerce).
 * Empresas: as liberadas ao usuário com a Commerceplus ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/commerceplus/empresa/:id (os setores do estoque trocam a lista inteira), o tipo de recebimento de
 * cada instituição de pagamento em PUT .../pagamentos e os canais de venda e tipos de frete (valem para todas as empresas)
 * em PUT /integracao/commerceplus/canais; "Testar conexão" (POST /integracao/commerceplus/testar) lê a 1ª página dos pedidos,
 * entra no FTP e sugere as instituições, os canais e os tipos de frete vistos; "Sincronizar pedidos" (POST .../sincronizar,
 * 433.54); log em GET .../log. Fila de envio à loja em GET .../fila: reenviar, "Enviar agora" e "Enviar estoque e preço de
 * todos" com 433.53, excluir com 433.55 (DELETE .../fila).
 * As senhas (loja e FTP) nunca voltam da API: em branco, mantêm a atual.
 */

let empresa = null;
let atual = null;
let alterado = false;
let formasAlteradas = false;
let canaisAlterados = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], caracteristicas: [], formasLoja: [], canaisLoja: [], enviosLoja: [] };
const SWITCHES = ["sincronizar_pedidos", "sincronizar_orcamentos", "separar_produtos", "estoque_ao_importar", "integrar_produto", "integrar_estoque", "integrar_preco", "conferencia_noturna", "enviar_xml", "ftp_seguro"];
const MEDIDAS = ["largura", "altura", "comprimento"];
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
    $("#cp_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=cp_processado]:checked").val() === "WEB";
    $("#cp_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja (a cada 5 minutos e pelo botão "Sincronizar pedidos") e envia os produtos, o estoque, o preço, a nota e o rastreio. Ao salvar, a integração automática do SAX desktop desta empresa é desligada. <b>Não use mais o botão "Sincronizar pedidos" do SAX desktop nesta empresa</b>: ele continua lá e importaria os mesmos pedidos de novo.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio. O Maestria ERP não lê pedidos desta empresa.');
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, caracteristicas] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/caracteristica/"),
    ]);
    listas.caracteristicas = caracteristicas;
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    $("#cp_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input cp-setor" id="cp_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="cp_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#cp_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#cp_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#cp_tabela_pedido", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "A mesma enviada à loja");
    for (const m of MEDIDAS) opcoes(`#cp_caracteristica_${m}`, listas.caracteristicas, (c) => `${c.codigo} - ${c.descricao}`, "Não envia");
    opcoes("#cp_tipo_cartao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "O padrão");
    opcoes("#cp_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#cp_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#cp_ativo").prop("checked", c.ativo === "S");
    $(`input[name=cp_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#cp_url").val(c.url || "");
    $("#cp_usuario").val(c.usuario || "");
    $("#cp_senha").val("").attr("placeholder", c.possui_senha ? (c.acesso_do_desktop ? "•••••• a do SAX desktop" : "•••••• configurada") : "Não configurada");
    $("#cp_ftp_servidor").val(c.ftp_servidor || "");
    $("#cp_ftp_usuario").val(c.ftp_usuario || "");
    $("#cp_ftp_senha").val("").attr("placeholder", c.possui_ftp_senha ? "•••••• configurada" : "Não configurada");
    $("#cp_ftp_url_imagens").val(c.ftp_url_imagens || "");
    $("#cp_mpn").val(c.mpn || "IDENTIFICACAO_1");
    for (const m of MEDIDAS) valorSelect(`#cp_caracteristica_${m}`, c[`caracteristica_${m}_id`], `Característica ${c[`caracteristica_${m}_id`]}`);
    for (const k of SWITCHES) $(`#cp_${k}`).prop("checked", c[k] === "S");
    $("#cp_vendedor").val(c.vendedor_padrao_id || "");
    $("#cp_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    valorSelect("#cp_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#cp_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#cp_tabela_pedido", c.tabela_preco_pedido_id, `Tabela ${c.tabela_preco_pedido_id}`);
    valorSelect("#cp_tipo_cartao", c.tipo_recebimento_cartao_id, `Tipo ${c.tipo_recebimento_cartao_id} (inativo)`);
    valorSelect("#cp_tipo_padrao", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#cp_forma_padrao", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    $("#cp_frete").val(c.frete_pedido || "C");
    $("#cp_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $("#cp_formula_estoque").val(c.formula_estoque || "");
    $(".cp-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#cp_setor_${s.setor}`).length) $("#cp_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input cp-setor" id="cp_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="cp_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#cp_setor_${s.setor}`).prop("checked", true);
    });
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à Commerceplus estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: as senhas não podem ser gravadas. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#cp_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#cp_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#cp_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=cp_processado]:checked").val() || "DESKTOP",
        url: $("#cp_url").val().trim(), usuario: $("#cp_usuario").val().trim(),
        vendedor_padrao_id: n("#cp_vendedor"), tabela_preco_pedido_id: n("#cp_tabela_pedido"), setor_pedido_id: n("#cp_setor"),
        frete_pedido: $("#cp_frete").val(),
        tipo_recebimento_padrao_id: n("#cp_tipo_padrao"), tipo_recebimento_cartao_id: n("#cp_tipo_cartao"), forma_pagamento_padrao_id: n("#cp_forma_padrao"),
        calculo_estoque: $("#cp_calculo_estoque").val(), formula_estoque: $("#cp_formula_estoque").val().trim(),
        tabela_preco_produto_id: n("#cp_tabela_produto"),
        setores_estoque: $(".cp-setor:checked").map(function () { return Number($(this).val()); }).get(),
        mpn: $("#cp_mpn").val(), ftp_servidor: $("#cp_ftp_servidor").val().trim(), ftp_usuario: $("#cp_ftp_usuario").val().trim(),
        ftp_url_imagens: $("#cp_ftp_url_imagens").val().trim(),
    };
    for (const k of SWITCHES) d[k] = $(`#cp_${k}`).is(":checked") ? "S" : "N";
    for (const m of MEDIDAS) d[`caracteristica_${m}_id`] = n(`#cp_caracteristica_${m}`);
    for (const k of ["senha", "ftp_senha"]) { const v = $(`#cp_${k}`).val().trim(); if (v) d[k] = v; }
    return d;
}

function validar(d, formas, canais) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["cp_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["cp_url", "Para ligar, informe o endereço da API"]);
        if (!d.usuario) pendencias.push(["cp_usuario", "Para ligar, informe o usuário"]);
        if (!d.senha && !(atual && atual.possui_senha)) pendencias.push(["cp_senha", "Para ligar, informe a senha"]);
    }
    if (d.ftp_servidor) {
        if (!d.ftp_usuario) pendencias.push(["cp_ftp_usuario", "Com o servidor de FTP, informe o usuário do FTP"]);
        if (!d.ftp_senha && !(atual && atual.possui_ftp_senha)) pendencias.push(["cp_ftp_senha", "Com o servidor de FTP, informe a senha do FTP"]);
    }
    if ((d.integrar_preco === "S" || d.integrar_produto === "S") && d.ativo === "S" && d.processado_por === "WEB" && !d.tabela_preco_produto_id) pendencias.push(["cp_tabela_produto", "Para enviar os produtos e os preços, escolha a tabela de preços"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !/fun[A-Za-z]+/.test(d.formula_estoque)) pendencias.push(["cp_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque (ex.: funEstoqueAtual - funProdVenda)"]);
    if (d.integrar_estoque === "S" && d.processado_por === "WEB" && !d.setores_estoque.length) pendencias.push(["cp_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    const formasVistas = new Set();
    formas.forEach((f, i) => {
        const nome = f.forma || `linha ${i + 1}`;
        if (!f.forma) pendencias.push(["cp_formas", `Instituição da linha ${i + 1}: informe o CNPJ`]);
        else if (!/^[0-9A-Z]{14}$/.test(f.forma)) pendencias.push(["cp_formas", `Instituição ${nome}: informe o CNPJ completo (14 posições)`]);
        if (!f.tipo_recebimento_id) pendencias.push(["cp_formas", `Instituição ${nome}: escolha o tipo de recebimento`]);
        if (f.forma && formasVistas.has(f.forma.toLowerCase())) pendencias.push(["cp_formas", `Instituição ${nome} repetida`]);
        formasVistas.add(f.forma.toLowerCase());
    });
    const canaisVistos = new Set();
    canais.canais.forEach((c, i) => {
        const nome = c.canal || `da linha ${i + 1}`;
        if (!c.canal) pendencias.push(["cp_canais", `Canal da linha ${i + 1}: informe o nome do canal de venda`]);
        if (!c.fornecedor) pendencias.push(["cp_canais", `Canal ${nome}: escolha o fornecedor intermediador`]);
        if (c.canal && canaisVistos.has(c.canal.toLowerCase())) pendencias.push(["cp_canais", `Canal "${c.canal}" repetido`]);
        canaisVistos.add(c.canal.toLowerCase());
    });
    const enviosVistos = new Set();
    const transportadoras = new Set();
    canais.envios.forEach((e, i) => {
        const nome = e.forma_envio || `da linha ${i + 1}`;
        if (!e.forma_envio) pendencias.push(["cp_envios", `Tipo de frete da linha ${i + 1}: informe o tipo de frete da loja`]);
        if (!e.fornecedor) pendencias.push(["cp_envios", `Tipo de frete ${nome}: escolha a transportadora`]);
        if (e.forma_envio && enviosVistos.has(e.forma_envio.toLowerCase())) pendencias.push(["cp_envios", `Tipo de frete "${e.forma_envio}" repetido`]);
        if (e.fornecedor && transportadoras.has(e.fornecedor)) pendencias.push(["cp_envios", `A transportadora ${e.fornecedor} está em dois tipos de frete: cada transportadora guarda um só`]);
        enviosVistos.add(e.forma_envio.toLowerCase());
        transportadoras.add(e.fornecedor);
    });
    if (d.ativo === "S" && d.processado_por === "WEB") {
        const importa = d.sincronizar_pedidos === "S" || d.sincronizar_orcamentos === "S";
        if (importa && !d.vendedor_padrao_id) pendencias.push(["cp_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (importa && !d.tipo_recebimento_padrao_id) pendencias.push(["cp_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
    }
    $("#form_commerceplus .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#cp_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_cp_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_cp_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const corpo = { empresa_id: empresa, url: d.url, usuario: d.usuario, ftp_servidor: d.ftp_servidor, ftp_usuario: d.ftp_usuario, ftp_url_imagens: d.ftp_url_imagens, ftp_seguro: d.ftp_seguro };
    for (const k of ["senha", "ftp_senha"]) if (d[k]) corpo[k] = d[k];
    const r = await api_requisicao("POST", "/integracao/commerceplus/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#cp_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    listas.formasLoja = t.formas_pagamento || [];
    listas.canaisLoja = t.canais || [];
    listas.enviosLoja = t.transportadoras || [];
    sugerirFormas();
    sugerirCanais();
    const contagem = (v, nome) => (v === null || v === undefined ? "" : ` ${Number(v).toLocaleString("pt-BR")} ${nome} na 1ª página;`);
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b>${contagem(t.pedidos, "pedido(s)")}${contagem(t.orcamentos, "orçamento(s)")} ${listas.formasLoja.length} instituição(ões) de pagamento, ${listas.canaisLoja.length} canal(is) de venda e ${listas.enviosLoja.length} tipo(s) de frete vistos.${t.ftp && t.ftp.ok ? " O FTP das fotos também respondeu." : ""}`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------- instituições de pagamento

const soCodigo = (v) => String(v ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
const cnpjBr = (v) => { const c = soCodigo(v); return c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : String(v ?? ""); };

/** O intermediador do pagamento na nota é o fornecedor com o CNPJ da instituição: avisa quando ele não está cadastrado. */
function situacaoFornecedor(m) {
    if (!m.fornecedor) return '<div class="grid-subtitulo text-warning f-situacao">Sem fornecedor com este CNPJ: o pedido entra sem o intermediador do pagamento</div>';
    return `<div class="grid-subtitulo f-situacao">Fornecedor ${escapar(m.fornecedor)}</div>`;
}

function linhaForma(m = {}) {
    const tipo = listas.tipos.map((t) => `<option value="${t.codigo}" ${Number(m.tipo_recebimento_id) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join("");
    const tipoExtra = m.tipo_recebimento_id && !listas.tipos.some((t) => Number(t.codigo) === Number(m.tipo_recebimento_id)) ? `<option value="${m.tipo_recebimento_id}" selected>${m.tipo_recebimento_id}</option>` : "";
    const forma = listas.formas.map((f) => `<option value="${f.codigo}" ${Number(m.forma_pagamento_id) === Number(f.codigo) ? "selected" : ""}>${escapar(`${f.codigo} - ${f.descricao}`)}</option>`).join("");
    return `<tr>
        <td><input type="text" class="form-control form-control-sm f-forma" maxlength="18" list="cp_formas_sugestoes" value="${escapar(cnpjBr(m.forma || ""))}" placeholder="00.000.000/0000-00" aria-label="CNPJ da instituição">
            ${m.fornecedor !== undefined ? situacaoFornecedor(m) : ""}</td>
        <td><input type="text" class="form-control form-control-sm f-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm f-tipo" aria-label="Tipo de recebimento"><option value="">Escolha</option>${tipoExtra}${tipo}</select></td>
        <td><select class="form-control form-control-sm f-forma-sax" aria-label="Forma de pagamento"><option value="">Pelo tipo de recebimento</option>${forma}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-forma-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFormaVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhuma instituição: os pedidos usam o tipo de recebimento de cartão ou o padrão.</td></tr>';

async function carregarFormas() {
    const r = await api_requisicao("GET", `/integracao/commerceplus/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#cp_formas").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar as instituições de pagamento.</td></tr>');
    const lista = r.dados.data || [];
    $("#cp_formas").html(lista.length ? lista.map(linhaForma).join("") : linhaFormaVazia());
    const sem = r.dados.formas_sem_depara || [];
    $("#cp_sem_depara").toggleClass("d-none", !sem.length).html(sem.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Instituições sem tipo de recebimento</b> nos pedidos lidos (entraram com o tipo de cartão ou o padrão): ${sem.map((s) => `<a href="#" class="f-adicionar" data-forma="${escapar(s.forma)}">${escapar(cnpjBr(s.forma))}</a> (${s.pedidos})`).join(", ")}. Clique para adicionar.`
        : "");
    formasAlteradas = false;
    sugerirFormas();
}

/** Instituições vistas no "Testar conexão" que ainda não estão na lista: sugestões para adicionar. */
function sugerirFormas() {
    const usadas = new Set(formasDaTela().map((f) => f.forma));
    $("#cp_formas_sugestoes").html(listas.formasLoja.map((f) => `<option value="${escapar(cnpjBr(f.codigo))}"></option>`).join(""));
    const faltam = listas.formasLoja.filter((f) => !usadas.has(soCodigo(f.codigo)));
    $("#cp_formas_loja").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Instituições vistas nos pedidos da loja sem tipo de recebimento</b>: ${faltam.map((f) => `<a href="#" class="f-adicionar" data-forma="${escapar(f.codigo)}">${escapar(cnpjBr(f.codigo))}</a>`).join(", ")}. Clique para adicionar.`
        : "");
}

function formasDaTela() {
    return $("#cp_formas tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma: soCodigo($l.find(".f-forma").val()), descricao: $l.find(".f-descricao").val().trim(), tipo_recebimento_id: Number($l.find(".f-tipo").val()) || null, forma_pagamento_id: Number($l.find(".f-forma-sax").val()) || null };
    }).get().filter((m) => m.forma || m.tipo_recebimento_id);
}

function adicionarForma(forma = "", descricao = "") {
    $("#cp_formas tr.vazio").remove();
    $("#cp_formas").append(linhaForma({ forma, descricao }));
    $("#cp_formas tr:last").find(forma ? ".f-tipo" : ".f-forma").trigger("focus");
    formasAlteradas = true;
    sugerirFormas();
}

// ------------------------------------------------------------------------ canais de venda e tipos de frete

function campoFornecedor(classe, f, placeholder, rotulo) {
    return `<div class="input-group input-group-sm">
        <input type="text" class="form-control ${classe}-texto" readonly value="${f.fornecedor ? escapar(`${f.fornecedor} - ${f.fornecedor_nome || ""}`) : ""}" placeholder="${placeholder}" aria-label="${rotulo}">
        <input type="hidden" class="${classe}" value="${f.fornecedor || ""}">
        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-${classe}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
    </div>`;
}

function linhaCanal(c = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm k-canal" maxlength="100" list="cp_canais_sugestoes" value="${escapar(c.canal || "")}" placeholder="Loja virtual" aria-label="Canal na loja"></td>
        <td>${campoFornecedor("k-fornecedor", c, "Escolha o intermediador", "Intermediador")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaCanalVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum canal: o pedido com intermediador espera na lista de pedidos até ser ligado.</td></tr>';

function linhaEnvio(e = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm e-forma" maxlength="50" list="cp_envios_sugestoes" value="${escapar(e.forma_envio || "")}" placeholder="Entrega econômica" aria-label="Tipo de frete na loja"></td>
        <td>${campoFornecedor("e-fornecedor", e, "Escolha a transportadora", "Transportadora")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaEnvioVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum tipo de frete: o pedido com frete espera na lista de pedidos até ser ligado a uma transportadora.</td></tr>';

async function carregarCanais() {
    const r = await api_requisicao("GET", "/integracao/commerceplus/canais");
    if (!r.ok) {
        $("#cp_canais").html('<tr><td colspan="3" class="text-danger">Não foi possível carregar os canais de venda.</td></tr>');
        return $("#cp_envios").html('<tr><td colspan="3" class="text-danger">Não foi possível carregar os tipos de frete.</td></tr>');
    }
    const canais = r.dados.canais || [];
    const envios = r.dados.envios || [];
    $("#cp_canais").html(canais.length ? canais.map(linhaCanal).join("") : linhaCanalVazia());
    $("#cp_envios").html(envios.length ? envios.map(linhaEnvio).join("") : linhaEnvioVazia());
    canaisAlterados = false;
    sugerirCanais();
}

function canaisDaTela() {
    const canais = $("#cp_canais tr").not(".vazio").map(function () {
        const $l = $(this);
        return { canal: $l.find(".k-canal").val().trim(), fornecedor: Number($l.find(".k-fornecedor").val()) || null };
    }).get().filter((c) => c.canal || c.fornecedor);
    const envios = $("#cp_envios tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma_envio: $l.find(".e-forma").val().trim(), fornecedor: Number($l.find(".e-fornecedor").val()) || null };
    }).get().filter((e) => e.forma_envio || e.fornecedor);
    return { canais, envios };
}

/** Canais e tipos de frete vistos no "Testar conexão" que ainda não têm linha: sugestões para adicionar. */
function sugerirCanais() {
    const tela = canaisDaTela();
    for (const [vistos, usados, id, titulo, classe] of [
        [listas.canaisLoja, tela.canais.map((c) => c.canal), "cp_canais", "Canais vistos nos pedidos sem intermediador", "k-adicionar"],
        [listas.enviosLoja, tela.envios.map((e) => e.forma_envio), "cp_envios", "Tipos de frete vistos nos pedidos sem transportadora", "e-adicionar"],
    ]) {
        const nomes = [...new Set(vistos.map((v) => String(v.nome || v.codigo)))];
        const ja = new Set(usados.map((u) => u.toLowerCase()));
        if (!$(`#${id}_sugestoes`).length) $("body").append(`<datalist id="${id}_sugestoes"></datalist>`);
        $(`#${id}_sugestoes`).html(nomes.map((n) => `<option value="${escapar(n)}"></option>`).join(""));
        const faltam = nomes.filter((n) => !ja.has(n.toLowerCase()));
        $(`#${id}_loja`).toggleClass("d-none", !faltam.length).html(faltam.length
            ? `<i class="fas fa-info-circle mr-1"></i><b>${titulo}</b>: ${faltam.map((n) => `<a href="#" class="${classe}" data-nome="${escapar(n)}">${escapar(n)}</a>`).join(", ")}. Clique para adicionar.`
            : "");
    }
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
    return $(".cp-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#cp_fila").empty(); $("#cp_fila_todos").prop("checked", false); }
    const situacao = $("#cp_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/commerceplus/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#cp_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#cp_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="cp-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#cp_fila tr").length) $("#cp_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#cp_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/commerceplus/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/commerceplus/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#cp_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/commerceplus/empresa/${empresa}`);
    if (!c.ok) {
        $("#cp_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_cp_salvar")) return;
    const d = dadosTela();
    const formas = formasDaTela();
    const canais = canaisDaTela();
    if (!validar(d, formas, canais)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja. <b>A integração automática do SAX desktop desta empresa será desligada</b>, para o mesmo pedido não entrar duas vezes. O botão \"Sincronizar pedidos\" do SAX desktop não deve mais ser usado nesta empresa.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_cp_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/commerceplus/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (formasAlteradas) {
        const p = await api_requisicao("PUT", `/integracao/commerceplus/empresa/${empresa}/pagamentos`, { formas });
        if (!p.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(p, "A configuração foi salva, mas as instituições de pagamento não"); }
        formasAlteradas = false;
    }
    if (canaisAlterados) {
        const k = await api_requisicao("PUT", "/integracao/commerceplus/canais", canais);
        if (!k.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(k, "A configuração foi salva, mas os canais de venda e os tipos de frete não"); }
    }
    $b.prop("disabled", false);
    toastr.success("Integração Commerceplus salva.");
    await carregar();
    carregarFormas();
    carregarCanais();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || formasAlteradas || canaisAlterados) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/commerceplus/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/commerceplus/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#cp_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/commerceplus/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#cp_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#cp_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#cp_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#cp_log tr").length) $("#cp_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#cp_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_commerceplus").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#cp_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Commerceplus ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "commerceplus");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Commerceplus não está ativada", "Nenhuma empresa liberada para você tem a Commerceplus ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Commerceplus não está ativada para esta empresa", `A empresa ${pedida} não tem a Commerceplus ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#cp_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/commerceplus/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/commerceplus/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#cp_link_erros").attr("href", `${base()}/param/integracoes/commerceplus/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#cp_link_pendencia").attr("href", `${base()}/param/integracoes/commerceplus/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/commerceplus/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_commerceplus").removeClass("d-none");

    $("#form_commerceplus").on("input change", ".campo-cp", () => { alterado = true; });
    $("input[name=cp_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#cp_vendedor").val(c.codigo); $("#cp_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#cp_vendedor, #cp_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#cp_vendedor").val(),
    }));
    // Canais de venda e tipos de frete (valem para todas as empresas)
    $("#btn_canal_novo").on("click", () => { if (!bloqueado("#btn_canal_novo")) adicionarLinha("#cp_canais", linhaCanal(), ".k-canal"); });
    $("#btn_envio_novo").on("click", () => { if (!bloqueado("#btn_envio_novo")) adicionarLinha("#cp_envios", linhaEnvio(), ".e-forma"); });
    $("#cp_canais, #cp_envios").on("click", ".btn-linha-remover", function () {
        const $corpo = $(this).closest("tbody");
        $(this).closest("tr").remove();
        if (!$corpo.find("tr").length) $corpo.html($corpo.is("#cp_canais") ? linhaCanalVazia() : linhaEnvioVazia());
        canaisAlterados = true;
        sugerirCanais();
    }).on("input change", "input, select", () => { canaisAlterados = true; })
        .on("click", ".btn-k-fornecedor, .btn-e-fornecedor", function () {
            const $l = $(this).closest("tr");
            const canal = $(this).hasClass("btn-k-fornecedor");
            const cls = canal ? "k-fornecedor" : "e-fornecedor";
            buscarFornecedor({
                titulo: canal ? `Intermediador do canal ${$l.find(".k-canal").val().trim()}`.trim() : `Transportadora do tipo de frete ${$l.find(".e-forma").val().trim()}`.trim(),
                aoSelecionar: (f) => { $l.find(`.${cls}`).val(f.codigo); $l.find(`.${cls}-texto`).val(textoFornecedor(f)); canaisAlterados = true; },
                aoLimpar: () => { $l.find(`.${cls}, .${cls}-texto`).val(""); canaisAlterados = true; }, temValor: () => !!$l.find(`.${cls}`).val(),
            });
        });
    $("#cp_canais_loja").on("click", ".k-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_canal_novo")) return;
        adicionarLinha("#cp_canais", linhaCanal({ canal: String($(this).data("nome")) }), ".btn-k-fornecedor");
        sugerirCanais();
    });
    $("#cp_envios_loja").on("click", ".e-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_envio_novo")) return;
        adicionarLinha("#cp_envios", linhaEnvio({ forma_envio: String($(this).data("nome")) }), ".btn-e-fornecedor");
        sugerirCanais();
    });
    // Instituições de pagamento
    $("#btn_forma_nova").on("click", () => { if (!bloqueado("#btn_forma_nova")) adicionarForma(); });
    $("#cp_formas").on("click", ".btn-forma-remover", function () { $(this).closest("tr").remove(); if (!$("#cp_formas tr").length) $("#cp_formas").html(linhaFormaVazia()); formasAlteradas = true; sugerirFormas(); })
        .on("input change", "input, select", () => { formasAlteradas = true; })
        .on("change", ".f-forma", function () {
            $(this).val(cnpjBr($(this).val())).closest("td").find(".f-situacao").remove();
            sugerirFormas();
        });
    $("#cp_sem_depara, #cp_formas_loja").on("click", ".f-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_forma_nova")) return;
        adicionarForma(String($(this).data("forma")), String($(this).data("descricao") || ""));
    });
    $("#cp_calculo_estoque").on("change", function () { $("#cp_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#cp_setores_estoque").on("change", ".cp-setor", () => { alterado = true; });
    $("#btn_cp_testar").on("click", testar);
    $("#btn_cp_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#cp_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#cp_fila").on("change", ".cp-fila-item", atualizarBotoesFila);
    $("#cp_fila_todos").on("change", function () { $(".cp-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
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
    $("#cp_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || formasAlteradas || canaisAlterados) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarFormas();
    carregarCanais();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_commerceplus", registroId: empresa });
}

$(iniciar);
