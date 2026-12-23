import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > Tray — página única no padrão de formulário (molde: Commerceplus).
 * Empresas: as liberadas ao usuário com a Tray ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /integracao/tray/empresa/:id (os setores do estoque trocam a lista inteira), o tipo de recebimento de cada
 * forma de pagamento em PUT .../pagamentos e os canais de venda e formas de entrega (valem para todas as empresas) em
 * PUT /integracao/tray/canais. "Autorizar acesso" troca o código da loja pelo acesso (POST .../autorizar); as situações da
 * loja vêm de GET .../situacoes; "Testar conexão" (POST /integracao/tray/testar) lê os últimos pedidos, entra no FTP e sugere
 * as formas, os canais e as entregas vistos; "Sincronizar pedidos" (POST .../sincronizar, 433.78); log em GET .../log. Fila de
 * envio à loja em GET .../fila: reenviar, "Enviar agora" e "Enviar estoque e preço de todos" com 433.77, excluir com 433.79.
 * O acesso e a senha do FTP nunca voltam da API: a senha em branco mantém a atual.
 */

let empresa = null;
let atual = null;
let alterado = false;
let formasAlteradas = false;
let canaisAlterados = false;
const listas = { tipos: [], formas: [], setores: [], tabelas: [], caracteristicas: [], formasLoja: [], canaisLoja: [], enviosLoja: [], situacoes: [] };
const SWITCHES = ["sincronizar_pedidos", "sincronizar_orcamentos", "verificar_cancelados", "separar_produtos", "estoque_ao_importar", "gerar_compra", "enviado_ao_faturar", "integrar_produto", "integrar_descricao", "integrar_foto", "integrar_estoque", "integrar_preco", "conferencia_noturna", "ftp_seguro"];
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
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta autorizar o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#ty_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=ty_processado]:checked").val() === "WEB";
    $("#ty_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP</b>: ele importa os pedidos da loja (a cada 5 minutos e pelo botão "Sincronizar pedidos") e envia os produtos, o estoque, o preço, a nota e o rastreio. Ao salvar, a integração automática do SAX desktop desta empresa é desligada, e é preciso autorizar o acesso de novo aqui. <b>Não use mais a Tray pelo SAX desktop nesta empresa</b>: um derruba o acesso do outro.'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa: importa os pedidos da loja e envia a ela os produtos, o estoque, o preço, a nota e o rastreio. O Maestria ERP não lê pedidos desta empresa.');
}

const ACESSO = {
    valido: ["success", "fa-check-circle", "Acesso autorizado."],
    vencido: ["danger", "fa-times-circle", "O acesso à loja venceu. Gere um novo código no painel da Tray e autorize de novo."],
    sem_acesso: ["warning", "fa-exclamation-triangle", "Falta autorizar o acesso: cole o código gerado no painel da Tray e clique em Autorizar acesso."],
};

function mostrarAcesso(c) {
    const web = c.processado_por === "WEB";
    const [tipo, icone, texto] = ACESSO[c.situacao_acesso] || ACESSO.sem_acesso;
    const renova = c.acesso_renova_ate ? ` Vale até ${dataHoraBr(c.acesso_renova_ate)} e é renovado sozinho enquanto a integração estiver em uso.` : "";
    $("#ty_acesso").removeClass("alert-success alert-danger alert-warning alert-info").addClass(`alert-${web ? tipo : "info"}`).html(web
        ? `<i class="fas ${icone} mr-1"></i>${texto}${c.situacao_acesso === "valido" ? renova : ""}`
        : '<i class="fas fa-info-circle mr-1"></i>O acesso é cuidado pelo SAX desktop. Para autorizar aqui, escolha "Maestria ERP" em "Quem processa" e salve.');
}

async function autorizar() {
    if (bloqueado("#btn_ty_autorizar")) return;
    const codigo = $("#ty_codigo").val().trim();
    if (alterado || !atual || atual.processado_por !== "WEB" || !atual.url) return Swal.fire({ icon: "info", title: "Salve antes", text: 'Informe o endereço da loja, escolha "Maestria ERP" em "Quem processa" e salve. Depois autorize o acesso.' });
    if (!codigo) { $("#ty_codigo").trigger("focus"); return Swal.fire({ icon: "warning", title: "Informe o código", text: "Cole o código de autorização gerado no painel da Tray." }); }
    const $b = $("#btn_ty_autorizar").prop("disabled", true);
    const r = await api_requisicao("POST", `/integracao/tray/empresa/${empresa}/autorizar`, { codigo });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível autorizar o acesso");
    $("#ty_codigo").val("");
    toastr.success("Acesso à loja autorizado.");
    await carregar();
    carregarSituacoes(false);
    carregarLog(true);
}

// ------------------------------------------------------------------------------- situações da loja

