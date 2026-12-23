import { api_requisicao } from "../../helpers/api/requisicao.js";

/*
 * O que os menus de Recebimentos, Cobranças e Pagamentos mostram conforme a empresa (GET /baixa_titulos/recursos):
 *   contabil         módulo Contábil contratado ("Gerar contabilidade")
 *   faturar_parcela  alguma empresa do usuário fatura ao receber a parcela ("Gerar faturamento")
 *   escola           alguma empresa do usuário é escola ("Contrato pedagógico" no lugar de "Contrato de origem")
 * Consultado uma vez por página. As telas esperam recursosProntos() antes de montar a grid; se a consulta falhar, os
 * itens condicionais ficam fora do menu.
 */
const recursos = { contabil: false, faturar_parcela: false, escola: false };
let consulta = null;
export function recursosProntos() {
    if (!consulta) {
        consulta = api_requisicao("GET", "/baixa_titulos/recursos")
            .then((r) => { if (r.ok) Object.assign(recursos, r.dados); }, () => {})
            .then(() => recursos);
    }
    return consulta;
}
export { recursos };
