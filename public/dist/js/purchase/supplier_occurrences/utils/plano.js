import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Encerrar o plano de ação (pede o resultado) e reabrir a ocorrência: as mesmas janelas no formulário, na grid e na
 * prévia. A permissão (1030.06) é conferida por quem chama e de novo na API. Devolvem true quando a API gravou.
 */

export async function encerrarPlano(id, resultadoAnterior = "") {
    const { value: resultado, isConfirmed } = await Swal.fire({
        icon: "question",
        title: "Encerrar o plano de ação",
        input: "textarea",
        inputLabel: "Resultado",
        inputPlaceholder: "O que foi feito e como ficou (ex.: fornecedor trocou a embalagem; sem reincidência nos últimos recebimentos)",
        inputValue: resultadoAnterior || "",
        inputAttributes: { maxlength: 2000 },
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o resultado para encerrar." : undefined),
        showCancelButton: true, confirmButtonText: "Encerrar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!isConfirmed) return false;
    const r = await api_requisicao("PUT", `/fornecedor_ocorrencia/${encodeURIComponent(id)}/encerrar`, { resultado: String(resultado).trim() });
    if (!r.ok) { avisarErroApi(r, "Não foi possível encerrar"); return false; }
    toastr["success"]("Plano de ação encerrado.", "Sucesso");
    return true;
}

export async function reabrirOcorrencia(id) {
    const c = await Swal.fire({
        icon: "question", title: "Reabrir a ocorrência?", text: "Ela volta a aceitar alterações. O resultado já registrado continua guardado e pode ser revisto no próximo encerramento.",
        showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return false;
    const r = await api_requisicao("PUT", `/fornecedor_ocorrencia/${encodeURIComponent(id)}/reabrir`, {});
    if (!r.ok) { avisarErroApi(r, "Não foi possível reabrir"); return false; }
    toastr["success"]("Ocorrência reaberta.", "Sucesso");
    return true;
}
