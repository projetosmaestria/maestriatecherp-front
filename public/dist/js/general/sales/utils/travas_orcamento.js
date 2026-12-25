import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { pedirAutorizacaoDesconto } from "./autorizacao_desconto.js";

/*
 * Travas comerciais do orçamento e da OS (API controllers/vendas/pedido_venda_travas.js), as mesmas no formulário do
 * computador e do celular, no "Finalizar" da grid e da visualização e no "Gerar orçamento" do CRM:
 *   gravarComConfirmacoes(enviar, opcoes)   grava; se a API pedir a autorização do desconto ou uma confirmação (cliente
 *                                           bloqueado, orçamento vencido, itens sem estoque, custo zerado, margem, conta corrente do
 *                                           vendedor além do limite), pergunta e grava de novo
 *   conferirClienteEscolhido(cliente, filial)  carteira do vendedor, orçamento vencido e avisos do cliente; false = não pode usar
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lista = (itens) => `<ul class="text-left mb-2">${(itens || []).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>`;

/** Pergunta o que a API pediu para confirmar. Devolve as chaves, null (voltou) ou undefined (a resposta não é esse caso). */
async function pedirConfirmacoes(resposta) {
    const d = resposta && resposta.dados;
    if (!d || resposta.status !== 422 || d.codigo !== "confirmar_travas") return undefined;
    const itens = d.confirmacoes || [];
    const um = itens.length === 1;
    const r = await Swal.fire({
        icon: "warning",
        title: um ? itens[0].titulo : "Confirme para continuar",
        html: itens.map((c) => (um ? "" : `<p class="text-left font-weight-bold mb-1">${esc(c.titulo)}</p>`) + lista(c.motivos)).join("")
            + '<p class="small text-left mb-0">Sua confirmação fica registrada no histórico.</p>',
        showCancelButton: true,
        confirmButtonText: um ? esc(itens[0].texto) : "Confirmar e continuar",
        confirmButtonColor: "#d97706",
        cancelButtonText: "Voltar",
        focusCancel: true,
    });
    return r.isConfirmed ? itens.map((c) => c.chave) : null;
}

/** `enviar(extras)` faz a requisição com os campos a mais no corpo. Devolve a resposta final ou null se o usuário voltou. */
export async function gravarComConfirmacoes(enviar, { filial = 0, orcamento = 0 } = {}) {
    const extras = {};
    let resposta = await enviar(extras);
    // Cada pergunta aparece no máximo uma vez: se a API insistir, a resposta segue para o aviso normal da tela
    let pediuDesconto = false;
    const confirmadas = new Set();
    for (;;) {
        const autorizacao = pediuDesconto ? undefined : await pedirAutorizacaoDesconto(resposta, { filial, orcamento });
        if (autorizacao === null) return null;
        if (autorizacao) {
            pediuDesconto = true;
            extras.autorizacao_desconto = autorizacao;
        } else {
            const pedidas = resposta.dados && Array.isArray(resposta.dados.confirmacoes) ? resposta.dados.confirmacoes.map((c) => c.chave) : [];
            if (!pedidas.some((c) => !confirmadas.has(c))) return resposta;
            const chaves = await pedirConfirmacoes(resposta);
            if (chaves === null) return null;
            if (!chaves) return resposta;
            chaves.forEach((c) => confirmadas.add(c));
            extras.confirmacoes = [...confirmadas];
        }
        resposta = await enviar(extras);
    }
}

export async function conferirClienteEscolhido(cliente, filial) {
    const r = await api_requisicao("GET", `/pedidos_venda/situacao_cliente?cliente=${encodeURIComponent(cliente)}&filial=${encodeURIComponent(filial || "")}&tipo=${encodeURIComponent($("#tipo_venda").val() || "1")}&orcamento=${encodeURIComponent($("#codigo").val() || "")}`, null, { silencioso: true });
    // Falha na consulta não impede a escolha: a API confere de novo ao gravar
    if (!r.ok || !r.dados) return true;
    if (!r.dados.permitido) {
        await Swal.fire({ icon: "error", title: r.dados.titulo || "Cliente de outro vendedor", text: r.dados.message, confirmButtonText: "Entendi", confirmButtonColor: "#758da6" });
        return false;
    }
    if ((r.dados.avisos || []).length) {
        await Swal.fire({
            icon: "warning", title: "Atenção a este cliente", html: `${lista(r.dados.avisos)}<p class="small text-left mb-0">O orçamento pode ser lançado. A venda pode ser bloqueada ao finalizar.</p>`,
            confirmButtonText: "Entendi", confirmButtonColor: "#375265",
        });
    }
    return true;
}
