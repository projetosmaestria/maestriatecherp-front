import { escapar } from "../../../helpers/acoes_registro.js";
import { abrirAnexosRegistro } from "../../../helpers/anexos_registro.js";

/*
 * Anexos do orçamento, OS, contrato ou pedido (Mais ações > Anexos, da listagem, da prévia e da visualização), nas
 * tabelas do SAX desktop (API /pedidos_venda/:id/anexos). Consultar e baixar: quem vê o registro; incluir e remover:
 * 017.77 (em aberto) ou 019.38 (pedido) — sem ela os botões continuam e o clique mostra o aviso. Quando o tipo de pedido
 * exige anexo para finalizar (OBRIGATORIO_ANEXO_PEDIDO), a janela avisa.
 */

/** Janela dos anexos do registro. aoConcluir() é chamado depois de incluir ou remover (recarrega grid/prévia). */
export function abrirAnexos(codigo, aoConcluir = () => {}) {
    abrirAnexosRegistro({ url: `/pedidos_venda/${encodeURIComponent(codigo)}/anexos`, subtitulo: `Registro ${escapar(codigo)}`, exemplo: "Planta da obra", aoConcluir });
}
