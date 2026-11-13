import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos tipos de veículo (linha da grid, prévia e tela do tipo): ver, alterar e excluir. Sem
 * permissão própria, como no desktop.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Tipo", [["ver", "fa-eye", "Ver tipo"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-tipo", codigo: r.codigo });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir tipo(s) de veículo",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">O tipo usado em veículos, previsões de viagem ou cargas de produto não é excluído: troque o tipo nesses cadastros antes.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/tipo_veiculos/${codigos.join(",")}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-tipo]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-tipo");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/vehicle_types/view/${codigo}`);
            case "alterar": return url(`general/vehicle_types/edit/${codigo}`);
            case "excluir":
                if (await excluir([codigo], `o tipo ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
