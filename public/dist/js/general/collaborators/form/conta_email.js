import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Cadastros > Colaboradores > Conta de e-mail (editar e visualizar): a conta SMTP própria do colaborador (colunas do
 * desktop em cad_vend) e quem envia os orçamentos e pedidos dele (P padrão da empresa, C conta do colaborador, E conta
 * da empresa). GET/PUT /colaborador/:id/conta_email e POST .../conta_email/testar; quem tem 003.03 ou o próprio
 * colaborador. Gravado depois do PUT do cadastro, só quando algo da seção mudou.
 */

const TEXTOS = ["nome_email", "host_email", "porta_email", "usuario_email", "assinatura_email"];
const CHAVES = ["autenticacao_email", "autenticacao_email_tls"];
const SELECOES = ["envio_email_orcamento", "autenticacao_email_tls_tipo", "tipo_config_email"];

let carregada = false;
let alterada = false;
let podeAlterar = false;

const id = () => $("#id").val();
const campo = (k) => $("#ce_" + k);

function situacao(d) {
    const regra = { P: "segue o padrão da empresa", C: "sempre a conta do colaborador", E: "sempre a conta da empresa" }[d.envio_email_orcamento] || "";
    if (d.completa) return `<span class="badge badge-success">Conta completa</span> <small class="text-muted">${regra}</small>`;
    if (!d.host_email) return `<span class="badge badge-light border">Sem conta própria</span> <small class="text-muted">${regra}</small>`;
    const falta = (d.faltando || []).join(", ");
    return `<span class="badge badge-warning">Incompleta</span> <small class="text-muted">${falta ? `falta: ${$("<span>").text(falta).html()}` : ""}</small>`;
}

function preencher(d) {
    TEXTOS.forEach((k) => campo(k).val(k === "porta_email" ? (Number(d[k]) || "") : (d[k] ?? "")));
    CHAVES.forEach((k) => campo(k).prop("checked", String(d[k] || "").toUpperCase() === "S"));
    SELECOES.forEach((k) => campo(k).val(d[k] ?? ""));
    $("#ce_senha_ajuda").text(d.acesso_configurado ? "Senha configurada (nunca é exibida). Deixe em branco para manter; digite para alterar." : "Nenhuma senha configurada.");
    campo("senha_email").attr("placeholder", d.acesso_configurado ? "••••••••" : "");
    $("#ce_situacao").html(situacao(d));
    if (!d.regra_disponivel) {
        campo("envio_email_orcamento").prop("disabled", true);
        $("#ce_regra_ajuda").text("Escolha indisponível nesta base: falta aplicar o script de atualização do banco (fale com o suporte).");
    }
}

function coletar() {
    const d = {};
    TEXTOS.forEach((k) => (d[k] = String(campo(k).val() ?? "").trim()));
    CHAVES.forEach((k) => (d[k] = campo(k).is(":checked") ? "S" : "N"));
    SELECOES.forEach((k) => { if (!campo(k).prop("disabled")) d[k] = campo(k).val() || ""; });
    if (campo("senha_email").val()) d.senha_email = campo("senha_email").val();
    return d;
}

/** Problemas da seção para a validação do formulário (lista de { campo, texto, secao }). */
export function pendenciasContaEmail() {
    if (!carregada || !alterada) return [];
    const d = coletar();
    const p = [];
    if (d.host_email && !(Number(d.porta_email) > 0)) p.push({ campo: "#ce_porta_email", texto: "Porta do servidor de e-mail", secao: "#secao_conta_email" });
    if (d.porta_email && !/^\d{1,5}$/.test(d.porta_email)) p.push({ campo: "#ce_porta_email", texto: "Porta do e-mail (só números)", secao: "#secao_conta_email" });
    if (d.envio_email_orcamento === "C" && !d.host_email) p.push({ campo: "#ce_host_email", texto: "Servidor de e-mail (a regra pede a conta do colaborador)", secao: "#secao_conta_email" });
    return p;
}

/** Grava a seção (depois do cadastro); devolve true se gravou ou não havia nada a gravar. */
export async function salvarContaEmail() {
    if (!carregada || !alterada || !podeAlterar) return true;
    const r = await api_requisicao("PUT", `/colaborador/${id()}/conta_email`, coletar());
    if (!r.ok) {
        $("#secao_conta_email").collapse("show");
        if (r.status === 422 && r.dados && Array.isArray(r.dados.erros) && r.dados.erros.length) {
            await Swal.fire({ icon: "warning", title: "A conta de e-mail não foi gravada", html: `<p>O cadastro foi salvo. Corrija a conta de e-mail:</p><ul class="text-left mb-0">${r.dados.erros.map((e) => `<li>${$("<span>").text(e).html()}</li>`).join("")}</ul>` });
        } else {
            await avisarErroApi(r, "O cadastro foi salvo, mas a conta de e-mail não foi gravada");
        }
        return false;
    }
    alterada = false;
    return true;
}

async function testar() {
    const escolha = await Swal.fire({
        title: "Testar a conta de e-mail", input: "email", inputLabel: "Mandar o e-mail de teste para", inputValue: $("#email").val() || "",
        validationMessage: "Informe um e-mail válido.", showCancelButton: true, confirmButtonText: "Enviar teste", cancelButtonText: "Voltar",
    });
    if (!escolha.isConfirmed) return;
    const $b = $("#ce_testar").prop("disabled", true);
    toastr["info"]("Enviando o e-mail de teste…");
    const r = await api_requisicao("POST", `/colaborador/${id()}/conta_email/testar`, { ...coletar(), para: escolha.value.trim() });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "O e-mail de teste não foi enviado");
    Swal.fire({ icon: "success", title: "E-mail de teste enviado", text: r.mensagem || "Confira a caixa de entrada (e o spam)." });
}

export async function iniciarContaEmail(modo) {
    if (modo === "create" || !$("#secao_conta_email").length) return;
    const r = await api_requisicao("GET", `/colaborador/${id()}/conta_email`);
    if (!r.ok || !r.dados) {
        $("#secao_conta_email .card-body").html(`<div class="alert alert-warning mb-3">${r.status === 403 ? r.mensagem : "Não foi possível carregar a conta de e-mail."}</div>`);
        return;
    }
    carregada = true;
    podeAlterar = !!r.dados.pode_alterar && modo === "edit";
    preencher(r.dados);
    if (modo === "edit" && !r.dados.pode_alterar) {
        $("#secao_conta_email :input").prop("disabled", true);
        $("#ce_regra_ajuda").text("Só quem tem a permissão Alterar colaboradores (003.03) ou o próprio colaborador altera a conta de e-mail.");
    }
    $("#secao_conta_email").on("input change", ":input", () => (alterada = true));
    $("#ce_testar").on("click", testar);
}
