import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das localidades (grid, prévia e tela): ver, alterar e excluir. Sem a permissão (data-aviso-<ação>
 * na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Localidade", [["ver", "fa-eye", "Ver localidade"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-localidade", codigo: r.id });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(ids, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir localidade(s)",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">A localidade cujo código IBGE está em clientes, fornecedores, empresas, regras de ISS ou subregiões não pode ser excluída, nem o EXTERIOR das notas. Se alguma não puder, nenhuma é excluída.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    Swal.fire({ title: "Conferindo o uso…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("DELETE", `/localidade/${ids.join(",")}`);
    Swal.close();
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhuma localidade foi excluída", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-localidade]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-localidade");
        const id = String($(this).data("codigo"));
        const r = registro(id) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/localities/view/${id}`);
            case "alterar": return url(`general/localities/edit/${id}`);
            case "excluir": if (await excluir([id], `a localidade ${r.nome ? `${r.nome}/${r.uf}` : id}`)) aoConcluir(); return;
            default:
        }
    });
}
