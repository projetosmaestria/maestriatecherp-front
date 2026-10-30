import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Parâmetros > Empresas > Parâm. da Empresa > aba "Integrações" > Conciliadora (cartões).
 * Gravada à parte (PUT /empresa/:id/integracao_conciliadora), com "Testar conexão" e o checklist do que falta
 * configurar para conciliar. Token e senha nunca voltam da API: em branco, mantêm os atuais.
 */

let empresa = null;
let atual = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataHora = (v) => (v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");
const data = (v) => (v ? new Date(v).toLocaleDateString("pt-BR") : "");

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Inativa</span>';
    else if (!c.acesso_configurado || !c.id_empresa) selo = '<span class="badge badge-warning">Ativa, falta configurar</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ativa</span>';
    $("#conciliadora_estado").html(selo);
}

function preencher(c) {
    atual = c;
    $("#conciliadora_ativo").prop("checked", c.ativo === "S");
    $("#conciliadora_url").val(c.url || c.url_padrao);
    $("#conciliadora_url_padrao").text(c.url_padrao);
    $("#conciliadora_token, #conciliadora_senha").val("");
    $("#conciliadora_token").attr("placeholder", c.acesso_configurado ? "•••••• configurado" : "Não configurado");
    $("#conciliadora_token_ajuda").text(c.acesso_configurado ? "Em branco, mantém o token atual." : "Fornecido pela Conciliadora.");
    $("#conciliadora_senha").attr("placeholder", c.acesso_envio_configurado ? "•••••• configurada" : "Não configurada");
    $("#conciliadora_senha_ajuda").text("Usada só pelo SAX desktop. Em branco, mantém a atual.");
    $("#conciliadora_id_empresa").val(c.id_empresa);
    $("#conciliadora_estabelecimento").val(c.estabelecimento);
    $("#conciliadora_valor_margem").val(moeda(c.valor_margem));
    $("#conciliadora_id_empresa_pix").val(c.id_empresa_pix);
    $("#conciliadora_estabelecimento_pix").val(c.estabelecimento_pix);
    if (c.id_empresa_pix || c.estabelecimento_pix) $("#conciliadora_secao_pix").collapse("show");

    const ultima = c.ultima_conciliacao
        ? `Última conciliação: ${dataHora(c.ultima_conciliacao)}${c.ultimo_pagamento_conciliado ? ` (pagamentos até ${data(c.ultimo_pagamento_conciliado)})` : ""}.`
        : "Nenhuma conciliação feita ainda para esta empresa.";
    $("#conciliadora_ultima").text(ultima);
    if (c.tem_integracao_automatica) {
        $("#conciliadora_automatica").removeClass("d-none").text(
            `Envio automático das vendas (SAX desktop): ${c.integracao_automatica === "S" ? "ligado" : "desligado"}` +
            `${c.data_ultima_integracao_automatica ? `, último envio em ${dataHora(c.data_ultima_integracao_automatica)}` : ""}.`);
    }
    estado(c);
    alterado = false;
}

function dadosTela() {
    const dados = {
        ativo: $("#conciliadora_ativo").is(":checked") ? "S" : "N",
        url: $("#conciliadora_url").val().trim(),
        id_empresa: $("#conciliadora_id_empresa").val().trim(),
        estabelecimento: $("#conciliadora_estabelecimento").val().trim(),
        valor_margem: $("#conciliadora_valor_margem").val().trim().replace(/\./g, "").replace(",", ".") || "0",
        id_empresa_pix: $("#conciliadora_id_empresa_pix").val().trim(),
        estabelecimento_pix: $("#conciliadora_estabelecimento_pix").val().trim(),
    };
    const token = $("#conciliadora_token").val().trim();
    const senha = $("#conciliadora_senha").val().trim();
    if (token) dados.token = token;
    if (senha) dados.senha = senha;
    return dados;
}

