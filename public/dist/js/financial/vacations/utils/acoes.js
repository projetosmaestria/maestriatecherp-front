import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do controle de férias (linha da grid, prévia e cadastro), com o que o desktop oferece na consulta:
 * Alterar, Aviso de férias (o "Aviso de férias" do menu de contexto, 204.05), lançar outro período para o colaborador
 * e Excluir. Sem a permissão (data-aviso-<ação> na .tela) o item mostra o aviso "Acesso Negado"; a API confere de novo.
 */

/** HTML dos itens do menu para um lançamento (linha da API). */
export function menuAcoes(r) {
    return itensMenu([
        ["Férias", [
            ["alterar", "fa-pen", "Alterar"],
            ["aviso", "fa-file-pdf", "Aviso de férias (PDF)", { permissao: "relatorios", ...(r.ferias_inicial ? {} : { indisponivel: "O aviso de férias precisa do período de gozo. Altere o lançamento e marque o gozo." }) }],
        ]],
        ["Colaborador", [
            ["novo_periodo", "fa-plus", "Lançar férias para o colaborador", { permissao: "novo" }],
            ["periodos", "fa-filter", "Ver só os períodos do colaborador"],
        ]],
        ["Exclusão", [
            ["excluir", "fa-trash-alt", "Excluir"],
        ]],
    ], { atributo: "acao-ferias", codigo: r.codigo });
}

/** Recusas da API: 409/422 com a lista de motivos. */
export function avisarRecusa(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || itens.length < 2) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `<p class="mb-2">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
    });
}

/** Exclui os lançamentos (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir férias",
        html: `Excluir definitivamente ${escapar(descricao)}? A situação dos períodos aquisitivos afetados é recalculada. Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/ferias/${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhum lançamento foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a linha (para o colaborador); filtrarColaborador(r) aplica o
 * filtro na listagem; aoConcluir({ excluido }) roda depois de gravar (recarregar a grid ou voltar à listagem).
 */
export function ligarAcoes({ registro, filtrarColaborador, aoConcluir }) {
    $(document).on("click", "[data-acao-ferias]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-ferias");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        switch (acao) {
            case "alterar": location.href = `${base()}/financial/vacations/edit/${codigo}`; return;
            case "aviso": window.open(`${base()}/financial/vacations/aviso/${codigo}`, "_blank", "noopener"); return;
            case "novo_periodo": location.href = `${base()}/financial/vacations/create?colaborador=${encodeURIComponent(r.colaborador || "")}`; return;
            case "periodos": if (filtrarColaborador) filtrarColaborador(r); return;
            case "excluir":
                if (await excluir([codigo], `o lançamento ${codigo}${r.colaborador_nome ? ` (${r.colaborador_nome})` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
