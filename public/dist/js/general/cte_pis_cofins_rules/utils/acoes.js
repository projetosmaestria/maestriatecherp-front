import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das regras de PIS/COFINS do CT-e (linha da grid, prévia e tela da regra): ver, alterar, copiar para uma nova e
 * excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Regra", [["ver", "fa-eye", "Ver regra"], ["alterar", "fa-pen", "Alterar"], ["copiar", "fa-copy", "Copiar para uma nova regra"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-regra", codigo: r.codigo });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir regra(s) de PIS/COFINS do CT-e",
        html: `Excluir definitivamente ${escapar(descricao)}? As UFs de fim da regra saem junto.
            <p class="small text-muted mt-2 mb-0">Regra usada em conhecimentos de transporte não é excluída: ela fica no histórico dos conhecimentos.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/regra_pis_cofins_cte/${codigos.join(",")}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-regra]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-regra");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/cte_pis_cofins_rules/view/${codigo}`);
            case "alterar": return url(`general/cte_pis_cofins_rules/edit/${codigo}`);
            case "copiar": return url(`general/cte_pis_cofins_rules/create?copiar=${codigo}`);
            case "excluir":
                if (await excluir([codigo], `a regra ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
