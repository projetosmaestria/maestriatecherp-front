import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * Recalcular rateio (PAGAR.pas, "Recalcular rateio deste pagamento" e "Recalcular 300 rateios dos pagamentos"): o valor
 * de cada linha volta a ser o percentual gravado sobre o valor do título, com os centavos na última linha. Permissão
 * 115.21. O rateio da baixa não muda.
 *
 *   recalcularRateio(titulo, { subtitulo, aoConcluir })   um título: antes e depois, e grava ao confirmar
 *   abrirRateiosDivergentes({ aoConcluir })               lista dos que não batem, para marcar quais corrigir
 * API: GET /contas_pagar/:id/rateios/recalculo, GET /contas_pagar/rateios/divergentes, POST /contas_pagar/rateios/recalcular.
 */

const pct = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
const maiuscula = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
const url = (codigo) => `${base()}/financial/payments/view/${encodeURIComponent(codigo)}`;
const rodape = ($m, id, rotulo) => $m.find(".modal-footer").html(`
    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
    <button type="button" class="btn btn-primary" id="${id}"><i class="fas fa-calculator mr-1"></i><span>${rotulo}</span></button>`);

async function gravar(codigos, $botao, $m, aoConcluir) {
    $botao.prop("disabled", true);
    const r = await api_requisicao("POST", "/contas_pagar/rateios/recalcular", { codigos });
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível recalcular o rateio");
    $m.modal("hide");
    toastr["success"](r.dados.message);
    return aoConcluir();
}

export async function recalcularRateio(t, { subtitulo = "", aoConcluir = () => {} } = {}) {
    const $m = janela("Recalcular rateio", subtitulo, "modal-lg");
    let d;
    try { d = await consultar(`/contas_pagar/${encodeURIComponent(t.codigo)}/rateios/recalculo`); } catch (r) { return falhou($m, r); }
    if (d.motivo) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">Este título ${escapar(d.motivo)}.</div>`);
    const linhas = d.linhas.map((l) => {
        const muda = Math.abs((Number(l.valor) || 0) - l.valor_novo) > 0.004;
        const nomes = [l.plano_nome, l.centro_nome, l.projeto_nome, l.atividade_nome].filter(Boolean).map(escapar);
        return `<tr><td><div class="grid-titulo">${nomes[0] || "Sem plano financeiro"}</div><div class="grid-subtitulo">${nomes.slice(1).join(" · ")}</div></td>
            <td class="text-right grid-numero">${pct(l.percentual)}</td><td class="text-right grid-numero">${moeda(l.valor)}</td>
            <td class="text-right grid-numero ${muda ? "font-weight-bold" : ""}">${moeda(l.valor_novo)}</td></tr>`;
    }).join("");
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Valor do título</small><strong>${moeda(d.titulo.valor)}</strong></div>
            <div class="pd-indicador"><small>Soma do rateio hoje</small><strong>${moeda(d.soma)}</strong></div>
            <div class="pd-indicador"><small>Diferença</small><strong>${moeda(d.diferenca)}</strong></div>
        </div>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-2"><thead><tr><th>Rateio</th><th class="text-right">%</th><th class="text-right">Hoje</th><th class="text-right">Recalculado</th></tr></thead><tbody>${linhas}</tbody></table></div>
        <p class="ajuda mb-0">${d.muda ? `O valor de cada linha passa a ser o percentual sobre o valor do título; os centavos ficam na última linha.${d.titulo.pago ? " O título já está pago: o rateio da baixa não muda." : ""}` : "O rateio já está certo: não há o que recalcular."}</p>`);
    if (!d.muda) return undefined;
    rodape($m, "rr_gravar", "Recalcular rateio");
    $m.on("click", "#rr_gravar", function () { gravar([t.codigo], $(this), $m, aoConcluir); });
    return undefined;
}

export async function abrirRateiosDivergentes({ aoConcluir = () => {} } = {}) {
    const $m = janela("Recalcular rateios", "Títulos em que a soma do rateio não bate com o valor", "modal-xl");
    let d;
    try { d = await consultar("/contas_pagar/rateios/divergentes"); } catch (r) { return falhou($m, r); }
    if (!d.data.length) return $m.find(".modal-body").html('<p class="mb-0"><i class="fas fa-check-circle text-success mr-1"></i>Nenhum título com rateio divergente.</p>');
    const linhas = d.data.map((l) => `<tr>
        <td><input type="checkbox" class="rr-marca" value="${escapar(l.codigo)}" ${l.motivo ? "disabled" : ""} aria-label="Marcar o título ${escapar(l.codigo)}"></td>
        <td><a href="${url(l.codigo)}" target="_blank" rel="noopener">Título ${escapar(l.codigo)}</a>${l.pago ? ' <span class="badge badge-success">Pago</span>' : ""}
            <div class="grid-subtitulo">${[l.documento, l.fornecedor, l.vencimento ? `vence em ${dataBr(l.vencimento)}` : ""].filter(Boolean).map(escapar).join(" · ")}</div>
            <div class="grid-subtitulo d-md-none">Valor ${moeda(l.valor)} · rateio ${moeda(l.soma)}</div>
            ${l.motivo ? `<div class="small text-danger">${escapar(maiuscula(l.motivo))}.</div>` : ""}</td>
        <td class="text-right grid-numero d-none d-md-table-cell">${moeda(l.valor)}</td><td class="text-right grid-numero d-none d-md-table-cell">${moeda(l.soma)}</td>
        <td class="text-right grid-numero">${moeda(l.diferenca)}</td></tr>`).join("");
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">Marque os títulos a corrigir: o valor de cada linha do rateio passa a ser o percentual sobre o valor do título. Títulos agrupados em outro ficam fora da lista.${d.total > d.data.length ? ` Há ${d.total} títulos; aqui estão os ${d.data.length} mais novos. Depois de corrigir, abra de novo para ver os próximos.` : ""}</p>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th style="width:2rem"><input type="checkbox" id="rr_todos" aria-label="Marcar todos"></th>
            <th>Título</th><th class="text-right d-none d-md-table-cell">Valor</th><th class="text-right d-none d-md-table-cell">Soma do rateio</th><th class="text-right">Diferença</th></tr></thead><tbody>${linhas}</tbody></table></div>`);
    rodape($m, "rr_gravar", "Recalcular");
    const marcados = () => $m.find(".rr-marca:checked").map((_, el) => el.value).get();
    const contar = () => {
        const n = marcados().length;
        const possiveis = $m.find(".rr-marca:not(:disabled)").length;
        $m.find("#rr_gravar").prop("disabled", !n).find("span").text(n ? `Recalcular (${n})` : "Recalcular");
        $m.find("#rr_todos").prop({ checked: n > 0 && n === possiveis, indeterminate: n > 0 && n < possiveis, disabled: !possiveis });
    };
    $m.on("change", "#rr_todos", function () { $m.find(".rr-marca:not(:disabled)").prop("checked", $(this).is(":checked")); contar(); });
    $m.on("change", ".rr-marca", contar);
    $m.on("click", "#rr_gravar", async function () {
        const codigos = marcados();
        const c = await Swal.fire({
            icon: "question", title: codigos.length === 1 ? "Recalcular o rateio de 1 título?" : `Recalcular o rateio de ${codigos.length} títulos?`,
            text: "O rateio de cada título é regravado pelos percentuais e a alteração fica no histórico dele.",
            showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (c.isConfirmed) gravar(codigos, $(this), $m, aoConcluir);
    });
    contar();
    return undefined;
}
