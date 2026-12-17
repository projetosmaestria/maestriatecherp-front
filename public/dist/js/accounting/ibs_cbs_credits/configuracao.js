import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/* Créditos de CBS/IBS > Credencial da Receita (1052.06), por raiz de CNPJ. O ClientSecret nunca volta para a tela. */

let atual = null;
let alterado = false;
const formatarBase = (b) => b.replace(/^(\d{2})(\d{3})(\d{3})$/, "$1.$2.$3");

function preencher(b) {
    atual = b;
    $("#base").val(b.base);
    $("#filiais_base").text(b.filiais.length > 1 ? `Vale para as filiais: ${b.filiais.map((f) => `${String(f.filial).padStart(2, "0")} - ${f.nome}`).join(", ")}.` : "");
    $("#client_id, #client_secret").val("");
    $("#ambiente").val(b.ambiente);
    $("#agendado").prop("checked", b.agendado);
    $("#btnRemover").toggleClass("d-none", !b.possui_credencial);
    $("#situacao_credencial").html(b.possui_credencial
        ? `<span class="badge badge-success">Credencial gravada</span> <span class="small text-muted">ClientId com final ${escapar(b.client_id_final)}${b.credencial_em ? ` · ${dataBr(b.credencial_em)}` : ""}${b.credencial_por ? ` · ${escapar(b.credencial_por)}` : ""}. Preencha os campos só para trocar.</span>`
        : '<span class="badge badge-light border">Sem credencial</span>');
    $("label[for=client_id], label[for=client_secret]").toggleClass("obrigatorio", !b.possui_credencial);
    alterado = false;
}

const confirmar = (titulo, texto, botao) => Swal.fire({ icon: "warning", title: titulo, text: texto, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" }).then((r) => r.isConfirmed);

async function salvar() {
    const d = { client_id: $("#client_id").val().trim(), client_secret: $("#client_secret").val().trim(), ambiente: $("#ambiente").val(), agendado: $("#agendado").is(":checked") };
    const pendentes = [];
    const exigir = !atual.possui_credencial && d.agendado;
    if (!d.client_id && (d.client_secret || exigir)) pendentes.push(["#client_id", "ClientId"]);
    if (!d.client_secret && (d.client_id || exigir)) pendentes.push(["#client_secret", "ClientSecret"]);
    if (pendentes.length) {
        await Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map(([, t]) => `<li>${t}</li>`).join("")}</ul>` });
        $(pendentes[0][0]).trigger("focus");
        return;
    }
    if (d.ambiente !== atual.ambiente && !await confirmar("Trocar o ambiente?", "Os créditos da CBS já recebidos são apagados da tela. As notas e o arquivo do IBS continuam.", "Trocar")) return;
    const r = await api_requisicao("PUT", `/credito_ibscbs/configuracoes/${atual.base}`, d);
    if (!r.ok) { avisarErroApi(r, "Não foi possível salvar"); return; }
    toastr["success"](r.dados.message);
    preencher(r.dados);
}

async function remover() {
    if (!await confirmar("Remover a credencial?", "A busca na Receita para até uma nova credencial ser gravada. Os créditos já recebidos continuam na tela.", "Remover")) return;
    const r = await api_requisicao("DELETE", `/credito_ibscbs/configuracoes/${atual.base}/credencial`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível remover"); return; }
    toastr["success"](r.dados.message);
    preencher(r.dados);
}

$(async function () {
    const r = await api_requisicao("GET", "/credito_ibscbs/configuracoes");
    const avisar = (texto) => $("#aviso_servidor").removeClass("d-none").text(texto);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar a configuração"); return; }
    const bases = r.dados.bases;
    if (!bases.length) { avisar("Nenhuma empresa com CNPJ liberada para você."); return; }
    const pedida = String($("#tela_configuracao").data("base") || "").padStart(8, "0");
    const escolhida = bases.find((b) => b.base === pedida);
    if (!escolhida) { location.replace(`${base()}/accounting/ibs_cbs_credits/configuracao?base=${bases[0].base}`); return; }
    const avisos = [];
    if (!r.dados.liberado) avisos.push("A busca na Receita está desligada neste servidor. Fale com o suporte da MaestriaTech para liberar.");
    if (!r.dados.cifra) avisos.push("O servidor está sem a chave que protege a credencial. Fale com o suporte da MaestriaTech antes de gravar.");
    if (r.dados.liberado && !r.dados.agendado) avisos.push("A rotina diária está desligada neste servidor. A busca manual funciona.");
    if (avisos.length) avisar(avisos.join(" "));
    $("#base").html(bases.map((b) => `<option value="${b.base}">${escapar(`${formatarBase(b.base)} - ${b.nome}`)}</option>`).join(""));
    preencher(escolhida);
    $("#form_configuracao").removeClass("d-none");
    iniciarHistorico({ tabela: "credito_ibscbs_configuracao", registroId: escolhida.base });

    $("#base").on("change", function () { alterado = false; location.href = `${base()}/accounting/ibs_cbs_credits/configuracao?base=${$(this).val()}`; });
    $("#form_configuracao").on("input change", "#client_id, #client_secret, #ambiente, #agendado", () => { alterado = true; });
    $("#btnSalvar").on("click", salvar);
    $("#btnRemover").on("click", remover);
    $(window).on("beforeunload", (e) => { if (alterado) { e.preventDefault(); return ""; } return undefined; });
});
