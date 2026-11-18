import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos itens da NBS (linha da grid, prévia e tela do item): ver, alterar e excluir. Sem a permissão
 * (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Item", [["ver", "fa-eye", "Ver item"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-item", codigo: r.id });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir item(ns) da NBS",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">Item usado em notas, orçamentos, ordens de faturamento, pré-notas, contratos ou regras de IBS e CBS não é excluído. Os códigos abaixo de um título continuam cadastrados.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/item_servico_nbs/${codigos.join(",")}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-item]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-item");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/nbs_items/view/${codigo}`);
            case "alterar": return url(`general/nbs_items/edit/${codigo}`);
            case "excluir":
                if (await excluir([codigo], `o item ${r.codigo_servico_nbs || codigo}${r.descricao ? ` - "${String(r.descricao).slice(0, 80)}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
