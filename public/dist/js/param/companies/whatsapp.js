import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Parâmetros > Empresas > aba "Parâmetros Aplicativo" > WhatsApp do faturamento de entrada.
 * Envio da mensagem ao fornecedor (MaestriaTech Chat) quando a nota de entrada é lançada pelo aplicativo,
 * texto com marcadores e pré-visualização, endereço do webhook e estado da integração (o token
 * do MaestriaTech Chat nunca vem da API). Contrato: api/docs/faturamento_app_whatsapp.md (seção 3).
 */

let empresa = null;
let padrao = "";
let temporizadorPrevia = null;

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function estadoXkeychat(x) {
    const xk = x || {};
    let selo;
    let aviso = "";
    if (!xk.configurado) {
        selo = '<span class="badge badge-secondary">MaestriaTech Chat não configurado</span>';
        aviso = "A integração MaestriaTech Chat desta empresa ainda não foi cadastrada (Parâmetros > Integrações > MaestriaTech Chat). Enquanto isso, nenhuma mensagem é enviada.";
    } else if (xk.ativo !== "S") {
        selo = '<span class="badge badge-warning">MaestriaTech Chat inativo</span>';
        aviso = "A integração MaestriaTech Chat desta empresa está inativa. Nenhuma mensagem é enviada até ela ser ativada.";
    } else if (!xk.acesso_configurado) {
        selo = '<span class="badge badge-warning">MaestriaTech Chat sem token</span>';
        aviso = "A integração MaestriaTech Chat está ativa, mas sem o token de acesso. Cadastre o token para as mensagens serem enviadas.";
    } else {
        selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>MaestriaTech Chat ativo · token configurado</span>';
    }
    $("#whatsapp_estado_xkeychat").html(`${selo}${xk.url ? ` <small class="text-muted ml-1">${escapar(xk.url)}</small>` : ""}`);
    $("#whatsapp_aviso_xkeychat").toggleClass("d-none", !aviso).text(aviso);
}

function contar() {
    const n = $("#mensagem_whatsapp_faturamento").val().length;
    $("#whatsapp_contador").text(`${n.toLocaleString("pt-BR")} de 2.000 caracteres`);
}

async function atualizarPrevia() {
    const mensagem = $("#mensagem_whatsapp_faturamento").val();
    if (!empresa) return;
    // Sem o indicador de carregamento da tela: a prévia acompanha a digitação
    const dados = await fetch(`${api_url}/empresa_parametros/${empresa}/whatsapp_previa`, {
        method: "POST", headers, body: JSON.stringify({ mensagem: mensagem || padrao }),
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (dados) {
        $("#whatsapp_previa").text(dados.texto || "");
    } else {
        $("#whatsapp_previa").html('<span class="text-muted">Não foi possível montar a pré-visualização agora.</span>');
    }
}

function agendarPrevia() {
    contar();
    clearTimeout(temporizadorPrevia);
    temporizadorPrevia = setTimeout(atualizarPrevia, 500);
}

function inserirMarcador(marcador) {
    const campo = document.getElementById("mensagem_whatsapp_faturamento");
    const inicio = campo.selectionStart ?? campo.value.length;
    const fim = campo.selectionEnd ?? campo.value.length;
    campo.value = campo.value.slice(0, inicio) + marcador + campo.value.slice(fim);
    campo.focus();
    campo.selectionStart = campo.selectionEnd = inicio + marcador.length;
    agendarPrevia();
}

async function copiar(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch (e) {
        const $campo = $("#whatsapp_webhook_url");
        $campo.trigger("select");
        try { return document.execCommand("copy"); } catch (erro) { return false; }
    }
}

/** Preenche a seção com o retorno de GET /empresa_parametros/:empresa_id. */
export function preencherWhatsapp(params) {
    const p = params || {};
    padrao = p.mensagem_whatsapp_padrao || padrao;
    $("#whatsapp_faturamento_entrada").prop("checked", p.whatsapp_faturamento_entrada === "S");
    $("#mensagem_whatsapp_faturamento").val(p.mensagem_whatsapp_faturamento || padrao);
    $("#whatsapp_webhook_url").val(p.whatsapp_webhook_url || "");
    const marcadores = Array.isArray(p.marcadores_mensagem) ? p.marcadores_mensagem : [];
    $("#whatsapp_marcadores").html(marcadores.map((m) => `<button type="button" class="btn btn-sm btn-light border btn-marcador" data-marcador="${escapar(m)}">${escapar(m)}</button>`).join(""));
    estadoXkeychat(p.xkeychat);
    contar();
    atualizarPrevia();
}

/** Campos da seção para o POST /empresa_parametros (texto igual ao padrão é gravado vazio pela API). */
export function dadosWhatsapp() {
    return {
        whatsapp_faturamento_entrada: $("#whatsapp_faturamento_entrada").is(":checked") ? "S" : "N",
        mensagem_whatsapp_faturamento: $("#mensagem_whatsapp_faturamento").val().trim(),
    };
}

export function iniciarWhatsapp(empresaId) {
    empresa = empresaId;
    $("#mensagem_whatsapp_faturamento").on("input", agendarPrevia);
    $("#whatsapp_marcadores").on("click", ".btn-marcador", function () { inserirMarcador(String($(this).data("marcador"))); });

    $("#btn_whatsapp_restaurar").on("click", async () => {
        const atual = $("#mensagem_whatsapp_faturamento").val().trim();
        if (atual && atual !== padrao.trim()) {
            const confirmacao = await Swal.fire({
                icon: "question", title: "Restaurar o texto padrão?", text: "O texto atual da mensagem será substituído (só é gravado ao salvar os parâmetros).",
                showCancelButton: true, confirmButtonText: "Restaurar", cancelButtonText: "Cancelar",
            });
            if (!confirmacao.isConfirmed) return;
        }
        $("#mensagem_whatsapp_faturamento").val(padrao);
        agendarPrevia();
    });

    $("#btn_whatsapp_copiar").on("click", async function () {
        const url = $("#whatsapp_webhook_url").val();
        if (!url) return;
        if (await copiar(url)) {
            toastr["success"]("Endereço do webhook copiado.");
            $(this).html('<i class="fas fa-check mr-1"></i> Copiado');
            setTimeout(() => $(this).html('<i class="far fa-copy mr-1"></i> Copiar'), 2000);
        } else {
            Swal.fire({ icon: "info", title: "Copie o endereço", html: `<code style="user-select:all;overflow-wrap:anywhere">${escapar(url)}</code>` });
        }
    });

    $("#btn_whatsapp_nova_chave").on("click", async () => {
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: "Gerar um novo endereço?",
            html: "O endereço atual <b>deixa de funcionar na hora</b>: as respostas dos fornecedores só voltam a chegar depois que o novo endereço for colado no MaestriaTech Chat.",
            showCancelButton: true, confirmButtonText: "Gerar novo endereço", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!confirmacao.isConfirmed) return;
        const resultado = await api_requisicao("POST", `/empresa_parametros/${empresa}/whatsapp_chave`, {});
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível gerar o novo endereço");
            return;
        }
        $("#whatsapp_webhook_url").val((resultado.dados && resultado.dados.whatsapp_webhook_url) || "");
        toastr["success"]("Novo endereço gerado. Cole-o no MaestriaTech Chat.");
    });
}
