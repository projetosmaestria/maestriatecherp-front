import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das metas de vendas (linha da grid, prévia e tela da meta): ver, alterar, copiar para uma nova
 * (o "Duplicar" do desktop), o Dashboard de metas (393.06), ativar/inativar e excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e
 * o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["ativar", "fa-toggle-on", "Ativar"] : ["inativar", "fa-toggle-off", "Inativar"];
    return itensMenu([
        ["Meta", [["ver", "fa-eye", "Ver meta"], ["alterar", "fa-pen", "Alterar"], ["copiar", "fa-copy", "Copiar para uma nova meta"]]],
        ["Resultado", [["dashboard", "fa-chart-line", "Dashboard da meta"]]],
        ["Situação", [situacao]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-meta", codigo: r.codigo });
}

/** Ativa ou inativa (tudo ou nada). Devolve true quando alterou. */
export async function alterarSituacao(codigos, ativo) {
    const r = await api_requisicao("PATCH", `/meta_venda/${codigos.join(",")}/situacao`, { ativo });
    if (!r.ok) {
        avisarErroApi(r, ativo === "S" ? "Não foi possível ativar" : "Não foi possível inativar");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir meta(s) de vendas",
        html: `Excluir definitivamente ${escapar(descricao)}? Os vendedores, os departamentos e as transações da meta saem junto.
            <p class="small text-muted mt-2 mb-0">O Dashboard de vendedores deixa de mostrar a meta do período. Para guardá-la sem que valha, inative-a.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/meta_venda/${codigos.join(",")}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir ou mudar a situação. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-meta]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-meta");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/sales_goals/view/${codigo}`);
            case "alterar": return url(`general/sales_goals/edit/${codigo}`);
            case "copiar": return url(`general/sales_goals/create?copiar=${codigo}`);
            case "dashboard": return url(`general/sales_goals/dashboard/${codigo}`);
            case "ativar":
            case "inativar":
                if (await alterarSituacao([codigo], acao === "ativar" ? "S" : "N")) aoConcluir({ situacao: true });
                return;
            case "excluir":
                if (await excluir([codigo], `a meta ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
