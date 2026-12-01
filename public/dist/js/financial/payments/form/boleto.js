import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, seloTitulo, seloForma, avisarErro } from "../../payment_remittance/utils/comum.js";
import { tabelaEnvios } from "../utils/banco.js";

/*
 * Card "Boleto para pagamento pelo banco" do formulário de Pagamentos (editar/visualizar): linha digitável ou código
 * de barras, CPF/CNPJ e nome do beneficiário, gravados à parte em PUT /pagamento_remessa/titulo/:id/boleto (115.03;
 * a API confere os dígitos e devolve avisos quando o valor ou o vencimento diferem do título). Mostra a situação no
 * banco e os envios (GET /pagamento_remessa/titulo/:id). Título já enviado ao banco não troca o boleto (409).
 */

const ENVIADOS = ["RE", "AG"];
const digitos = (t) => String(t || "").replace(/\D/g, "");

function ajudaDigitos() {
    const n = digitos($("#boleto_linha").val()).length;
    const base = "Linha digitável (47 dígitos) ou código de barras (44 dígitos). O sistema confere os dígitos, o valor e o vencimento. Deixe vazio e grave para tirar o boleto.";
    $("#boleto_ajuda").text(n ? `${n} dígito${n === 1 ? "" : "s"}${n === 47 ? " (linha digitável)" : n === 44 ? " (código de barras)" : n === 48 ? " (convênio/concessionária)" : ""}. ${base}` : base);
}

function mostrar(t) {
    $("#boleto_linha").val(t.linha_digitavel || t.codigo_barras || "");
    $("#boleto_doc").val(t.beneficiario_doc || "");
    $("#boleto_nome").val(t.beneficiario_nome || "");
    ajudaDigitos();
    const enviado = ENVIADOS.includes(t.situacao);
    $("#boleto_linha, #boleto_doc, #boleto_nome").prop("disabled", enviado);
    if (!$("#btn_gravar_boleto").is("[data-sem-permissao]")) $("#btn_gravar_boleto").prop("disabled", enviado);
    const partes = [
        t.situacao && t.situacao !== "NE" ? seloTitulo(t.situacao, t.situacao_nome) : '<span class="badge badge-light border"><i class="fas fa-university mr-1"></i>Não enviado ao banco</span>',
        t.forma ? seloForma(t.forma, t.forma_nome) : "",
        t.data_agendada ? `<span class="grid-subtitulo">agendado para ${dataBr(t.data_agendada)}</span>` : "",
        t.boleto_valor ? `<span class="grid-subtitulo">boleto de ${moeda(t.boleto_valor)}${t.boleto_vencimento ? `, vence ${dataBr(t.boleto_vencimento)}` : ""}</span>` : "",
    ].filter(Boolean);
    $("#boleto_situacao").html(partes.join(" ")
        + (t.motivo ? `<div class="w-100 small text-muted">${escapar(t.motivo)}</div>` : "")
        + (enviado ? '<div class="w-100 small text-muted">O título já foi enviado ao banco: para trocar o boleto, cancele o envio em Financeiro &gt; Pagamentos por remessa.</div>' : ""));
    $("#boleto_envios").html(tabelaEnvios(t.envios));
}

async function carregar(id) {
    const r = await api_requisicao("GET", `/pagamento_remessa/titulo/${encodeURIComponent(id)}`);
    if (!r.ok || !r.dados) {
        $("#boleto_envios").html(`<div class="alert alert-light border mb-0 small">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível consultar o boleto e os envios ao banco agora.")}</div>`);
        $("#boleto_situacao").empty();
        return;
    }
    mostrar(r.dados);
}

async function gravar(id) {
    const doc = digitos($("#boleto_doc").val());
    if (doc && ![11, 14].includes(doc.length)) {
        $("#boleto_doc").addClass("is-invalid").trigger("focus");
        return Swal.fire({ icon: "warning", title: "Revise o boleto", text: "O CPF/CNPJ do beneficiário deve ter 11 ou 14 dígitos (ou fique vazio)." });
    }
    $("#boleto_doc").removeClass("is-invalid");
    const linha = String($("#boleto_linha").val() || "").trim();
    if (!linha) {
        const c = await Swal.fire({ icon: "question", title: "Tirar o boleto do título?", text: "Sem boleto, o título vai ao banco por PIX ou TED, com os dados do fornecedor.", showCancelButton: true, confirmButtonText: "Tirar o boleto", cancelButtonText: "Voltar" });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_gravar_boleto").prop("disabled", true);
    const r = await api_requisicao("PUT", `/pagamento_remessa/titulo/${encodeURIComponent(id)}/boleto`, {
        linha, beneficiario_doc: doc, beneficiario_nome: String($("#boleto_nome").val() || "").trim(),
    });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErro(r, "Não foi possível gravar o boleto");
    const avisos = (r.dados && r.dados.avisos) || [];
    $("#boleto_avisos").html(avisos.length ? `<div class="alert alert-warning mb-0 small"><ul class="mb-0 pl-3">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : "");
    toastr[avisos.length ? "warning" : "success"](linha ? "Boleto gravado." : "Boleto retirado do título.");
    $("#secao_historico .historico-lista").empty();
    await carregar(id);
}

/** Liga o card ao título `id` (modos editar e visualizar). */
export function iniciarBoleto(id) {
    if (!$("#card_boleto #boleto_linha").length || !id) return;
    // Os campos do boleto são gravados à parte: não contam como alteração do formulário nem disparam o "Salvar"
    $("#card_boleto").on("input change keydown", (e) => e.stopPropagation());
    $("#boleto_linha").on("input", ajudaDigitos);
    $("#boleto_linha").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#btn_gravar_boleto").trigger("click"); } });
    $("#btn_gravar_boleto").on("click", () => gravar(id));
    carregar(id);
}
