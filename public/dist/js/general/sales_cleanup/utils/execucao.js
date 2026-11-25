import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Execução da limpeza: confirmação (digitando EXCLUIR, porque não há como desfazer) e o envio em lotes de 200 com a
 * barra de progresso e o botão Parar (o desktop tinha o "Parar" e a barra por nota). No fim, o resumo com os
 * excluídos e os recusados com o motivo.
 */

const LOTE = 200;

/** Pede a confirmação. Devolve true para seguir. */
export async function confirmarExclusao({ quantidade, nome, extra = "" }) {
    const r = await Swal.fire({
        icon: "warning", title: `Excluir ${quantidade.toLocaleString("pt-BR")} ${nome}`,
        html: `<p>A exclusão é <b>definitiva</b> e não pode ser desfeita.${extra}</p><p class="mb-1">Para confirmar, digite <b>EXCLUIR</b>:</p>`,
        input: "text", inputAttributes: { autocomplete: "off", "aria-label": "Digite EXCLUIR para confirmar" },
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        preConfirm: (v) => (String(v || "").trim().toUpperCase() === "EXCLUIR" ? true : Swal.showValidationMessage("Digite EXCLUIR para confirmar.")),
    });
    return r.isConfirmed;
}

/** Envia os códigos em lotes; devolve { excluidos, recusados, parou, erro }. */
export async function executarEmLotes({ url, codigos, corpo = {}, titulo }) {
    let parar = false;
    const excluidos = [];
    const recusados = [];
    let erro = null;
    Swal.fire({
        title: titulo, html: '<div class="progress mb-2" style="height:1.2rem"><div class="progress-bar" id="progresso_limpeza" role="progressbar" style="width:0%">0%</div></div><div class="small text-muted" id="texto_limpeza"></div>',
        allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, showCancelButton: true, cancelButtonText: "Parar",
    }).then((r) => { if (r.dismiss === Swal.DismissReason.cancel) parar = true; }); // "Parar": termina o lote em andamento e para
    for (let i = 0; i < codigos.length && !parar; i += LOTE) {
        const lote = codigos.slice(i, i + LOTE);
        $("#texto_limpeza").text(`Registros ${i + 1} a ${i + lote.length} de ${codigos.length}...`);
        const r = await api_requisicao("POST", url, { ...corpo, codigos: lote });
        if (!r.ok) { erro = r.mensagem || "Não foi possível excluir."; break; }
        excluidos.push(...r.dados.excluidos);
        recusados.push(...r.dados.recusados);
        const pct = Math.round(((i + lote.length) / codigos.length) * 100);
        $("#progresso_limpeza").css("width", `${pct}%`).text(`${pct}%`);
    }
    const parou = parar && excluidos.length + recusados.length < codigos.length;
    Swal.close();
    return { excluidos, recusados, parou, erro };
}

/** Mostra o resultado da execução. */
export function mostrarResultado({ excluidos, recusados, parou, erro }, { nome, rotulo = (c) => c }) {
    const lista = recusados.slice(0, 50).map((r) => `<li><b>${escapar(rotulo(r.codigo))}</b>: ${escapar(r.motivos.join("; "))}</li>`).join("");
    return Swal.fire({
        icon: erro ? "error" : recusados.length ? "warning" : "success",
        title: `${excluidos.length.toLocaleString("pt-BR")} ${nome} excluído(s)`,
        html: `${erro ? `<p class="text-danger">${escapar(erro)}</p>` : ""}${parou ? "<p>A exclusão foi parada antes do fim.</p>" : ""}
            ${recusados.length ? `<p class="mb-1">${recusados.length === 1 ? "Um registro não foi excluído" : `${recusados.length} registros não foram excluídos`}:</p><ul class="text-left small" style="max-height:14rem;overflow:auto">${lista}</ul>${recusados.length > 50 ? `<p class="small">e mais ${recusados.length - 50}.</p>` : ""}` : ""}`,
    });
}
