import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da classificação de produtos (grid, prévia e tela): ver, alterar, nova abaixo desta e
 * inativar/reativar (o "Excluir" do desktop só inativa). A API confere as regras de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["reativar", "fa-check", "Reativar"] : ["inativar", "fa-ban", "Inativar"];
    return itensMenu([
        ["Classificação", [["ver", "fa-eye", "Ver classificação"], ["alterar", "fa-pen", "Alterar"], ...(r.ativo === "N" ? [] : [["abaixo", "fa-level-down-alt", "Nova abaixo desta"]])]],
        ["Situação", [situacao]],
    ], { atributo: "acao-classificacao", codigo: r.id });
}

/** Inativa ou reativa (tudo ou nada). Devolve true quando mudou. */
export async function mudarSituacao(ids, descricao, ativo) {
    const inativar = ativo === "N";
    const ok = await Swal.fire({
        icon: "question", title: inativar ? "Inativar classificação(ões)" : "Reativar classificação(ões)",
        html: `${inativar ? "Inativar" : "Reativar"} ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">${inativar
                ? "Só é possível inativar a classificação sem classificações ativas abaixo e sem produtos. Para inativar um ramo, selecione as de baixo junto."
                : "A classificação pai precisa estar ativa. Para reativar um ramo, selecione o pai junto."} Se alguma não puder, nenhuma muda.</p>`,
        showCancelButton: true, confirmButtonText: inativar ? "Inativar" : "Reativar", cancelButtonText: "Voltar", confirmButtonColor: inativar ? "#d33" : "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/classificacao_produto/${inativar ? "inativar" : "reativar"}/${ids.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: r.mensagem, html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, inativar ? "Não foi possível inativar" : "Não foi possível reativar");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de mudar a situação. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-classificacao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-classificacao");
        const id = String($(this).data("codigo"));
        const r = registro(id) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        const descricao = `a classificação ${r.classificacao || id}${r.nome ? ` - ${r.nome}` : ""}`;
        switch (acao) {
            case "ver": return url(`general/product_classifications/view/${id}`);
            case "alterar": return url(`general/product_classifications/edit/${id}`);
            case "abaixo": return url(`general/product_classifications/create?pai=${id}`);
            case "inativar": if (await mudarSituacao([id], descricao, "N")) aoConcluir(); return;
            case "reativar": if (await mudarSituacao([id], descricao, "S")) aoConcluir(); return;
            default:
        }
    });
}
