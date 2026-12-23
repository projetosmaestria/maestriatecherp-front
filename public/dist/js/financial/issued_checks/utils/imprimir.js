import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, moeda, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Imprimir cheque (117.08; desktop: ppImprimirchequeClick). Mostra o cheque como vai sair, pelo texto configurado em
 * Contas movimento > Impressão de cheques, e abre o PDF para imprimir na folha. O ajuste em milímetros corrige a posição
 * na impressora deste computador e fica guardado no navegador, por conta.
 */

const chave = (conta) => `cheque_ajuste_${(window.SAX_API && window.SAX_API.empresa) || "unica"}_${conta}`;
function lerAjuste(conta) {
    try { return { topo: 0, esquerda: 0, ...(JSON.parse(localStorage.getItem(chave(conta)) || "null") || {}) }; } catch (e) { return { topo: 0, esquerda: 0 }; }
}

export async function imprimirCheque(codigo) {
    const r = await api_requisicao("GET", `/cheque_emitido/${codigo}/impressao`);
    if (!r.ok && r.dados && r.dados.sem_configuracao) {
        const c = await Swal.fire({
            icon: "info", title: "Impressão não configurada",
            html: `<p>${escapar(r.mensagem)}</p><p class="mb-0">Em Contas movimento, abra a conta e preencha <b>Impressão de cheques</b> com a posição de cada campo na folha.</p>`,
            showCancelButton: true, confirmButtonText: "Abrir a conta", cancelButtonText: "Fechar", confirmButtonColor: "#375265",
        });
        if (c.isConfirmed) location.href = `${base()}/financial/movement_accounts/edit/${encodeURIComponent(r.dados.conta)}#cheque`;
        return;
    }
    if (!r.ok) { avisarErroApi(r, "Imprimir cheque"); return; }
    const d = r.dados;
    const ajuste = lerAjuste(d.conta.codigo);
    const $m = janela("Imprimir cheque", `Cheque nº ${escapar(d.cheque.numero)} · ${escapar(d.conta.nome)}`, "modal-lg");
    const campo = (id, rotulo, valor) => `<div class="form-group col-6 mb-2"><label for="${id}">${rotulo}</label><input type="number" id="${id}" class="form-control" step="0.5" min="-50" max="200" value="${Number(valor) || 0}"></div>`;
    $m.find(".modal-body").html(`
        <p class="mb-2"><b>${moeda(d.cheque.valor)}</b> · ${escapar(d.cheque.favorecido || "sem favorecido")}</p>
        ${d.avisos.map((a) => `<div class="alert alert-warning small py-2 mb-2">${escapar(a)}</div>`).join("")}
        <pre class="border rounded bg-light p-2 small" style="overflow-x:auto;${d.negrito ? "font-weight:bold;" : ""}" aria-label="Cheque como vai ser impresso">${d.linhas.map(escapar).join("\n")}</pre>
        <div class="form-row">${campo("ic_topo", "Descer (mm)", ajuste.topo)}${campo("ic_esquerda", "Para a direita (mm)", ajuste.esquerda)}</div>
        <p class="ajuda mb-0">Imprima primeiro numa folha comum e compare com o cheque. Na janela do navegador, use escala 100% e papel A4. O ajuste fica guardado neste computador, para esta conta; valor negativo sobe ou leva para a esquerda.</p>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="ic_imprimir"><i class="fas fa-print mr-1"></i>Abrir PDF</button>');
    $m.on("click", "#ic_imprimir", () => {
        const novo = { topo: Number($m.find("#ic_topo").val()) || 0, esquerda: Number($m.find("#ic_esquerda").val()) || 0 };
        try { localStorage.setItem(chave(d.conta.codigo), JSON.stringify(novo)); } catch (e) { /* sem armazenamento */ }
        window.open(`${base()}/financial/issued_checks/imprimir/${encodeURIComponent(codigo)}?${new URLSearchParams(novo)}`, "_blank");
    });
}
