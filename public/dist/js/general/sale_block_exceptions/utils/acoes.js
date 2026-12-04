import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" das exceções de bloqueio de vendas (linha da grid, prévia e tela da exceção): ver, alterar, copiar
 * para uma nova (o "Copiar..." do desktop), ativar/inativar e excluir. Sem a permissão (data-aviso-<ação> na .tela) o
 * item aparece e o clique mostra o aviso; a API confere de novo.
 */

export function menuAcoes(r) {
    const situacao = r.ativo === "N" ? ["ativar", "fa-toggle-on", "Ativar"] : ["inativar", "fa-toggle-off", "Inativar"];
    return itensMenu([
        ["Exceção", [["ver", "fa-eye", "Ver exceção"], ["alterar", "fa-pen", "Alterar"], ["copiar", "fa-copy", "Copiar para uma nova exceção"]]],
        ["Situação", [situacao]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-excecao", codigo: r.codigo });
}

/** Ativa ou inativa (tudo ou nada). Devolve true quando alterou. */
export async function alterarSituacao(codigos, ativo) {
    const r = await api_requisicao("PATCH", `/excecao_bloqueio/${codigos.join(",")}/situacao`, { ativo });
    if (!r.ok) {
        avisarErroApi(r, ativo === "S" ? "Não foi possível ativar" : "Não foi possível inativar");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Exclui (tudo ou nada). Exceção já usada em vendas é recusada e a tela oferece inativá-la. Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir exceção(ões) de bloqueio",
        html: `Excluir definitivamente ${escapar(descricao)}? As listas de aplicação saem junto.
            <p class="small text-muted mt-2 mb-0">A exceção já usada em orçamentos ou notas não é excluída: ela fica no histórico. Nesse caso, inative-a.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/excecao_bloqueio/${codigos.join(",")}`);
    if (r.ok) {
        toastr["success"](r.dados.message, "Sucesso");
        return true;
    }
    const emUso = r.status === 409 && r.dados && Array.isArray(r.dados.em_uso) ? r.dados.em_uso : [];
    if (!emUso.length) {
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    const inativar = await Swal.fire({
        icon: "info", title: "Exceção já usada em vendas", text: r.mensagem || r.dados.message,
        showCancelButton: true, confirmButtonText: `Inativar ${emUso.length === 1 ? "a exceção" : `as ${emUso.length} exceções`}`, cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return inativar.isConfirmed ? alterarSituacao(emUso, "N") : false;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir ou mudar a situação. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-excecao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-excecao");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        const descricao = `a exceção ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`;
        switch (acao) {
            case "ver": return url(`general/sale_block_exceptions/view/${codigo}`);
            case "alterar": return url(`general/sale_block_exceptions/edit/${codigo}`);
            case "copiar": return url(`general/sale_block_exceptions/create?copiar=${codigo}`);
            case "ativar":
            case "inativar":
                if (await alterarSituacao([codigo], acao === "ativar" ? "S" : "N")) aoConcluir({ situacao: true });
                return;
            case "excluir":
                if (await excluir([codigo], descricao)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
