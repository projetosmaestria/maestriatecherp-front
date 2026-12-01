import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Conciliadora (cartões) — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a Conciliadora ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_conciliadora, com "Testar conexão" e o checklist do que falta configurar.
 * Token e senha nunca voltam da API: em branco, mantêm os atuais. Antes ficava na aba Integrações do Parâm. da Empresa.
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
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_configurado || !c.id_empresa) selo = '<span class="badge badge-warning">Ligada, falta configurar</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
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
        if (!d.token && !(atual && atual.acesso_configurado)) pendencias.push(["conciliadora_token", "Para ligar, informe o token"]);
        if (!d.id_empresa) pendencias.push(["conciliadora_id_empresa", "Para ligar, informe o ID da empresa"]);
    }
    $("#form_conciliadora .is-invalid").removeClass("is-invalid");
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
        (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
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
    // Ligar conta como ativada na loja: renova o menu Integrações
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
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

function semEmpresa(titulo, texto) {
    $("#form_conciliadora").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#conciliadora_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Conciliadora ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "conciliadora");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) {
        return semEmpresa("A Conciliadora não está ativada", "Nenhuma empresa liberada para você tem a Conciliadora ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    }
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Conciliadora não está ativada para esta empresa",
            `A empresa ${pedida} não tem a Conciliadora ativada ou não está liberada para você. Ative-a na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_conciliadora").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/conciliadora/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/conciliadora/${empresa}`);
    $("#form_conciliadora").removeClass("d-none");

    $("#form_conciliadora").on("input change", ".campo-conciliadora", () => { alterado = true; });
    $("#btn_conciliadora_testar").on("click", testar);
    $("#btn_conciliadora_salvar").on("click", salvar);
    $("#conciliadora_valor_margem").on("blur", function () {
        const v = Number($(this).val().replace(/\./g, "").replace(",", "."));
        if (Number.isFinite(v) && v >= 0) $(this).val(moeda(v));
    });
    window.addEventListener("beforeunload", (e) => {
        if (alterado) { e.preventDefault(); e.returnValue = ""; }
    });

    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_conciliadora`);
    if (!c.ok) {
        $("#conciliadora_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    carregarProntidao();
    iniciarHistorico({ tabela: "integracao_conciliadora", registroId: empresa });
}

$(iniciar);
