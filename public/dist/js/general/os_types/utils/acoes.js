import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos tipos de OS (grid, prévia e tela): ver, alterar e excluir. Sem a permissão (data-aviso-<ação>
 * na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Tipo de OS", [["ver", "fa-eye", "Ver tipo de OS"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-tipo-os", codigo: r.codigo });
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir tipo(s) de OS",
        html: `Excluir definitivamente ${escapar(descricao)}? A lista de status sai junto.
            <p class="small text-muted mt-2 mb-0">O tipo já usado em ordens de serviço não pode ser excluído. Se algum não puder, nenhum é excluído.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/tipo_os_cadastro/${codigos.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhum tipo de OS foi excluído", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-tipo-os]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-tipo-os");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/os_types/view/${codigo}`);
            case "alterar": return url(`general/os_types/edit/${codigo}`);
            case "excluir": if (await excluir([codigo], `o tipo de OS ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir(); return;
            default:
        }
    });
}
