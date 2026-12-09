import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos cenários (linha da grid, prévia e tela do cenário), com o que o desktop oferece na consulta:
 * Alterar, Duplicar cenário, Atualizar contas do plano, exportar a previsão e Excluir. Sem a permissão
 * (data-aviso-<ação> na .tela) o item mostra o aviso "Acesso Negado"; a API confere de novo.
 */

/** HTML dos itens do menu para um cenário (linha da API). */
export function menuAcoes(r) {
    return itensMenu([
        ["Cenário", [
            ["ver", "fa-eye", "Ver cenário e previsão"],
            ["alterar", "fa-pen", "Alterar / lançar a previsão"],
            ["duplicar", "fa-copy", "Duplicar cenário...", { permissao: "novo" }],
        ]],
        ["Previsão", [
            ["atualizar_contas", "fa-sync-alt", "Atualizar contas do plano...", { permissao: "alterar" }],
            ["exportar_previsao", "fa-file-excel", "Exportar a previsão (XLSX)", { permissao: "relatorios" }],
        ]],
        ["Exclusão", [
            ["excluir", "fa-trash-alt", "Excluir"],
        ]],
    ], { atributo: "acao-cenario", codigo: r.codigo });
}

/** Recusas da API: 409/422 com a lista de motivos. */
export function avisarRecusa(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![409, 422].includes(r.status) || itens.length < 2) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning", title: titulo,
        html: `<p class="mb-2">${escapar(r.mensagem)}</p><ul class="text-left small mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

/** Inclui no cenário as contas do plano financeiro que ele ainda não tem. Devolve true quando incluiu alguma. */
export async function atualizarContas(codigo) {
    const ok = await Swal.fire({
        icon: "question", title: "Atualizar contas do plano?",
        html: `Inclui no cenário <b>${escapar(codigo)}</b> as contas ativas e de resultado do plano financeiro cadastradas depois dele, com os valores zerados. Os valores já lançados não mudam.`,
        showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", `/cenario/${codigo}/atualizar_contas`);
    if (!r.ok) { avisarRecusa(r, "Não foi possível atualizar as contas"); return false; }
    toastr[r.dados.incluidas ? "success" : "info"](r.dados.message);
    return !!r.dados.incluidas;
}

/** Exclui os cenários com a previsão (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir cenário(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? A previsão de todos os meses é apagada junto. Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/cenario/${codigos.join(",")}`);
    if (!r.ok) { avisarRecusa(r, "Nenhum cenário foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. aoConcluir({ excluido }) roda depois de gravar (recarregar a grid ou a tela). */
export function ligarAcoes({ aoConcluir }) {
    $(document).on("click", "[data-acao-cenario]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cenario");
        const codigo = String($(this).data("codigo"));
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/scenarios/view/${codigo}`);
            case "alterar": return url(`financial/scenarios/edit/${codigo}`);
            case "duplicar": return url(`financial/scenarios/create?duplicar=${codigo}`);
            case "atualizar_contas": return (await atualizarContas(codigo)) && aoConcluir({});
            case "exportar_previsao": return url(`financial/scenarios/previsao/${codigo}/xlsx`);
            case "excluir":
                if (await excluir([codigo], `o cenário ${codigo}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