/** Uma linha por situação: as da loja e as já escolhidas que a loja não tem mais. */
function desenharSituacoes() {
    const c = atual || {};
    const pedido = new Map((c.status_pedido || []).map((s) => [s.toUpperCase(), s]));
    const orcamento = new Map((c.status_orcamento || []).map((s) => [s.toUpperCase(), s]));
    const daLoja = new Set(listas.situacoes.map((s) => s.nome.toUpperCase()));
    const nomes = [...listas.situacoes.map((s) => s.nome), ...[...pedido, ...orcamento].filter(([k]) => !daLoja.has(k)).map(([, s]) => s)];
    $("#ty_situacoes").html(nomes.length ? nomes.map((nome, i) => {
        const chave = nome.toUpperCase();
        const valor = pedido.has(chave) ? "P" : (orcamento.has(chave) ? "O" : "");
        const sumiu = listas.situacoes.length && !daLoja.has(chave);
        return `<div class="col-xl-3 col-md-4 col-12 form-group mb-2"><label for="ty_sit_${i}" class="small mb-1">${escapar(nome)}${sumiu ? ' <span class="text-danger">(não existe mais na loja)</span>' : ""}</label>
            <select id="ty_sit_${i}" class="form-control form-control-sm ty-situacao" data-nome="${escapar(nome)}">
                <option value="">Não entra no Maestria ERP</option><option value="P" ${valor === "P" ? "selected" : ""}>Entra como pedido</option><option value="O" ${valor === "O" ? "selected" : ""}>Entra como orçamento</option>
            </select></div>`;
    }).join("") : '<div class="col-12 text-muted small">Autorize o acesso e clique em "Ler as situações da loja".</div>');
    const enviado = $("#ty_status_enviado").val() || (c.status_enviado_id ? String(c.status_enviado_id) : "");
    opcoes("#ty_status_enviado", listas.situacoes.filter((s) => s.id > 0).map((s) => ({ codigo: s.id, nome: s.nome })), (s) => s.nome, "Não muda a situação na loja");
    valorSelect("#ty_status_enviado", enviado, `Situação ${enviado}`);
}

function situacoesDaTela(tipo) {
    return $(".ty-situacao").filter(function () { return $(this).val() === tipo; }).map(function () { return String($(this).data("nome")); }).get();
}

async function carregarSituacoes(avisar) {
    if (!atual || !atual.acesso_completo) {
        desenharSituacoes();
        return avisar ? Swal.fire({ icon: "info", title: "Falta o acesso", text: "Autorize o acesso à loja para ler as situações dela." }) : null;
    }
    // O que já foi escolhido na tela e ainda não foi salvo continua escolhido
    if ($(".ty-situacao").length) atual = { ...atual, status_pedido: situacoesDaTela("P"), status_orcamento: situacoesDaTela("O") };
    const $b = $("#btn_situacoes").prop("disabled", true);
    const r = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}/situacoes`);
    $b.prop("disabled", false);
    if (r.ok) listas.situacoes = r.dados.data || [];
    desenharSituacoes();
    if (!r.ok && avisar) return avisarErroApi(r, "Não foi possível ler as situações da loja");
    if (r.ok && avisar) toastr.success(`${listas.situacoes.length} situações lidas da loja.`);
}

function opcoes(sel, lista, texto, vazio) {
    $(sel).html(`<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}">${escapar(texto(x))}</option>`).join(""));
}

