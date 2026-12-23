import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > Qive (captura de notas fiscais) — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a Qive ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_qive, com "Testar conexão" (consulta uma nota recebida hoje, só leitura).
 * API ID e API KEY nunca voltam da API: em branco, mantêm os atuais. Antes ficava na tela Empresas do desktop.
 */

let empresa = null;
let atual = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.api_id_configurado || !c.api_key_configurada) selo = '<span class="badge badge-warning">Ligada, falta configurar</span>';
    else if (c.homologacao === "S") selo = '<span class="badge badge-warning"><i class="fas fa-flask mr-1"></i>Ligada em homologação</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
    $("#qive_estado").html(selo);
}

function preencher(c) {
    atual = c;
    $("#qive_ativo").prop("checked", c.ativo === "S");
    $("#qive_homologacao").val(c.homologacao).trigger("change");
    [["qive_api_id", c.api_id_configurado, "o API ID atual"], ["qive_api_key", c.api_key_configurada, "a API KEY atual"]].forEach(([id, configurado, nome]) => {
        $(`#${id}`).val("").attr("placeholder", configurado ? "•••••• configurado" : "Não configurado");
        $(`#${id}_ajuda`).text(configurado ? `Em branco, mantém ${nome}.` : "Fornecido pela Qive.");
    });
    estado(c);
    alterado = false;
}

function dadosTela() {
    const dados = { ativo: $("#qive_ativo").is(":checked") ? "S" : "N", homologacao: $("#qive_homologacao").val() };
    [["qive_api_id", "api_id"], ["qive_api_key", "api_key"]].forEach(([id, campo]) => {
        const v = $(`#${id}`).val().trim();
        if (v) dados[campo] = v;
    });
    return dados;
}

/** Mesmas regras da API, todas numa mensagem; foca o primeiro campo pendente. */
function validar(d) {
    const pendencias = [];
    if (d.ativo === "S") {
        if (!d.api_id && !(atual && atual.api_id_configurado)) pendencias.push(["qive_api_id", "Para ligar, informe o API ID"]);
        if (!d.api_key && !(atual && atual.api_key_configurada)) pendencias.push(["qive_api_key", "Para ligar, informe a API KEY"]);
    }
    $("#form_qive .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#qive_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    const $botao = $("#btn_qive_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Consultando a Qive...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_qive/testar`, { homologacao: d.homologacao, api_id: d.api_id, api_key: d.api_key });
    $botao.prop("disabled", false);
    if (!r.ok) {
        $("#qive_resultado_teste").addClass("d-none");
        return avisarErroApi(r, "Não foi possível testar");
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> A Qive aceitou o acesso no ambiente de ${escapar(t.ambiente)}.`
        + (alterado ? "<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>" : ""));
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_qive_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_qive`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr.success("Integração com a Qive salva.");
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#form_qive").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#qive_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a Qive ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "qive");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) {
        return semEmpresa("A Qive não está ativada", "Nenhuma empresa liberada para você tem a Qive ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    }
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A Qive não está ativada para esta empresa",
            `A empresa ${pedida} não tem a Qive ativada ou não está liberada para você. Ative-a na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_qive").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/qive/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/qive/${empresa}`);
    $("#form_qive").removeClass("d-none");

    $("#form_qive").on("input change", ".campo-qive", () => { alterado = true; });
    $("#btn_qive_testar").on("click", testar);
    $("#btn_qive_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (alterado) { e.preventDefault(); e.returnValue = ""; }
    });

    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_qive`);
    if (!c.ok) {
        $("#qive_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
    iniciarHistorico({ tabela: "integracao_qive", registroId: empresa });
}

$(iniciar);
