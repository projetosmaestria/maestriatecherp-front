import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" dos lotes de pedidos (linha da grid, prévia e tela do lote), com o que a situação do lote permite
 * (lote.acoes, vindo da API, como o menu de contexto do desktop): ver, alterar, confirmar pedidos, estornar a
 * confirmação, fechar, reabrir, imprimir e excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o
 * clique mostra o aviso; a API confere de novo.
 */

const pode = (r, acao) => !r.acoes || r.acoes.includes(acao);

export function menuAcoes(r) {
    const lote = [["ver", "fa-eye", "Ver lote"]];
    if (pode(r, "alterar")) lote.push(["alterar", "fa-pen", "Alterar"]);
    const situacao = [];
    if (pode(r, "confirmar")) situacao.push(["confirmar", "fa-check-double", "Confirmar pedidos"]);
    if (pode(r, "estornar")) situacao.push(["estornar", "fa-undo", "Estornar a confirmação"]);
    if (pode(r, "fechar")) situacao.push(["fechar", "fa-lock", "Fechar lote"]);
    if (pode(r, "reabrir")) situacao.push(["reabrir", "fa-lock-open", "Reabrir lote"]);
    const grupos = [["Lote", lote]];
    if (situacao.length) grupos.push(["Situação", situacao]);
    grupos.push(["Imprimir", [["imprimir", "fa-print", "Imprimir o lote"]]]);
    if (pode(r, "excluir")) grupos.push(["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]]);
    return itensMenu(grupos, { atributo: "acao-lote", codigo: r.codigo });
}

const TEXTOS = {
    estornar: {
        titulo: "Estornar a confirmação", botao: "Estornar", cor: "#d33",
        texto: (r) => `Estornar a confirmação do lote ${r.codigo}? As confirmações dos pedidos e os endereços reservados no armazém saem, e o lote volta a "Aberto".`,
    },
    fechar: { titulo: "Fechar o lote", botao: "Fechar", cor: "#375265", texto: (r) => `Fechar o lote ${r.codigo}? Depois de fechado ele não pode ser alterado nem excluído (pode ser reaberto).` },
    reabrir: {
        titulo: "Reabrir o lote", botao: "Reabrir", cor: "#375265",
        texto: (r) => `Reabrir o lote ${r.codigo}?${["EM_SEPARACAO", "SEPARADO"].includes(r.situacao) ? " Como ele estava em separação, a quantidade separada dos produtos dos pedidos do lote volta a zero (menos a dos pedidos já faturados integralmente)." : ""}`,
    },
};

/** Estorna, fecha ou reabre (com confirmação). Devolve true quando mudou. */
export async function mudarSituacao(acao, r) {
    const t = TEXTOS[acao];
    const ok = await Swal.fire({ icon: "question", title: t.titulo, text: t.texto(r), showCancelButton: true, confirmButtonText: t.botao, cancelButtonText: "Voltar", confirmButtonColor: t.cor });
    if (!ok.isConfirmed) return false;
    const resposta = await api_requisicao("POST", `/lote_pedido/${r.codigo}/${acao}`, {});
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível mudar a situação do lote"); return false; }
    toastr["success"](resposta.dados.message, "Sucesso");
    return true;
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir lote(s) de pedidos",
        html: `Excluir definitivamente ${escapar(descricao)}?
            <p class="small text-muted mt-2 mb-0">Os pedidos voltam a ficar sem lote; as confirmações, os volumes separados e os endereços reservados do lote saem junto. Lote fechado não é excluído.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/lote_pedido/${codigos.join(",")}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível excluir"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve o lote; aoConcluir() roda depois de mudar ou excluir;
 * imprimir(r) e confirmar(r) (opcionais) abrem os modais da tela do lote; sem eles, abre a tela do lote.
 */
export function ligarAcoes({ registro = () => null, aoConcluir, imprimir = null, confirmar = null }) {
    $(document).on("click", "[data-acao-lote]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-lote");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || { codigo };
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`general/order_lots/view/${codigo}`);
            case "alterar": return url(`general/order_lots/edit/${codigo}`);
            case "confirmar": return confirmar ? confirmar(r) : url(`general/order_lots/view/${codigo}?acao=confirmar`);
            case "imprimir": return imprimir ? imprimir(r) : url(`general/order_lots/view/${codigo}?acao=imprimir`);
            case "estornar": case "fechar": case "reabrir":
                if (await mudarSituacao(acao, r)) aoConcluir({ acao });
                return;
            case "excluir":
                if (await excluir([codigo], `o lote ${codigo}${r.descricao ? ` - "${r.descricao}"` : ""}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