async function carregarListas() {
    const pegar = (rota, extra = {}) => api_get(rota, { limit: 300, offset: 0, ...extra }).then((r) => (r && Array.isArray(r.data) ? r.data : [])).catch(() => []);
    const [setores, tabelas, tipos, formas, caracteristicas, tiposPedido, empresas] = await Promise.all([
        pegar("/setor/", { ativo: "S" }), pegar("/tabela_precos/"), pegar("/tipo_recebimento/", { ativo: "S", ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }), pegar("/forma_pagamento/"),
        pegar("/caracteristica/"), pegar("/tipo_pedido/"), pegar("/empresa/", { situacao: "A" }),
    ]);
    listas.caracteristicas = caracteristicas;
    listas.setores = setores.filter((s) => s.ativo !== "N").sort((a, b) => Number(a.codigo) - Number(b.codigo));
    listas.tabelas = tabelas.filter((t) => t.ativo !== "N");
    listas.tipos = tipos.filter((t) => !t.filial || Number(t.filial) === Number(empresa));
    listas.formas = formas.filter((f) => f.ativo !== "N");
    $("#ty_setores_estoque").html(listas.setores.length ? listas.setores.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input ty-setor" id="ty_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="ty_setor_${s.codigo}">${escapar(`${s.codigo} - ${s.nome}`)}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo.</span>');
    opcoes("#ty_setor", listas.setores, (s) => `${s.codigo} - ${s.nome}`, "1º setor de estoque da integração");
    opcoes("#ty_tabela_produto", listas.tabelas, (t) => `${t.codigo} - ${t.descricao}`, "Nenhuma");
    opcoes("#ty_tipo_pedido", tiposPedido.filter((t) => t.ativo !== "N"), (t) => `${t.codigo} - ${t.descricao || t.nome}`, "Nenhum");
    opcoes("#ty_filial", empresas.map((e) => ({ codigo: e.filial || e.codigo, nome: e.fantasia || e.nome_fantasia || e.razao_social || e.nome })), (e) => `${e.codigo} - ${e.nome}`, "A empresa da integração");
    for (const m of MEDIDAS) opcoes(`#ty_caracteristica_${m}`, listas.caracteristicas, (c) => `${c.codigo} - ${c.descricao}`, "Não envia");
    opcoes("#ty_tipo_padrao", listas.tipos, (t) => `${t.codigo} - ${t.nome}`, "Escolha");
    opcoes("#ty_forma_padrao", listas.formas, (f) => `${f.codigo} - ${f.descricao}`, "Nenhuma");
}

/** Põe o valor no select, acrescentando a opção quando ela não está na lista (inativa ou ainda não listada). */
function valorSelect(sel, valor, texto) {
    const v = valor === null || valor === undefined ? "" : String(valor);
    if (v && !$(`${sel} option[value="${v.replace(/"/g, "")}"]`).length) $(sel).append(`<option value="${escapar(v)}">${escapar(texto || v)}</option>`);
    $(sel).val(v);
}

function preencher(c) {
    atual = c;
    $("#ty_ativo").prop("checked", c.ativo === "S");
    $(`input[name=ty_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#ty_url").val(c.url || "");
    mostrarAcesso(c);
    $("#ty_ftp_servidor").val(c.ftp_servidor || "");
    $("#ty_ftp_usuario").val(c.ftp_usuario || "");
    $("#ty_ftp_senha").val("").attr("placeholder", c.possui_ftp_senha ? "•••••• configurada" : "Não configurada");
    $("#ty_ftp_url_imagens").val(c.ftp_url_imagens || "");
    $("#ty_vinculo_sku").val(c.vinculo_sku || "CODIGO");
    $("#ty_filial_compra").val(c.filial_compra || "FILIAL_PEDIDO_VENDA");
    $("#ty_fator_peso").val(c.fator_peso || 1);
    for (const m of MEDIDAS) valorSelect(`#ty_caracteristica_${m}`, c[`caracteristica_${m}_id`], `Característica ${c[`caracteristica_${m}_id`]}`);
    for (const k of SWITCHES) $(`#ty_${k}`).prop("checked", c[k] === "S");
    $("#ty_vendedor").val(c.vendedor_padrao_id || "");
    $("#ty_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#ty_comprador").val(c.comprador_compra_id || "");
    $("#ty_comprador_texto").val(c.comprador_compra_id ? `${c.comprador_compra_id} - ${c.comprador_compra_nome || ""}` : "");
    valorSelect("#ty_filial", c.filial_padrao_id, `Empresa ${c.filial_padrao_id}`);
    valorSelect("#ty_tipo_pedido", c.tipo_pedido_id, `Tipo ${c.tipo_pedido_id}`);
    $("#ty_status_enviado").val("");
    desenharSituacoes();
    valorSelect("#ty_setor", c.setor_pedido_id, `Setor ${c.setor_pedido_id}`);
    valorSelect("#ty_tabela_produto", c.tabela_preco_produto_id, `Tabela ${c.tabela_preco_produto_id}`);
    valorSelect("#ty_tipo_padrao", c.tipo_recebimento_padrao_id, `Tipo ${c.tipo_recebimento_padrao_id} (inativo)`);
    valorSelect("#ty_forma_padrao", c.forma_pagamento_padrao_id, `Forma ${c.forma_pagamento_padrao_id} (inativa)`);
    $("#ty_frete").val(c.frete_pedido || "C");
    $("#ty_calculo_estoque").val(c.calculo_estoque || "ESTOQUE_ATUAL").trigger("change");
    $("#ty_formula_estoque").val(c.formula_estoque || "");
    $(".ty-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#ty_setor_${s.setor}`).length) $("#ty_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input ty-setor" id="ty_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="ty_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#ty_setor_${s.setor}`).prop("checked", true);
    });
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à Tray estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    else if (!amb.rotina_agendada) avisos.push("A leitura automática (a cada 5 minutos) está desligada neste servidor: os pedidos só entram pelo botão “Sincronizar pedidos”.");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: o acesso não pode ser gravado. Fale com o suporte da MaestriaTech.");
    if (amb.aplicativo_configurado === false) avisos.push("A chave do aplicativo da MaestriaTech na Tray não está configurada no servidor: o acesso não pode ser autorizado. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#ty_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#ty_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#ty_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=ty_processado]:checked").val() || "DESKTOP",
        url: $("#ty_url").val().trim(), status_pedido: situacoesDaTela("P"), status_orcamento: situacoesDaTela("O"),
        vendedor_padrao_id: n("#ty_vendedor"), filial_padrao_id: n("#ty_filial"), tipo_pedido_id: n("#ty_tipo_pedido"), setor_pedido_id: n("#ty_setor"),
        vinculo_sku: $("#ty_vinculo_sku").val(), filial_compra: $("#ty_filial_compra").val(), comprador_compra_id: n("#ty_comprador"), status_enviado_id: n("#ty_status_enviado"),
        frete_pedido: $("#ty_frete").val(),
        tipo_recebimento_padrao_id: n("#ty_tipo_padrao"), forma_pagamento_padrao_id: n("#ty_forma_padrao"),
        calculo_estoque: $("#ty_calculo_estoque").val(), formula_estoque: $("#ty_formula_estoque").val().trim(),
        tabela_preco_produto_id: n("#ty_tabela_produto"),
        setores_estoque: $(".ty-setor:checked").map(function () { return Number($(this).val()); }).get(),
        fator_peso: $("#ty_fator_peso").val().trim(), ftp_servidor: $("#ty_ftp_servidor").val().trim(), ftp_usuario: $("#ty_ftp_usuario").val().trim(),
        ftp_url_imagens: $("#ty_ftp_url_imagens").val().trim(),
    };
    for (const k of SWITCHES) d[k] = $(`#ty_${k}`).is(":checked") ? "S" : "N";
    for (const m of MEDIDAS) d[`caracteristica_${m}_id`] = n(`#ty_caracteristica_${m}`);
    const senha = $("#ty_ftp_senha").val().trim();
    if (senha) d.ftp_senha = senha;
    return d;
}

