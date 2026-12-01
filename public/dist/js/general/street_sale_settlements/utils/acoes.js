import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Ações do acerto (a lista e o formulário usam as mesmas): finalizar, estornar e excluir, com a confirmação do desktop.
 * Cada uma devolve true quando a API aceitou.
 */

const ACOES = {
    finalizar: { titulo: "Finalizar o acerto", pergunta: "Tem certeza que deseja finalizar o acerto de venda", botao: "Finalizar", metodo: "POST", caminho: (c) => `/acerto_ambulante/${c}/finalizar` },
    estornar: { titulo: "Estornar o acerto", pergunta: "Tem certeza que deseja estornar o acerto de venda", botao: "Estornar", metodo: "POST", caminho: (c) => `/acerto_ambulante/${c}/estornar` },
    excluir: { titulo: "Excluir o acerto", pergunta: "Tem certeza que deseja excluir o acerto de venda", botao: "Excluir", metodo: "DELETE", caminho: (c) => `/acerto_ambulante/${c}`, perigo: true },
};

export async function executarAcao(acao, acerto) {
    const def = ACOES[acao];
    if (!def) return false;
    const ok = await Swal.fire({
        icon: def.perigo ? "warning" : "question", title: def.titulo,
        html: `${def.pergunta} <b>${escapar(acerto.codigo)}</b>${acerto.vendedor_nome ? ` de ${escapar(acerto.vendedor_nome)}` : ""}?`,
        showCancelButton: true, confirmButtonText: def.botao, cancelButtonText: "Voltar", ...(def.perigo ? { confirmButtonColor: "#d33" } : {}),
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao(def.metodo, def.caminho(acerto.codigo));
    if (!r.ok) { avisarErroApi(r, def.titulo); return false; }
    toastr["success"](r.mensagem);
    return true;
}

/** Botões das ações que a situação permite (data-acao-acerto). */
export function botoesAcoes(a, { classe = "btn btn-light border" } = {}) {
    const b = [];
    if (a.acoes.finalizar) b.push(["finalizar", "fa-flag-checkered", "Finalizar"]);
    if (a.acoes.estornar) b.push(["estornar", "fa-undo", "Estornar"]);
    if (a.acoes.excluir) b.push(["excluir", "fa-trash-alt", "Excluir"]);
    return b.map(([acao, icone, texto]) => `<button type="button" class="${classe}" data-acao-acerto="${acao}" data-codigo="${a.codigo}"><i class="fas ${icone} mr-1"></i>${texto}</button>`).join("");
}
