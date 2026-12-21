import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Datafrete (cotação de frete) — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a Datafrete ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_datafrete, com "Testar conexão" (simula o frete de uma caixa de 1 kg).
 * O token nunca volta da API: em branco, mantém o atual. Antes ficava no menu Datafrete da tela Empresas do desktop.
 */

let empresa = null;
let atual = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const CARACTERISTICAS = [["datafrete_largura", "largura"], ["datafrete_altura", "altura"], ["datafrete_comprimento", "comprimento"]];

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_configurado || !c.url || !c.largura || !c.altura || !c.comprimento) selo = '<span class="badge badge-warning">Ligada, falta configurar</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
    $("#datafrete_estado").html(selo);
}

function preencher(c) {
    atual = c;
    $("#datafrete_ativo").prop("checked", c.ativo === "S");
    $("#datafrete_url").val(c.url);
    $("#datafrete_token").val("").attr("placeholder", c.acesso_configurado ? "•••••• configurado" : "Não configurado");
    $("#datafrete_token_ajuda").text(c.acesso_configurado ? "Em branco, mantém o token atual." : "Fornecido pela Datafrete.");
    $("#datafrete_sku").val(c.sku);
    $("#datafrete_ordem").val(c.ordem).trigger("change");
    $("#datafrete_unidade").val(c.unidade).trigger("change");
    CARACTERISTICAS.forEach(([id, campo]) => {
        const v = c[campo];
        // Código gravado que não existe mais nas características: aparece para o usuário trocar
        if (v && !$(`#${id} option[value="${v.codigo}"]`).length) $(`#${id}`).append(`<option value="${v.codigo}">${v.codigo} - não encontrada</option>`);
        $(`#${id}`).val(v ? String(v.codigo) : "");
    });
    estado(c);
    alterado = false;
}

function dadosTela() {
    const dados = {
        ativo: $("#datafrete_ativo").is(":checked") ? "S" : "N",
        url: $("#datafrete_url").val().trim(),
        sku: $("#datafrete_sku").val(),
        ordem: $("#datafrete_ordem").val(),
        unidade: $("#datafrete_unidade").val(),
    };
    CARACTERISTICAS.forEach(([id, campo]) => { dados[campo] = $(`#${id}`).val() || ""; });
    const token = $("#datafrete_token").val().trim();
    if (token) dados.token = token;
    return dados;
}

/** Mesmas regras da API, todas numa mensagem; foca o primeiro campo pendente. */
function validar(d) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["datafrete_url", "URL de acesso: use o endereço completo, começando com https://"]);
    if (d.ativo === "S") {
        if (!d.url) pendencias.push(["datafrete_url", "Para ligar, informe a URL de acesso"]);
        if (!d.token && !(atual && atual.acesso_configurado)) pendencias.push(["datafrete_token", "Para ligar, informe o token"]);
        CARACTERISTICAS.forEach(([id, campo]) => { if (!d[campo]) pendencias.push([id, `Para ligar, escolha a característica da ${campo}`]); });
    }
    $("#form_datafrete .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#datafrete_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    const $botao = $("#btn_datafrete_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Simulando um frete na Datafrete...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_datafrete/testar`, { url: d.url, token: d.token, ordem: d.ordem });
    $botao.prop("disabled", false);
    if (!r.ok) {
        $("#datafrete_resultado_teste").addClass("d-none");
        return avisarErroApi(r, "Não foi possível testar");
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const nomes = (t.transportadoras || []).map(escapar).join(", ");
    mostrarResultado(t.opcoes ? "success" : "warning", t.opcoes
        ? `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${t.opcoes} opção(ões) de frete na simulação de uma caixa de 1 kg para o CEP da empresa${nomes ? ` (${nomes})` : ""}.`
        : '<i class="fas fa-exclamation-triangle mr-1"></i> <b>Conectado</b>, mas nenhuma transportadora atendeu a simulação de uma caixa de 1 kg para o CEP da empresa.'
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_datafrete_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_datafrete`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr.success("Integração com a Datafrete salva.");
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#form_datafrete").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#datafrete_sem_empresa").removeClass("d-none");
}

async function carregarCaracteristicas() {
    const r = await api_requisicao("GET", "/datafrete/caracteristicas");
    const lista = r.ok ? (r.dados.data || []) : [];
    const opcoes = '<option value="">Escolha...</option>' + lista.map((c) => `<option value="${c.codigo}">${escapar(c.descricao)} (${c.codigo})</option>`).join("");
    $(".campo-caracteristica").html(opcoes);
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Datafrete ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "datafrete");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) {
        return semEmpresa("A Datafrete não está ativada", "Nenhuma empresa liberada para você tem a Datafrete ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    }
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Datafrete não está ativada para esta empresa",
            `A empresa ${pedida} não tem a Datafrete ativada ou não está liberada para você. Ative-a na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_datafrete").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/datafrete/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/datafrete/${empresa}`);
    $("#form_datafrete").removeClass("d-none");

    $("#form_datafrete").on("input change", ".campo-datafrete", () => { alterado = true; });
    $("#btn_datafrete_testar").on("click", testar);
    $("#btn_datafrete_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (alterado) { e.preventDefault(); e.returnValue = ""; }
    });

    await carregarCaracteristicas();
    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_datafrete`);
    if (!c.ok) {
        $("#datafrete_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    iniciarHistorico({ tabela: "integracao_datafrete", registroId: empresa });
}

$(iniciar);