function validar(d, formas, canais) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["ty_url", "Endereço da loja: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["ty_url", "Para ligar, informe o endereço da loja"]);
    }
    if (d.ftp_servidor) {
        if (!d.ftp_usuario) pendencias.push(["ty_ftp_usuario", "Com o servidor de FTP, informe o usuário do FTP"]);
        if (!d.ftp_senha && !(atual && atual.possui_ftp_senha)) pendencias.push(["ty_ftp_senha", "Com o servidor de FTP, informe a senha do FTP"]);
    }
    if ((d.integrar_preco === "S" || d.integrar_produto === "S") && d.ativo === "S" && d.processado_por === "WEB" && !d.tabela_preco_produto_id) pendencias.push(["ty_tabela_produto", "Para enviar os produtos e os preços, escolha a tabela de preços"]);
    if (d.calculo_estoque === "ESTOQUE_CUSTOMIZADO" && !/fun[A-Za-z]+/.test(d.formula_estoque)) pendencias.push(["ty_formula_estoque", "Com a fórmula própria, informe a fórmula do estoque (ex.: funEstoqueAtual - funProdVenda)"]);
    if (d.integrar_estoque === "S" && d.processado_por === "WEB" && !d.setores_estoque.length) pendencias.push(["ty_setores_estoque", "Para enviar o estoque, marque ao menos um setor de estoque"]);
    if (!(Number(d.fator_peso) > 0)) pendencias.push(["ty_fator_peso", "Peso: informe por quanto multiplicar (1 para não mudar)"]);
    const formasVistas = new Set();
    formas.forEach((f, i) => {
        const nome = f.forma || `linha ${i + 1}`;
        if (!f.forma) pendencias.push(["ty_formas", `Forma da linha ${i + 1}: informe o nome da forma de pagamento na loja`]);
        if (!f.tipo_recebimento_id) pendencias.push(["ty_formas", `Forma ${nome}: escolha o tipo de recebimento`]);
        if (f.forma && formasVistas.has(f.forma.toLowerCase())) pendencias.push(["ty_formas", `Forma ${nome} repetida`]);
        formasVistas.add(f.forma.toLowerCase());
    });
    const canaisVistos = new Set();
    canais.canais.forEach((c, i) => {
        const nome = c.canal || `da linha ${i + 1}`;
        if (!c.canal) pendencias.push(["ty_canais", `Canal da linha ${i + 1}: informe o nome do canal de venda`]);
        if (!c.fornecedor) pendencias.push(["ty_canais", `Canal ${nome}: escolha o fornecedor intermediador`]);
        if (c.canal && canaisVistos.has(c.canal.toLowerCase())) pendencias.push(["ty_canais", `Canal "${c.canal}" repetido`]);
        canaisVistos.add(c.canal.toLowerCase());
    });
    const enviosVistos = new Set();
    canais.envios.forEach((e, i) => {
        const nome = e.forma_envio || `da linha ${i + 1}`;
        if (!e.forma_envio) pendencias.push(["ty_envios", `Forma de entrega da linha ${i + 1}: informe o nome na loja`]);
        if (!e.fornecedor) pendencias.push(["ty_envios", `Forma de entrega ${nome}: escolha a transportadora`]);
        if (e.forma_envio && enviosVistos.has(e.forma_envio.toLowerCase())) pendencias.push(["ty_envios", `Forma de entrega "${e.forma_envio}" repetida`]);
        enviosVistos.add(e.forma_envio.toLowerCase());
    });
    if (d.ativo === "S" && d.processado_por === "WEB") {
        const importa = d.sincronizar_pedidos === "S" || d.sincronizar_orcamentos === "S";
        if (importa && !d.vendedor_padrao_id) pendencias.push(["ty_vendedor_texto", "Para importar pelo Maestria ERP, escolha o vendedor padrão"]);
        if (importa && !d.tipo_recebimento_padrao_id) pendencias.push(["ty_tipo_padrao", "Para importar pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
        if (d.sincronizar_pedidos === "S" && !d.status_pedido.length) pendencias.push(["ty_situacoes", "Escolha as situações da loja que entram como pedido"]);
        if (d.sincronizar_orcamentos === "S" && !d.status_orcamento.length) pendencias.push(["ty_situacoes", "Escolha as situações da loja que entram como orçamento"]);
        if (d.gerar_compra === "S" && !d.comprador_compra_id) pendencias.push(["ty_comprador_texto", "Para gerar o pedido de compra, escolha o comprador"]);
        if (d.enviado_ao_faturar === "S" && !d.status_enviado_id) pendencias.push(["ty_status_enviado", "Para marcar como enviado ao faturar, escolha a situação de pedido enviado"]);
    }
    $("#form_tray .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#ty_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    if (bloqueado("#btn_ty_testar")) return;
    const d = dadosTela();
    const $b = $("#btn_ty_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à loja...');
    const corpo = { empresa_id: empresa, url: d.url, ftp_servidor: d.ftp_servidor, ftp_usuario: d.ftp_usuario, ftp_url_imagens: d.ftp_url_imagens, ftp_seguro: d.ftp_seguro };
    if (d.ftp_senha) corpo.ftp_senha = d.ftp_senha;
    const r = await api_requisicao("POST", "/integracao/tray/testar", corpo);
    $b.prop("disabled", false);
    if (!r.ok) {
        if (r.status === 403) { $("#ty_resultado_teste").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
        return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    listas.formasLoja = t.formas_pagamento || [];
    listas.canaisLoja = t.canais || [];
    listas.enviosLoja = t.transportadoras || [];
    sugerirFormas();
    sugerirCanais();
    if ((t.situacoes || []).length) { listas.situacoes = t.situacoes; atual = { ...atual, status_pedido: d.status_pedido, status_orcamento: d.status_orcamento }; desenharSituacoes(); }
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${Number(t.pedidos || 0).toLocaleString("pt-BR")} pedido(s) na loja; nos últimos, ${listas.formasLoja.length} forma(s) de pagamento, ${listas.canaisLoja.length} canal(is) de venda e ${listas.enviosLoja.length} forma(s) de entrega.${t.ftp && t.ftp.ok ? " O FTP das fotos também respondeu." : ""}`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    carregarLog(true);
}

// ------------------------------------------------------------------------------- formas de pagamento

function linhaForma(m = {}) {
    const tipo = listas.tipos.map((t) => `<option value="${t.codigo}" ${Number(m.tipo_recebimento_id) === Number(t.codigo) ? "selected" : ""}>${escapar(`${t.codigo} - ${t.nome}`)}</option>`).join("");
    const tipoExtra = m.tipo_recebimento_id && !listas.tipos.some((t) => Number(t.codigo) === Number(m.tipo_recebimento_id)) ? `<option value="${m.tipo_recebimento_id}" selected>${m.tipo_recebimento_id}</option>` : "";
    const forma = listas.formas.map((f) => `<option value="${f.codigo}" ${Number(m.forma_pagamento_id) === Number(f.codigo) ? "selected" : ""}>${escapar(`${f.codigo} - ${f.descricao}`)}</option>`).join("");
    return `<tr>
        <td><input type="text" class="form-control form-control-sm f-forma" maxlength="100" list="ty_formas_sugestoes" value="${escapar(m.forma || "")}" placeholder="Cartão de crédito" aria-label="Forma de pagamento na loja"></td>
        <td><input type="text" class="form-control form-control-sm f-descricao" maxlength="100" value="${escapar(m.descricao || "")}" aria-label="Descrição"></td>
        <td><select class="form-control form-control-sm f-tipo" aria-label="Tipo de recebimento"><option value="">Escolha</option>${tipoExtra}${tipo}</select></td>
        <td><select class="form-control form-control-sm f-forma-sax" aria-label="Forma de pagamento"><option value="">Pelo tipo de recebimento</option>${forma}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-forma-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaFormaVazia = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhuma forma: os pedidos usam o tipo de recebimento padrão.</td></tr>';

async function carregarFormas() {
    const r = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}/pagamentos`);
    if (!r.ok) return $("#ty_formas").html('<tr><td colspan="5" class="text-danger">Não foi possível carregar as formas de pagamento.</td></tr>');
    const lista = r.dados.data || [];
    $("#ty_formas").html(lista.length ? lista.map(linhaForma).join("") : linhaFormaVazia());
    const sem = r.dados.formas_sem_depara || [];
    $("#ty_sem_depara").toggleClass("d-none", !sem.length).html(sem.length
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><b>Formas sem tipo de recebimento</b> nos pedidos lidos (entraram com o tipo padrão): ${sem.map((s) => `<a href="#" class="f-adicionar text-dark" style="text-decoration:underline" data-forma="${escapar(s.forma)}">${escapar(s.forma)}</a> (${s.pedidos})`).join(", ")}. Clique para adicionar.`
        : "");
    formasAlteradas = false;
    sugerirFormas();
}

/** Formas vistas no "Testar conexão" que ainda não estão na lista: sugestões para adicionar. */
function sugerirFormas() {
    const usadas = new Set(formasDaTela().map((f) => f.forma.toLowerCase()));
    $("#ty_formas_sugestoes").html(listas.formasLoja.map((f) => `<option value="${escapar(f.codigo)}"></option>`).join(""));
    const faltam = listas.formasLoja.filter((f) => !usadas.has(String(f.codigo).toLowerCase()));
    $("#ty_formas_loja").toggleClass("d-none", !faltam.length).html(faltam.length
        ? `<i class="fas fa-info-circle mr-1"></i><b>Formas vistas nos pedidos da loja sem tipo de recebimento</b>: ${faltam.map((f) => `<a href="#" class="f-adicionar text-dark" style="text-decoration:underline" data-forma="${escapar(f.codigo)}">${escapar(f.codigo)}</a>`).join(", ")}. Clique para adicionar.`
        : "");
}

function formasDaTela() {
    return $("#ty_formas tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma: $l.find(".f-forma").val().trim(), descricao: $l.find(".f-descricao").val().trim(), tipo_recebimento_id: Number($l.find(".f-tipo").val()) || null, forma_pagamento_id: Number($l.find(".f-forma-sax").val()) || null };
    }).get().filter((m) => m.forma || m.tipo_recebimento_id);
}

function adicionarForma(forma = "", descricao = "") {
    $("#ty_formas tr.vazio").remove();
    $("#ty_formas").append(linhaForma({ forma, descricao }));
    $("#ty_formas tr:last").find(forma ? ".f-tipo" : ".f-forma").trigger("focus");
    formasAlteradas = true;
    sugerirFormas();
}

// ------------------------------------------------------------------------ canais de venda e formas de entrega

function campoFornecedor(classe, f, placeholder, rotulo) {
    return `<div class="input-group input-group-sm">
        <input type="text" class="form-control ${classe}-texto" readonly value="${f.fornecedor ? escapar(`${f.fornecedor} - ${f.fornecedor_nome || ""}`) : ""}" placeholder="${placeholder}" aria-label="${rotulo}">
        <input type="hidden" class="${classe}" value="${f.fornecedor || ""}">
        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-${classe}" aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
    </div>`;
}

function linhaCanal(c = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm k-canal" maxlength="100" list="ty_canais_sugestoes" value="${escapar(c.canal || "")}" placeholder="Loja virtual" aria-label="Canal na loja"></td>
        <td>${campoFornecedor("k-fornecedor", c, "Escolha o intermediador", "Intermediador")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaCanalVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhum canal: o pedido com intermediador espera na lista de pedidos até ser ligado.</td></tr>';

function linhaEnvio(e = {}) {
    return `<tr>
        <td><input type="text" class="form-control form-control-sm e-forma" maxlength="100" list="ty_envios_sugestoes" value="${escapar(e.forma_envio || "")}" placeholder="Entrega econômica" aria-label="Forma de entrega na loja"></td>
        <td>${campoFornecedor("e-fornecedor", e, "Escolha a transportadora", "Transportadora")}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-linha-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const linhaEnvioVazia = () => '<tr class="vazio"><td colspan="3" class="text-muted">Nenhuma forma de entrega: o pedido com entrega espera na lista de pedidos até ser ligado a uma transportadora.</td></tr>';

async function carregarCanais() {
    const r = await api_requisicao("GET", "/integracao/tray/canais");
    if (!r.ok) {
        $("#ty_canais").html('<tr><td colspan="3" class="text-danger">Não foi possível carregar os canais de venda.</td></tr>');
        return $("#ty_envios").html('<tr><td colspan="3" class="text-danger">Não foi possível carregar as formas de entrega.</td></tr>');
    }
    const canais = r.dados.canais || [];
    const envios = r.dados.envios || [];
    $("#ty_canais").html(canais.length ? canais.map(linhaCanal).join("") : linhaCanalVazia());
    $("#ty_envios").html(envios.length ? envios.map(linhaEnvio).join("") : linhaEnvioVazia());
    canaisAlterados = false;
    sugerirCanais();
}

function canaisDaTela() {
    const canais = $("#ty_canais tr").not(".vazio").map(function () {
        const $l = $(this);
        return { canal: $l.find(".k-canal").val().trim(), fornecedor: Number($l.find(".k-fornecedor").val()) || null };
    }).get().filter((c) => c.canal || c.fornecedor);
    const envios = $("#ty_envios tr").not(".vazio").map(function () {
        const $l = $(this);
        return { forma_envio: $l.find(".e-forma").val().trim(), fornecedor: Number($l.find(".e-fornecedor").val()) || null };
    }).get().filter((e) => e.forma_envio || e.fornecedor);
    return { canais, envios };
}

/** Canais e formas de entrega vistos no "Testar conexão" que ainda não têm linha: sugestões para adicionar. */
function sugerirCanais() {
    const tela = canaisDaTela();
    for (const [vistos, usados, id, titulo, classe] of [
        [listas.canaisLoja, tela.canais.map((c) => c.canal), "ty_canais", "Canais vistos nos pedidos sem intermediador", "k-adicionar"],
        [listas.enviosLoja, tela.envios.map((e) => e.forma_envio), "ty_envios", "Formas de entrega vistos nos pedidos sem transportadora", "e-adicionar"],
    ]) {
        const nomes = [...new Set(vistos.map((v) => String(v.nome || v.codigo)))];
        const ja = new Set(usados.map((u) => u.toLowerCase()));
        if (!$(`#${id}_sugestoes`).length) $("body").append(`<datalist id="${id}_sugestoes"></datalist>`);
        $(`#${id}_sugestoes`).html(nomes.map((n) => `<option value="${escapar(n)}"></option>`).join(""));
        const faltam = nomes.filter((n) => !ja.has(n.toLowerCase()));
        $(`#${id}_loja`).toggleClass("d-none", !faltam.length).html(faltam.length
            ? `<i class="fas fa-info-circle mr-1"></i><b>${titulo}</b>: ${faltam.map((n) => `<a href="#" class="${classe} text-dark" style="text-decoration:underline" data-nome="${escapar(n)}">${escapar(n)}</a>`).join(", ")}. Clique para adicionar.`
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
    return $(".ty-fila-item:checked").map(function () { return Number($(this).val()); }).get();
}
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    for (const [id, icone, texto] of [["#btn_fila_reenviar", "fa-redo", "Reenviar"], ["#btn_fila_excluir", "fa-trash", "Excluir"]]) {
        $(id).prop("disabled", !n && !bloqueado(id)).html(`<i class="fas ${icone} mr-1"></i> ${texto}${n ? ` (${n})` : ""}`);
    }
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#ty_fila").empty(); $("#ty_fila_todos").prop("checked", false); }
    const situacao = $("#ty_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#ty_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular (abaixo de 768px) só ficam a caixa e "O que": a situação, o último resultado e as datas descem para dentro dela
    const selo = (l, extra = "") => `<span class="badge ${extra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#ty_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="ty-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.produto_id && l.produto_id !== l.id_objeto ? `produto ${l.produto_id}` : l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#ty_fila tr").length) $("#ty_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: a loja está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#ty_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.nao_enviado ? ` · ${c.nao_enviado} não enviada(s) pela integração (exclua)` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/tray/empresa/${empresa}/fila${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) { carregarFila(true); return avisarErroApi(r, titulo); }
    const itens = (r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({ icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}` });
    carregarFila(true);
    carregarContagens();
}

async function carregarContagens() {
    const c = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}`);
    if (!c.ok) return;
    const cont = c.dados.contagens || {};
    $("#ty_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
}

// ------------------------------------------------------------------------------------------- gravação

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}`);
    if (!c.ok) {
        $("#ty_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_ty_salvar")) return;
    const d = dadosTela();
    const formas = formasDaTela();
    const canais = canaisDaTela();
    if (!validar(d, formas, canais)) return;
    if (d.processado_por === "WEB" && atual && atual.processado_por !== "WEB") {
        const c = await Swal.fire({
            icon: "warning", title: "Fazer a integração pelo Maestria ERP?", showCancelButton: true, confirmButtonText: "Sim, pelo Maestria ERP", cancelButtonText: "Voltar",
            html: "A partir de agora o Maestria ERP importa os pedidos desta loja. <b>A integração automática do SAX desktop desta empresa será desligada</b>, porque um derruba o acesso do outro. Depois de salvar, autorize o acesso com um novo código gerado no painel da Tray.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_ty_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/tray/empresa/${empresa}`, d);
    if (!r.ok) { $b.prop("disabled", false); return avisarErroApi(r, "Não foi possível salvar a integração"); }
    if (formasAlteradas) {
        const p = await api_requisicao("PUT", `/integracao/tray/empresa/${empresa}/pagamentos`, { formas });
        if (!p.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(p, "A configuração foi salva, mas as formas de pagamento não"); }
        formasAlteradas = false;
    }
    if (canaisAlterados) {
        const k = await api_requisicao("PUT", "/integracao/tray/canais", canais);
        if (!k.ok) { $b.prop("disabled", false); alterado = false; return avisarErroApi(k, "A configuração foi salva, mas os canais de venda e as formas de entrega não"); }
    }
    $b.prop("disabled", false);
    toastr.success(r.dados.message || "Integração Tray salva.");
    await carregar();
    carregarFormas();
    carregarCanais();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar() {
    if (bloqueado("#btn_sincronizar")) return;
    if (alterado || formasAlteradas || canaisAlterados) return Swal.fire({ icon: "info", title: "Salve antes", text: "Há alterações não salvas. Salve a integração antes de sincronizar os pedidos." });
    const $b = $("#btn_sincronizar").prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
    const r = await api_requisicao("POST", `/integracao/tray/empresa/${empresa}/sincronizar`, {});
    $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar os pedidos");
    const m = r.dados.mensagens || [];
    const ver = await Swal.fire({
        icon: r.dados.com_erro ? "warning" : "success", title: "Pedidos sincronizados", showCancelButton: true, confirmButtonText: "Ver os pedidos", cancelButtonText: "Fechar",
        html: `${escapar(r.dados.message)}${m.length ? `<ul class="text-left small mt-2">${m.slice(0, 10).map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>` : ""}`,
    });
    if (ver.isConfirmed) location.href = `${base()}/param/integracoes/tray/pedidos?empresa=${encodeURIComponent(empresa)}`;
    carregar();
    carregarLog(true);
}

// ----------------------------------------------------------------------------------------------- log

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#ty_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/tray/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#ty_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#ty_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#ty_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#ty_log tr").length) $("#ty_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#ty_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_tray").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#ty_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Tray ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "tray");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A Tray não está ativada", "Nenhuma empresa liberada para você tem a Tray ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Tray não está ativada para esta empresa", `A empresa ${pedida} não tem a Tray ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#ty_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/tray/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    $("#btn_pedidos").attr("href", `${base()}/param/integracoes/tray/pedidos?empresa=${encodeURIComponent(empresa)}`);
    $("#ty_link_erros").attr("href", `${base()}/param/integracoes/tray/pedidos?situacao=E&empresa=${encodeURIComponent(empresa)}`);
    $("#ty_link_compra").attr("href", `${base()}/param/integracoes/tray/pedidos?compra=1&empresa=${encodeURIComponent(empresa)}`);
    $("#ty_link_pendencia").attr("href", `${base()}/param/integracoes/tray/pedidos?pendencia=1&empresa=${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/tray/${empresa}`); } catch (e) { /* endereço de outra origem (ex.: acesso por IP) */ }
    $("#form_tray").removeClass("d-none");

    $("#form_tray").on("input change", ".campo-ty", () => { alterado = true; });
    $("input[name=ty_processado]").on("change", avisoTrava);
    $("#btn_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos da loja",
        aoSelecionar: (c) => { $("#ty_vendedor").val(c.codigo); $("#ty_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#ty_vendedor, #ty_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#ty_vendedor").val(),
    }));
    $("#btn_comprador").on("click", () => buscarColaborador({
        titulo: "Comprador do pedido de compra",
        aoSelecionar: (c) => { $("#ty_comprador").val(c.codigo); $("#ty_comprador_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#ty_comprador, #ty_comprador_texto").val(""); alterado = true; }, temValor: () => !!$("#ty_comprador").val(),
    }));
    $("#btn_ty_autorizar").on("click", autorizar);
    $("#ty_codigo").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); autorizar(); } });
    $("#btn_situacoes").on("click", () => carregarSituacoes(true));
    $("#ty_situacoes").on("change", ".ty-situacao", () => { alterado = true; });
    // Canais de venda e formas de entrega (valem para todas as empresas)
    $("#btn_canal_novo").on("click", () => { if (!bloqueado("#btn_canal_novo")) adicionarLinha("#ty_canais", linhaCanal(), ".k-canal"); });
    $("#btn_envio_novo").on("click", () => { if (!bloqueado("#btn_envio_novo")) adicionarLinha("#ty_envios", linhaEnvio(), ".e-forma"); });
    $("#ty_canais, #ty_envios").on("click", ".btn-linha-remover", function () {
        const $corpo = $(this).closest("tbody");
        $(this).closest("tr").remove();
        if (!$corpo.find("tr").length) $corpo.html($corpo.is("#ty_canais") ? linhaCanalVazia() : linhaEnvioVazia());
        canaisAlterados = true;
        sugerirCanais();
    }).on("input change", "input, select", () => { canaisAlterados = true; })
        .on("click", ".btn-k-fornecedor, .btn-e-fornecedor", function () {
            const $l = $(this).closest("tr");
            const canal = $(this).hasClass("btn-k-fornecedor");
            const cls = canal ? "k-fornecedor" : "e-fornecedor";
            buscarFornecedor({
                titulo: canal ? `Intermediador do canal ${$l.find(".k-canal").val().trim()}`.trim() : `Transportadora da forma de entrega ${$l.find(".e-forma").val().trim()}`.trim(),
                aoSelecionar: (f) => { $l.find(`.${cls}`).val(f.codigo); $l.find(`.${cls}-texto`).val(textoFornecedor(f)); canaisAlterados = true; },
                aoLimpar: () => { $l.find(`.${cls}, .${cls}-texto`).val(""); canaisAlterados = true; }, temValor: () => !!$l.find(`.${cls}`).val(),
            });
        });
    $("#ty_canais_loja").on("click", ".k-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_canal_novo")) return;
        adicionarLinha("#ty_canais", linhaCanal({ canal: String($(this).data("nome")) }), ".btn-k-fornecedor");
        sugerirCanais();
    });
    $("#ty_envios_loja").on("click", ".e-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_envio_novo")) return;
        adicionarLinha("#ty_envios", linhaEnvio({ forma_envio: String($(this).data("nome")) }), ".btn-e-fornecedor");
        sugerirCanais();
    });
    // Formas de pagamento
    $("#btn_forma_nova").on("click", () => { if (!bloqueado("#btn_forma_nova")) adicionarForma(); });
    $("#ty_formas").on("click", ".btn-forma-remover", function () { $(this).closest("tr").remove(); if (!$("#ty_formas tr").length) $("#ty_formas").html(linhaFormaVazia()); formasAlteradas = true; sugerirFormas(); })
        .on("input change", "input, select", () => { formasAlteradas = true; })
        .on("change", ".f-forma", sugerirFormas);
    $("#ty_sem_depara, #ty_formas_loja").on("click", ".f-adicionar", function (e) {
        e.preventDefault();
        if (bloqueado("#btn_forma_nova")) return;
        adicionarForma(String($(this).data("forma")), String($(this).data("descricao") || ""));
    });
    $("#ty_calculo_estoque").on("change", function () { $("#ty_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#ty_setores_estoque").on("change", ".ty-setor", () => { alterado = true; });
    $("#btn_ty_testar").on("click", testar);
    $("#btn_ty_salvar").on("click", salvar);
    $("#btn_sincronizar").on("click", sincronizar);
    $("#ty_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#ty_fila").on("change", ".ty-fila-item", atualizarBotoesFila);
    $("#ty_fila_todos").on("change", function () { $(".ty-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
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
    $("#ty_log_erros").on("change", () => carregarLog(true));
    $("#btn_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    window.addEventListener("beforeunload", (e) => { if (alterado || formasAlteradas || canaisAlterados) { e.preventDefault(); e.returnValue = ""; } });

    await carregarListas();
    await carregar();
    carregarSituacoes(false);
    carregarFormas();
    carregarCanais();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_tray", registroId: empresa });
}

$(iniciar);
