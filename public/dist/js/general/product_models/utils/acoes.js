import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos modelos de produto (grid, prévia e tela): ver, alterar, inativar/reativar e excluir. Sem a
 * permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["reativar", "fa-check", "Reativar"] : ["inativar", "fa-ban", "Inativar"];
    return itensMenu([
        ["Modelo", [["ver", "fa-eye", "Ver modelo"], ["alterar", "fa-pen", "Alterar"], situacao]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-modelo", codigo: r.id });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(ids, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir modelo(s)",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">O modelo que está em produtos não pode ser excluído: inative-o. Se algum não puder, nenhum é excluído.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/modelo_produto/${ids.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhum modelo foi excluído", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Inativa ou reativa. Devolve true quando mudou. */
export async function mudarSituacao(ids, descricao, ativo) {
    const inativar = ativo === "N";
    const ok = await Swal.fire({
        icon: "question", title: inativar ? "Inativar modelo(s)" : "Reativar modelo(s)",
        html: `${inativar ? "Inativar" : "Reativar"} ${escapar(descricao)}?${inativar ? '<p class="small text-muted mt-2 mb-0">Os produtos que já têm o modelo continuam com ele.</p>' : ""}`,
        showCancelButton: true, confirmButtonText: inativar ? "Inativar" : "Reativar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/modelo_produto/${inativar ? "inativar" : "reativar"}/${ids.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível mudar a situação"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de excluir ou mudar a situação. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-modelo]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-modelo");
        const id = String($(this).data("codigo"));
        const r = registro(id) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        const descricao = `o modelo ${id}${r.descricao ? ` - "${r.descricao}"` : ""}`;
        switch (acao) {
            case "ver": return url(`general/product_models/view/${id}`);
            case "alterar": return url(`general/product_models/edit/${id}`);
            case "inativar": if (await mudarSituacao([id], descricao, "N")) aoConcluir(); return;
            case "reativar": if (await mudarSituacao([id], descricao, "S")) aoConcluir(); return;
            case "excluir": if (await excluir([id], descricao)) aoConcluir(); return;
            default:
        }
    });
}
