import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das regras de comissão marketplace (prévia e tela da regra): ver, alterar, copiar para uma nova e
 * excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    return itensMenu([
        ["Regra", [["ver", "fa-eye", "Ver regra"], ["alterar", "fa-pen", "Alterar"], ["copiar", "fa-copy", "Copiar para uma nova regra"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-rcm", codigo: r.id });
}

/** Exclui a regra. Devolve true quando excluiu. */
export async function excluir(r) {
    const usada = r.uso && r.uso.itens > 0;
    if (usada) {
        await Swal.fire({
            icon: "info", title: "Regra já usada no cálculo",
            html: `A regra <b>${escapar(r.id)} - ${escapar(r.descricao)}</b> já calculou a comissão de ${r.uso.pedidos.toLocaleString("pt-BR")} pedido(s) e não pode ser excluída: as comissões desses pedidos seriam apagadas junto.
                <p class="small text-muted mt-2 mb-0">Para ela deixar de valer, altere a regra e desmarque "Ativa" ou encerre a validade.</p>`,
        });
        return false;
    }
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir a regra de comissão marketplace",
        html: `Excluir definitivamente a regra <b>${escapar(r.id)}</b>${r.descricao ? ` - ${escapar(r.descricao)}` : ""}? As listas de aplicação saem junto.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const resp = await api_requisicao("DELETE", `/regra_comissao_marketplace/${r.id}`);
    if (!resp.ok) {
        avisarErroApi(resp, "Não foi possível excluir");
        return false;
    }
    toastr["success"](resp.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(id) devolve a regra (com o uso, para excluir); aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro, aoConcluir }) {
    $(document).on("click", "[data-acao-rcm]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-rcm");
        const id = String($(this).data("codigo"));
        const ir = (caminho) => { location.href = `${base()}/general/marketplace_commission_rules/${caminho}`; };
        switch (acao) {
            case "ver": return ir(`view/${id}`);
            case "alterar": return ir(`edit/${id}`);
            case "copiar": return ir(`create?copiar=${id}`);
            case "excluir": {
                const r = await registro(id);
                if (r && await excluir(r)) aoConcluir();
                return;
            }
            default:
        }
    });
}
