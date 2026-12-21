import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";
import { faturarOrdem, estornarOrdem, transmitirNotas, notasATransmitir } from "./faturar.js";

/*
 * Menu "Mais ações" das ordens de faturamento (linha da grid e tela da ordem): ver, alterar (só em aberto, como o
 * desktop), faturar / faturar os pendentes, estornar, transmitir as notas, cancelar (no SAX desktop), imprimir e
 * excluir. Sem a permissão (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a API confere de novo
 * (e recusa excluir a ordem que já gerou faturamentos). Faturar/estornar: utils/faturar.js.
 */

const SO_EM_ABERTO = "Só a ordem em aberto pode ser alterada. Faturada ou cancelada, ela fica como está (para mudar, estorne a ordem).";
const CANCELAR_DESKTOP = "O cancelamento da ordem de faturamento continua no SAX desktop (Vendas > Ordens de faturamento > Cancelar).";
const ehRecebimentos = (r) => r.recebimentos === true || r.recebimentos === "S";

export function menuAcoes(r) {
    const ordem = [["ver", "fa-eye", "Ver ordem"], ["alterar", "fa-pen", "Alterar", { indisponivel: r.situacao === "A" ? "" : SO_EM_ABERTO }]];
    const notas = Array.isArray(r.faturamentos) ? r.faturamentos.length : null;
    const faturavel = r.situacao === "A" && !ehRecebimentos(r);
    const faturamento = [
        ["faturar", "fa-file-invoice-dollar", notas ? "Faturar os pendentes" : "Faturar", {
            indisponivel: faturavel ? "" : ehRecebimentos(r) ? "A ordem de recebimentos é faturada no SAX desktop." : "Só a ordem em aberto é faturada.",
        }],
        ["estornar", "fa-undo", "Estornar", { indisponivel: r.situacao === "C" ? "A ordem cancelada não tem o que estornar." : notas === 0 ? "A ordem ainda não gerou notas." : "" }],
    ];
    if (notas !== null) faturamento.push(["transmitir", "fa-paper-plane", "Transmitir as notas", { indisponivel: notasATransmitir(r).length ? "" : "Não há notas da ordem a transmitir (NF-e/NFC-e pendentes)." }]);
    faturamento.push(["cancelar", "fa-ban", "Cancelar", { indisponivel: CANCELAR_DESKTOP }]);
    const grupos = [["Ordem", ordem], ["Faturamento", faturamento], ["Imprimir", [["imprimir", "fa-print", "Visualizar/imprimir"]]]];
    const temFaturamentos = r.permite ? !r.permite.excluir : false;
    grupos.push(["Excluir", [["excluir", "fa-trash-alt", "Excluir", { indisponivel: temFaturamentos ? "A ordem já gerou faturamentos e não pode ser excluída." : "" }]]]);
    return itensMenu(grupos, { atributo: "acao-ordem", codigo: r.codigo });
}

const rotulo = (r) => `a ordem de faturamento ${r.codigo_real ?? r.codigo}${r.empresa_nome ? ` (${r.empresa_nome})` : ""}`;

/** Exclui (com confirmação). Devolve true quando excluiu. */
export async function excluir(r) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir ordem de faturamento",
        html: `Excluir definitivamente ${escapar(rotulo(r))}?
            <p class="small text-muted mt-2 mb-0">Os contratos/pedidos (ou as parcelas) da ordem ficam livres para outra ordem. A ordem que já gerou faturamentos não é excluída.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const resposta = await api_requisicao("DELETE", `/ordem_faturamento/${encodeURIComponent(r.codigo)}`);
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível excluir"); return false; }
    toastr["success"](resposta.dados.message, "Sucesso");
    return true;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a ordem; aoExcluir() roda depois de excluir; imprimir(r)
 * (opcional) abre o modal de impressão da tela da ordem; sem ele, abre a tela da ordem com o modal. aoProcessar() roda
 * quando o faturamento/estorno da ordem termina (para recarregar a tela).
 */
export function ligarAcoes({ registro = () => null, aoExcluir, imprimir = null, aoProcessar = () => {} }) {
    $(document).on("click", "[data-acao-ordem]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-ordem");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || { codigo };
        const ir = (caminho) => { location.href = `${base()}/general/billing_orders/${caminho}`; };
        switch (acao) {
            case "ver": return ir(`view/${encodeURIComponent(codigo)}`);
            case "alterar": return ir(`edit/${encodeURIComponent(codigo)}`);
            case "imprimir": return imprimir ? imprimir(r) : ir(`view/${encodeURIComponent(codigo)}?acao=imprimir`);
            case "faturar": return faturarOrdem(r, { pendentes: Array.isArray(r.faturamentos) && r.faturamentos.length > 0, aoTerminar: aoProcessar });
            case "estornar": return estornarOrdem(r, { aoTerminar: aoProcessar });
            case "transmitir": return transmitirNotas(notasATransmitir(r));
            case "excluir":
                if (await excluir(r)) aoExcluir();
                return;
            default:
        }
    });
}
