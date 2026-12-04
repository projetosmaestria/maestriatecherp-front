import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Impressão do orçamento/pedido de compra (PDF para enviar ao fornecedor ou imprimir), como o "Visualizar" da
 * consulta de orçamentos e pedidos de compra do SAX desktop. Usada no "Mais ações" da linha e da prévia, na
 * visualização do orçamento e para os selecionados na grid (até o limite, um orçamento por página).
 * Permissões do desktop: orçamento 027.06 e pedido 028.04 (data-aviso-imprimir / data-aviso-imprimir-pedido da .tela);
 * sem elas o botão continua visível e o clique mostra o aviso. A API confere de novo, registro a registro.
 */

export const LIMITE_IMPRESSAO = 10;

/** Pedido = qualquer situação além de em aberto e reprovado (cancelado só se já tinha data do pedido). */
function ehPedido(o) {
    if (o.tipo) return o.tipo === "pedido";
    if (!o.situacao) return false;
    if (["EA", "RE"].includes(o.situacao)) return false;
    if (o.situacao === "CA") return !!(o.data_pedido && String(o.data_pedido) > "1900");
    return true;
}

function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

/**
 * Pergunta com ou sem preços e abre o PDF em outra aba.
 * registros: [{ codigo, situacao?, data_pedido?, tipo? }] (a situação decide qual permissão conferir antes).
 */
export async function imprimirOrcamentos(registros, { limite = LIMITE_IMPRESSAO } = {}) {
    const lista = (registros || []).filter((r) => r && r.codigo !== undefined && r.codigo !== null && r.codigo !== "");
    if (!lista.length) return;
    if (lista.length > limite) {
        Swal.fire({ icon: "warning", title: "Muitos registros selecionados", html: `A impressão aceita até <b>${limite}</b> registros por vez. Desmarque ${lista.length - limite} e imprima de novo.`, confirmButtonColor: "#06afa8" });
        return;
    }
    const pedidos = lista.filter(ehPedido).length;
    const orcamentos = lista.length - pedidos;
    if ((orcamentos && negado("imprimir")) || (pedidos && negado("imprimir-pedido"))) return;

    const um = lista.length === 1;
    // Parcelas e vencimentos saem só na impressão do pedido; no orçamento, o fornecedor ainda vai propor as condições
    const textoComPrecos = !pedidos
        ? "Unitário, descontos, totais e forma de pagamento (sem parcelas e vencimentos): para registrar a proposta do fornecedor."
        : orcamentos
            ? "Unitário, descontos e totais; nos pedidos, também as parcelas e os vencimentos."
            : "Unitário, descontos, totais, parcelas e vencimentos: para enviar o pedido ou registrar o combinado com o fornecedor.";
    const nome = um ? `${pedidos ? "pedido" : "orçamento"} ${lista[0].codigo}` : `${lista.length} registros (um por página)`;
    const escolha = await Swal.fire({
        icon: "question",
        title: um ? `Imprimir o ${nome}` : "Imprimir os selecionados",
        html: `${um ? "" : `<p class="mb-2">${nome}</p>`}
            <div class="text-left" role="radiogroup" aria-label="Valores na impressão">
                <div class="custom-control custom-radio mb-2">
                    <input type="radio" id="impr_com_precos" name="impr_precos" value="1" class="custom-control-input" checked>
                    <label class="custom-control-label" for="impr_com_precos"><b>Com preços</b><br><small class="text-muted">${textoComPrecos}</small></label>
                </div>
                <div class="custom-control custom-radio">
                    <input type="radio" id="impr_sem_precos" name="impr_precos" value="0" class="custom-control-input">
                    <label class="custom-control-label" for="impr_sem_precos"><b>Sem preços</b><br><small class="text-muted">Só produtos e quantidades, com espaço para o fornecedor preencher: para pedir cotação.</small></label>
                </div>
            </div>`,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-print mr-1"></i> Gerar PDF',
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        focusConfirm: true,
        preConfirm: () => document.querySelector("input[name=impr_precos]:checked")?.value ?? "1",
    });
    if (!escolha.isConfirmed) return;

    const params = new URLSearchParams({ codigos: lista.map((r) => r.codigo).join(","), precos: escolha.value });
    window.open(`${window.base_url || ""}/purchase/purchase_quotes/imprimir?${params}`, "_blank");
}
