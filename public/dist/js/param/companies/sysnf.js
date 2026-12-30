import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Parâmetros da empresa > aba "Documentos fiscais (SysNF)": conexão com o SysNF (endereço, token do emitente e documentos habilitados),
 * consulta e cadastro do emitente com o certificado A1. Grava na hora, com os botões de cada bloco.
 * API: GET/PUT /sysnf/configuracao/:filial, GET /sysnf/emitentes/:filial e POST /sysnf/emitentes/:filial/cadastrar
 * (só supervisor; api/docs/sysnf/nfse.md). O token do emitente, o certificado e a senha nunca voltam da API (o token da aplicação fica só no .env da API): a tela só sabe se estão cadastrados.
 */

let empresa = null;
let carregada = false;
let ambienteDce = "homologacao"; // o gravado, para confirmar só a troca para produção

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const selo = (cadastrado) => (cadastrado
    ? '<span class="badge badge-success ml-1"><i class="fas fa-check mr-1"></i>cadastrado</span>'
    : '<span class="badge badge-secondary ml-1">não cadastrado</span>');

const mostrarDce = () => $("#sysnf_grupo_dce").toggleClass("d-none", !$("#sysnf_tipo_dce").is(":checked"));

function preencher(c) {
    $("#sysnf_url").val(c.url || "");
    const tipos = Array.isArray(c.tipos) ? c.tipos : [];
    $(".sysnf-tipo").each(function () { $(this).prop("checked", tipos.includes(String($(this).val()))); });
    ambienteDce = c.ambiente_dce === "producao" ? "producao" : "homologacao";
    $("#sysnf_ambiente_dce").val(ambienteDce);
    mostrarDce();
    $("#sysnf_token_estado").html(c.possui_token_aplicacao
        ? '<span class="badge badge-success ml-1"><i class="fas fa-check mr-1"></i>configurado no servidor</span>'
        : '<span class="badge badge-warning ml-1">não configurado no servidor</span>');
    $("#sysnf_token_emitente_estado").html(selo(c.possui_token_emitente));
    $("#sysnf_token_emitente").val("");
    $("#sysnf_url_ajuda").text(c.url ? c.url.replace(/^https?:\/\//, "") : "endereço ainda não informado");
}

async function carregar() {
    const r = await api_requisicao("GET", `/sysnf/configuracao/${empresa}`);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível carregar a configuração do SysNF");
        return;
    }
    carregada = true;
    preencher(r.dados || {});
}

/** Grava só o que mudou: token do emitente vazio mantém o cadastrado; apagar é pelo botão da lixeira. O token da aplicação não passa por aqui (.env da API). */
async function salvar() {
    const url = $("#sysnf_url").val().trim();
    const tipos = $(".sysnf-tipo:checked").map(function () { return String($(this).val()); }).get();
    const corpo = { url, tipos };
    const tokenEmitente = $("#sysnf_token_emitente").val().trim();
    if (tokenEmitente) corpo.token_emitente = tokenEmitente;
    if (tipos.includes("dce")) corpo.ambiente_dce = $("#sysnf_ambiente_dce").val();

    if (!url) {
        const c = await Swal.fire({
            icon: "warning", title: "Desligar o SysNF desta empresa?", text: "Sem o endereço, a empresa deixa de emitir NFS-e, NFC-e, NF-e, CT-e, MDF-e e DC-e pelo SysNF.",
            showCancelButton: true, confirmButtonText: "Desligar", cancelButtonText: "Cancelar",
        });
        if (!c.isConfirmed) return;
    } else if (!tipos.length) {
        const c = await Swal.fire({
            icon: "question", title: "Nenhum documento marcado", text: "Com o endereço informado mas nenhum documento marcado, a empresa não emite nada pelo SysNF. Gravar assim mesmo?",
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar",
        });
        if (!c.isConfirmed) return;
    }

    if (corpo.ambiente_dce === "producao" && ambienteDce !== "producao") {
        const c = await Swal.fire({
            icon: "warning", title: "DC-e em PRODUÇÃO?", text: "As declarações passam a ser registradas na SEFAZ com validade. Para testes use homologação.",
            showCancelButton: true, confirmButtonText: "Usar produção", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!c.isConfirmed) return;
    }

    const r = await api_requisicao("PUT", `/sysnf/configuracao/${empresa}`, corpo);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível gravar a configuração do SysNF");
        return;
    }
    preencher(r.dados || {});
    toastr["success"]("Configuração do SysNF gravada.");
}

async function removerToken(campo, nome) {
    const c = await Swal.fire({
        icon: "warning", title: `Apagar o ${nome}?`, text: "A empresa deixa de conseguir emitir pelo SysNF até um novo token ser cadastrado.",
        showCancelButton: true, confirmButtonText: "Apagar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("PUT", `/sysnf/configuracao/${empresa}`, { [campo]: "" });
    if (!r.ok) {
        await avisarErroApi(r, `Não foi possível apagar o ${nome}`);
        return;
    }
    preencher(r.dados || {});
    toastr["success"](`${nome[0].toUpperCase()}${nome.slice(1)} apagado.`);
}

/** Resposta do SysNF sobre o emitente: mostra o que veio, sem supor o formato. */
function desenharSituacao(d) {
    const linhas = [];
    const ver = (valor) => {
        if (valor === null || valor === undefined || valor === "") return "—";
        if (typeof valor === "boolean") return valor ? "sim" : "não";
        if (typeof valor === "object") return Array.isArray(valor) ? valor.map(ver).join(", ") : Object.entries(valor).map(([k, v]) => `${k}: ${ver(v)}`).join(" · ");
        return String(valor);
    };
    Object.entries(d || {}).forEach(([k, v]) => {
        if (/token|senha|secret/i.test(k)) return;
        linhas.push(`<tr><th class="font-weight-normal text-muted pr-3">${escapar(k.replace(/_/g, " "))}</th><td>${escapar(ver(v))}</td></tr>`);
    });
    $("#sysnf_situacao").removeClass("d-none").html(linhas.length
        ? `<div class="border rounded p-2"><div class="font-weight-bold mb-1"><i class="fas fa-info-circle text-info mr-1"></i>Emitente no SysNF</div><table class="table-sm mb-0">${linhas.join("")}</table></div>`
        : '<div class="alert alert-secondary mb-0">O SysNF não devolveu dados do emitente.</div>');
}

async function consultarSituacao() {
    const r = await api_requisicao("GET", `/sysnf/emitentes/${empresa}`);
    if (!r.ok) {
        $("#sysnf_situacao").addClass("d-none");
        await avisarErroApi(r, "Não foi possível consultar o emitente no SysNF");
        return;
    }
    desenharSituacao(r.dados);
}

function lerArquivoBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).replace(/^data:[^,]*,/, ""));
        leitor.onerror = () => reject(new Error("Não foi possível ler o arquivo do certificado."));
        leitor.readAsDataURL(arquivo);
    });
}