/** Mesmas regras da API, todas numa mensagem; foca o primeiro campo pendente. */
function validar(d) {
    const pendencias = [];
    if (!/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["conciliadora_url", "URL da API: use o endereço completo, começando com https://"]);
    if (d.id_empresa && !/^\d+$/.test(d.id_empresa)) pendencias.push(["conciliadora_id_empresa", "ID da empresa: só números"]);
    if (!Number.isFinite(Number(d.valor_margem)) || Number(d.valor_margem) < 0) pendencias.push(["conciliadora_valor_margem", "Margem de diferença: valor igual ou maior que zero"]);
    if (d.id_empresa_pix && !/^\d+$/.test(d.id_empresa_pix)) pendencias.push(["conciliadora_id_empresa_pix", "ID da empresa PIX: só números"]);
    if (!!d.id_empresa_pix !== !!d.estabelecimento_pix) pendencias.push([d.id_empresa_pix ? "conciliadora_estabelecimento_pix" : "conciliadora_id_empresa_pix", "PIX: preencha o ID e o estabelecimento juntos"]);
    if (d.ativo === "S") {
        if (!d.token && !(atual && atual.acesso_configurado)) pendencias.push(["conciliadora_token", "Para ativar, informe o token"]);
        if (!d.id_empresa) pendencias.push(["conciliadora_id_empresa", "Para ativar, informe o ID da empresa"]);
    }
    $("#card_conciliadora .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    if (pendencias.some(([id]) => id.includes("_pix"))) $("#conciliadora_secao_pix").collapse("show");
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#conciliadora_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    if (!/^https?:\/\/\S+/i.test(d.url)) return validar(d);
    const $botao = $("#btn_conciliadora_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando a conexão com a Conciliadora...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_conciliadora/testar`, d);
    $botao.prop("disabled", false);
    if (!r.ok) {
        $("#conciliadora_resultado_teste").addClass("d-none");
        return avisarErroApi(r, "Não foi possível testar");
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const partes = [`<b>Conectado.</b> ${t.meios_captura} meio(s) de captura disponíveis`];
    if (t.pagamentos !== null && t.pagamentos !== undefined) partes.push(`${Number(t.pagamentos).toLocaleString("pt-BR")} pagamento(s) de cartão nos últimos 7 dias`);
    if (t.pagamentos_pix !== null && t.pagamentos_pix !== undefined) partes.push(`${Number(t.pagamentos_pix).toLocaleString("pt-BR")} pagamento(s) PIX`);
    const avisos = (t.avisos || []).map((a) => `<br><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}`).join("");
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> ${partes.join(", ")}.${avisos}` +
        (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar integração</b> para gravá-los.</small>' : ""));
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_conciliadora_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_conciliadora`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr.success("Integração com a Conciliadora salva.");
    carregarProntidao();
}

async function carregarProntidao() {
    const r = await api_requisicao("GET", `/empresa/${empresa}/integracao_conciliadora/prontidao`);
    const $lista = $("#conciliadora_pendencias");
    if (!r.ok) {
        $lista.html('<li class="text-danger">Não foi possível conferir o que falta configurar.</li>');
        return;
    }
    const p = r.dados;
    $("#conciliadora_prontidao").toggleClass("border-success", p.pronta).toggleClass("border-warning", !p.pronta);
    $("#conciliadora_prontidao_titulo").html(p.pronta
        ? '<i class="fas fa-check-circle text-success mr-1"></i> Pronta para conciliar'
        : '<i class="fas fa-exclamation-triangle text-warning mr-1"></i> O que falta configurar');
    if (p.pronta) {
        $lista.html(`<li>${p.contas_integrando} conta(s) movimento com cartões integrados e com as contas de taxa e antecipação preenchidas.</li>`);
        return;
    }
    $lista.html(p.pendencias.map((x) => {
        const link = x.conta
            ? ` <a href="${base()}/financial/movement_accounts/edit/${x.conta}#conciliadora">Configurar</a>`
            : x.tipo === "cartoes" ? ` <a href="${base()}/financial/movement_accounts">Contas movimento</a>` : "";
        return `<li>${escapar(x.texto)}${link}</li>`;
    }).join(""));
}

export async function iniciarConciliadora(empresaId) {
    empresa = empresaId;
    $("#card_conciliadora").on("input change", ".campo-conciliadora", () => { alterado = true; });
    $("#btn_conciliadora_testar").on("click", testar);
    $("#btn_conciliadora_salvar").on("click", salvar);
    $("#conciliadora_valor_margem").on("blur", function () {
        const v = Number($(this).val().replace(/\./g, "").replace(",", "."));
        if (Number.isFinite(v) && v >= 0) $(this).val(moeda(v));
    });
    window.addEventListener("beforeunload", (e) => {
        if (alterado) { e.preventDefault(); e.returnValue = ""; }
    });
    // Link direto para a aba (ex.: "#integracoes")
    if (location.hash === "#integracoes") $("#tab-integracoes-tab").tab("show");

    const r = await api_requisicao("GET", `/empresa/${empresa}/integracao_conciliadora`);
    if (!r.ok) {
        $("#conciliadora_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return;
    }
    preencher(r.dados);
    carregarProntidao();
}
