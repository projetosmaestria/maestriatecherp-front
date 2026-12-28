import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { ROTA, mesBr, seloSituacao } from "../utils/listagem.js";
import { opcoesSubregiao } from "../utils/lote.js";

/*
 * Emplacamento (Ver e Editar). Só o acompanhamento é alterado: situação, motivo (obrigatório na venda perdida), sub-região e
 * observações. O resto vem da planilha.
 */

const PERDIDO = "2";
let alterado = false;

function preencher(d) {
    const digitos = (t) => t.replace(/\D/g, "");
    const valores = {
        ...d, mes_texto: mesBr(d.mes), municipio_uf: [d.municipio, d.uf].filter(Boolean).join("/"),
        endereco_completo: [d.endereco, d.bairro, [d.cidade, d.estado].filter(Boolean).join("/"), d.cep && `CEP ${d.cep}`].filter(Boolean).join(" · "),
    };
    $("[data-dado]").each(function () {
        const campo = $(this).data("dado");
        if (campo === "telefones") $(this).html(d.telefones.map((t) => `<a href="tel:${digitos(t)}">${escapar(t)}</a>`).join("<br>") || "—");
        else if (campo === "emails") $(this).html(d.emails.map((e) => `<a href="mailto:${escapar(e)}">${escapar(e)}</a>`).join("<br>") || "—");
        else $(this).text(valores[campo] || "—");
    });
    $("#subtitulo").text([d.produto, d.placa && `placa ${d.placa}`, mesBr(d.mes)].filter(Boolean).join(" · "));
    $("#selos").html(seloSituacao(d));
    // Valor antigo fora da lista (planilhas anteriores): entra como opção para não se perder ao salvar
    if (d.motivo && !$("#motivo option").toArray().some((o) => o.value === d.motivo)) $("#motivo").append(new Option(d.motivo, d.motivo));
    $("#motivo").val(d.motivo);
    $("#subregiao").val(d.subregiao ? String(d.subregiao) : "");
    $("#observacoes").val(d.observacoes);
    $("#situacao").val(String(d.situacao)).trigger("change");
}

const mostrarMotivo = () => $("#grupo_motivo").toggleClass("d-none", $("#situacao").val() !== PERDIDO);

async function salvar(id) {
    $(".is-invalid").removeClass("is-invalid");
    const situacao = $("#situacao").val();
    const corpo = { situacao: Number(situacao), motivo: situacao === PERDIDO ? $("#motivo").val() : "", subregiao: Number($("#subregiao").val()) || 0, observacoes: $("#observacoes").val() };
    if (situacao === PERDIDO && !corpo.motivo) {
        $("#motivo").addClass("is-invalid");
        await Swal.fire({ icon: "warning", title: "Revise os campos", html: '<ul class="text-left mb-0"><li>Informe o motivo da venda perdida.</li></ul>' });
        return $("#motivo").trigger("focus");
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = await api_requisicao("PUT", `/tagliari_planilha/${encodeURIComponent(id)}`, corpo);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o emplacamento");
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    return setTimeout(() => { location.href = `${base()}/${ROTA}/view/${encodeURIComponent(id)}`; }, 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const id = String($(".tela").first().attr("data-id") || "");
        const [opcoes, r] = await Promise.all([api_get("/tagliari_planilha/opcoes").catch(() => null), api_requisicao("GET", `/tagliari_planilha/${encodeURIComponent(id)}`)]);
        if (!r.ok || !r.dados) {
            await avisarErroApi(r, "Emplacamento não disponível");
            location.href = `${base()}/${ROTA}`;
            return;
        }
        $("#motivo").append(((opcoes && opcoes.motivos) || []).map((m) => new Option(m, m)));
        $("#subregiao").append(opcoesSubregiao((opcoes && opcoes.subregioes) || []));
        $("#situacao").on("change", mostrarMotivo);
        $("#motivo").on("change", function () { $(this).removeClass("is-invalid"); });
        preencher(r.dados);
        iniciarHistorico({ tabela: "tagliari_planilha", registroId: r.dados.chassi });
        if (modo === "view") return;
        $("#btn_salvar").on("click", () => salvar(id));
        $("#form-cadastro").on("input change", "select, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
    });
}