function desenharPassos(passos) {
    if (!Array.isArray(passos) || !passos.length) {
        $("#sysnf_passos").addClass("d-none").empty();
        return;
    }
    $("#sysnf_passos").removeClass("d-none").html(`<ul class="list-unstyled mb-0">${passos.map((p) => `<li class="mb-1">
        <i class="fas ${p.ok ? "fa-check-circle text-success" : "fa-times-circle text-danger"} mr-1"></i><b>${escapar(p.passo)}</b>${p.mensagem ? ` — <span class="text-muted">${escapar(p.mensagem)}</span>` : ""}</li>`).join("")}</ul>`);
}

async function cadastrarEmitente() {
    const arquivo = ($("#sysnf_certificado")[0].files || [])[0];
    const senha = $("#sysnf_senha").val();
    const ambiente = $("#sysnf_ambiente").val();
    const cscId = $("#sysnf_csc_id").val().trim();
    const cscToken = $("#sysnf_csc_token").val().trim();

    const pendencias = [];
    if (!arquivo) pendencias.push("Escolha o arquivo do certificado A1 (.pfx ou .p12).");
    else if (arquivo.size > 200 * 1024) pendencias.push("O arquivo do certificado é maior que o esperado (200 KB). Confira se é o certificado A1.");
    if (!senha) pendencias.push("Informe a senha do certificado.");
    if ((cscId && !cscToken) || (!cscId && cscToken)) pendencias.push("Informe o identificador e o código do CSC juntos (ou deixe os dois em branco).");
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Revise os dados", html: `<ul style="text-align:left;margin:0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }

    let confirmarProducao = false;
    if (ambiente === "producao") {
        const c = await Swal.fire({
            icon: "warning", title: "Cadastrar em PRODUÇÃO?",
            html: "Em produção o SysNF emite <b>documento fiscal real</b>, com valor fiscal. Para testes use homologação.",
            showCancelButton: true, confirmButtonText: "Cadastrar em produção", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!c.isConfirmed) return;
        confirmarProducao = true;
    }

    const corpo = { certificado_base64: await lerArquivoBase64(arquivo), senha, ambiente, confirmar_producao: confirmarProducao };
    if (cscId && cscToken) corpo.csc = { id: cscId, token: cscToken };
    if ($("#sysnf_trocar_token").is(":checked")) corpo.trocar_token = true;

    const r = await api_requisicao("POST", `/sysnf/emitentes/${empresa}/cadastrar`, corpo);
    // O certificado e a senha não ficam na tela depois do envio, com sucesso ou não
    $("#sysnf_certificado").val("");
    $("#sysnf_senha, #sysnf_csc_token").val("");
    $("#sysnf_trocar_token").prop("checked", false);
    desenharPassos(r.dados && r.dados.passos);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível cadastrar o emitente no SysNF");
        return;
    }
    toastr["success"](`Emitente cadastrado no SysNF (${r.dados && r.dados.ambiente ? r.dados.ambiente : ambiente}).`);
    await carregar();
}

export function iniciarSysnf(empresaId) {
    empresa = empresaId;
    $("#btn_sysnf_salvar").on("click", salvar);
    $("#sysnf_tipo_dce").on("change", mostrarDce);
    $("#btn_sysnf_remover_token_emitente").on("click", () => removerToken("token_emitente", "token do emitente"));
    $("#btn_sysnf_situacao").on("click", consultarSituacao);
    $("#btn_sysnf_emitente").on("click", cadastrarEmitente);

    // Carrega ao abrir a aba (só o supervisor lê; os demais recebem o aviso da API) e esconde o "Salvar Parâmetros", que não vale aqui
    $('a[data-toggle="pill"]').on("shown.bs.tab", function (e) {
        const naAba = $(e.target).attr("href") === "#tab-sysnf";
        $("#btnSalvarParametros").toggleClass("d-none", naAba);
        if (naAba && !carregada) carregar();
    });
    // O atalho #tab-sysnf na URL abre a aba pelo código geral de parametros.js (que já cobre #tab-<nome>)
}
