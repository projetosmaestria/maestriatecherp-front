import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das regras de Cofins, PIS/Pasep e CSLL (linha da grid, prévia e tela da regra): ver, alterar, copiar para uma nova
 * (o "Copiar..." do desktop traz os dados de outra regra) e excluir. Sem a permissão (data-aviso-<ação> na .tela) o
 * item aparece e o clique mostra o aviso; a API confere de novo.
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
        icon: "warning", title: "Excluir regra(s) de Cofins, PIS/Pasep e CSLL",
        html: `Excluir definitivamente ${escapar(descricao)}? As listas e as UFs da regra saem junto.
            <p class="small text-muted mt-2 mb-0">Regra já usada em vendas, espelhos de nota, pré-notas ou orçamentos não é excluída: ela fica no histórico das notas.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    // A conferência de uso percorre os itens das vendas e dos orçamentos: pode levar alguns segundos
    Swal.fire({
        title: "Excluindo...", text: "Conferindo se a regra foi usada em vendas, notas ou orçamentos.", allowOutsideClick: false, allowEscapeKey: false,
        showConfirmButton: false, didOpen: () => Swal.showLoading(),
    });
    const r = await api_requisicao("DELETE", `/regra_cofins/${codigos.join(",")}`);
    Swal.close();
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
            case "ver": return url(`general/cofins_rules/view/${codigo}`);
            case "alterar": return url(`general/cofins_rules/edit/${codigo}`);
            case "copiar": return url(`general/cofins_rules/create?copiar=${codigo}`);
            case "excluir":
                if (await excluir([codigo], `a regra ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
