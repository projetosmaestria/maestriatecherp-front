import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base } from "../../../helpers/acoes_registro.js";
import { API } from "../../sped_contributions/utils/formato.js";

/* Ações dos lançamentos do PIS/COFINS, usadas na listagem e na prévia. A API confere a permissão (383.01). */

export const ROTA = "accounting/sped_contributions_entries";

/** Exclui os lançamentos (todos ou nenhum). Devolve true quando excluiu. */
export async function excluir(codigos) {
    const varios = codigos.length > 1;
    const d = await Swal.fire({
        icon: "warning", title: varios ? `Excluir os ${codigos.length} lançamentos selecionados?` : "Excluir o lançamento?",
        text: "Os próximos arquivos deixam de levar o valor. Os arquivos já gerados não mudam.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `${API}/lancamentos`, { codigos: codigos.map(Number) });
    if (!r.ok) { await avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](escapar(r.dados.message));
    return true;
}

export const itensMenu = (r) => montarItens([["Lançamento", [["alterar", "fa-pen", "Editar"], ["excluir", "fa-trash-alt", "Excluir"]]]], { atributo: "acao-lancamento-pc", codigo: r.codigo });

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve o lançamento. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    $(raiz).on("click", "[data-acao-lancamento-pc]", async function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (!r) return;
        if ($(this).attr("data-acao-lancamento-pc") === "alterar") location.href = `${base()}/${ROTA}/edit/${encodeURIComponent(r.codigo)}`;
        else if (await excluir([r.codigo])) aoConcluir([r.codigo]);
    });
}
