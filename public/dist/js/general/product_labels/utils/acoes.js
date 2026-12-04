import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das etiquetas do produto (grid, prévia e tela): ver, alterar e excluir. Sem a permissão
 * (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Etiqueta", [["ver", "fa-eye", "Ver etiqueta"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-etiqueta", codigo: r.id });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(ids, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir etiqueta(s)",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">A etiqueta que está em produtos não pode ser excluída: tire-a dos produtos antes. Se alguma não puder, nenhuma é excluída.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/etiqueta_produto/${ids.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhuma etiqueta foi excluída", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-etiqueta]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-etiqueta");
        const id = String($(this).data("codigo"));
        const r = registro(id) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/product_labels/view/${id}`);
            case "alterar": return url(`general/product_labels/edit/${id}`);
            case "excluir": if (await excluir([id], `a etiqueta ${id}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir(); return;
            default:
        }
    });
}
