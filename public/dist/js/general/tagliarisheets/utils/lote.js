import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, janela } from "../../../helpers/acoes_registro.js";

/* "Alterar selecionados": situação, motivo e sub-região de vários emplacamentos. Só muda o que for escolhido. */

export const opcoesSubregiao = (lista) => {
    const grupos = new Map();
    lista.forEach((s) => { const g = s.regiao || "Sem região"; grupos.set(g, [...(grupos.get(g) || []), s]); });
    return [...grupos].map(([g, itens]) => `<optgroup label="${escapar(g)}">${itens.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}</option>`).join("")}</optgroup>`).join("");
};

export function alterarLote({ chassis, opcoes, aoConcluir }) {
    const n = chassis.length;
    const $m = janela("Alterar selecionados", `${n} emplacamento${n === 1 ? "" : "s"}`, "modal-md");
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="lote_situacao">Situação</label>
            <select id="lote_situacao" class="form-control"><option value="">Não alterar</option>${opcoes.situacoes.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}</option>`).join("")}</select></div>
        <div class="form-group d-none" id="lote_grupo_motivo"><label for="lote_motivo" class="obrigatorio">Motivo da venda perdida</label>
            <select id="lote_motivo" class="form-control"><option value="">Selecione</option>${opcoes.motivos.map((m) => `<option>${escapar(m)}</option>`).join("")}</select></div>
        <div class="form-group"><label for="lote_subregiao">Sub-região</label>
            <select id="lote_subregiao" class="form-control"><option value="">Não alterar</option><option value="0">Tirar a sub-região</option>${opcoesSubregiao(opcoes.subregioes)}</select></div>
        <p class="ajuda mb-0">As observações de cada emplacamento não mudam.</p>`);
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="lote_gravar"><i class="fas fa-save mr-1"></i> Alterar</button>');
    $m.find("#lote_situacao").on("change", function () { $m.find("#lote_grupo_motivo").toggleClass("d-none", this.value !== "2"); });
    $m.find("#lote_gravar").on("click", async function () {
        const corpo = { chassis };
        const situacao = $m.find("#lote_situacao").val();
        const subregiao = $m.find("#lote_subregiao").val();
        if (situacao !== "") corpo.situacao = Number(situacao);
        if (situacao === "2") corpo.motivo = $m.find("#lote_motivo").val();
        if (subregiao !== "") corpo.subregiao = Number(subregiao);
        if (situacao === "" && subregiao === "") return toastr["warning"]("Escolha a situação ou a sub-região.");
        if (situacao === "2" && !corpo.motivo) { $m.find("#lote_motivo").addClass("is-invalid").trigger("focus"); return toastr["warning"]("Informe o motivo da venda perdida."); }
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", "/tagliari_planilha/lote", corpo);
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível alterar os emplacamentos");
        $m.modal("hide");
        toastr["success"](r.dados.message, "Sucesso");
        return aoConcluir();
    });
}
