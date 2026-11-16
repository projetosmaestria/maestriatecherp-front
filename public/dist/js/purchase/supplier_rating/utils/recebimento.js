import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avaliarPedido } from "../../../helpers/nota_fornecedor.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Ações de um recebimento avaliado (prévia e janela "Recebimentos avaliados" do painel da avaliação de fornecedores):
 *   - Justificar atraso (1029.04, decisão 13): atraso causado pela empresa conta como no prazo; vale para o pedido
 *     inteiro (PUT /avaliacao_fornecedor/pedido/:pedido/justificativa). Também retira a justificativa.
 *   - Notas do pedido (atendimento e conformidade da entrega, de 1 a 5): helpers/nota_fornecedor.js.
 * Sem a permissão o botão aparece e o clique mostra o aviso (data-aviso-justificar da .tela); a API confere de novo.
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let aoAlterar = () => {};

/** Botões da linha do recebimento. */
export function botoesRecebimento(x) {
    const atrasado = x.prevista && Number(x.dias_atraso) > 0;
    const aviso = avisoPermissao("justificar");
    const justificar = atrasado
        ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-af-receb="justificar" data-pedido="${esc(x.pedido)}" data-situacao="${esc(x.atraso_empresa || "N")}"
            data-justificativa="${esc(x.justificativa || "")}"${aviso ? ` data-sem-permissao="${esc(aviso)}"` : ""} title="${x.atraso_empresa === "S" ? "Ver ou retirar a justificativa do atraso" : "Justificar o atraso como causado pela empresa"}">
            <i class="fas fa-user-clock"></i><span class="d-none d-xl-inline ml-1">${x.atraso_empresa === "S" ? "Justificado" : "Justificar"}</span></button>`
        : "";
    const notas = `<button type="button" class="btn btn-sm btn-outline-secondary" data-af-receb="notas" data-pedido="${esc(x.pedido)}" title="Notas de atendimento e da entrega deste pedido">
        <i class="far fa-star"></i><span class="d-none d-xl-inline ml-1">Notas</span></button>`;
    return `<div class="btn-group btn-group-sm text-nowrap">${justificar}${notas}</div>`;
}

async function justificar($b) {
    const pedido = $b.data("pedido");
    const ja = $b.data("situacao") === "S";
    const r = await Swal.fire({
        title: `Atraso do pedido ${esc(pedido)}`,
        html: `<p class="mb-2">Quando o atraso foi causado pela empresa (ex.: doca fechada, pedido alterado depois de enviado, pagamento antecipado atrasado),
                o recebimento passa a contar como no prazo e não penaliza o fornecedor. Vale para todos os itens do pedido e fica no histórico.</p>
            <textarea id="af_justificativa" class="form-control" rows="3" maxlength="255" placeholder="Motivo (pelo menos 10 caracteres)">${esc($b.data("justificativa") || "")}</textarea>`,
        showCancelButton: true,
        showDenyButton: ja,
        confirmButtonText: ja ? "Gravar justificativa" : "Justificar atraso",
        denyButtonText: "Retirar justificativa",
        cancelButtonText: "Voltar",
        focusConfirm: false,
        preConfirm: () => {
            const texto = String($("#af_justificativa").val() || "").trim();
            if (texto.length < 10) { Swal.showValidationMessage("Conte o motivo do atraso (pelo menos 10 caracteres)."); return false; }
            return texto;
        },
    });
    if (!r.isConfirmed && !r.isDenied) return;
    const corpo = r.isDenied ? { atraso_empresa: "N", justificativa: "" } : { atraso_empresa: "S", justificativa: r.value };
    const g = await api_requisicao("PUT", `/avaliacao_fornecedor/pedido/${encodeURIComponent(pedido)}/justificativa`, corpo);
    if (!g.ok) return avisarErroApi(g, "Justificar atraso");
    await Swal.fire({ icon: "success", title: r.isDenied ? "Justificativa retirada" : "Atraso justificado", text: (g.dados && g.dados.message) || "", timer: 3000, showConfirmButton: false });
    aoAlterar();
}

/** Liga os botões (uma vez). aoAtualizar: recarrega a prévia/janela depois de gravar (o recálculo leva alguns segundos). */
export function ligarRecebimentos({ aoAtualizar } = {}) {
    if (aoAtualizar) aoAlterar = aoAtualizar;
    $(document).off("click.afReceb").on("click.afReceb", "[data-af-receb]", async function (e) {
        e.preventDefault();
        const $b = $(this);
        if ($b.attr("data-sem-permissao")) return; // aviso tratado pelo template
        if ($b.data("af-receb") === "justificar") await justificar($b);
        if ($b.data("af-receb") === "notas" && await avaliarPedido($b.data("pedido"))) aoAlterar();
    });
}
