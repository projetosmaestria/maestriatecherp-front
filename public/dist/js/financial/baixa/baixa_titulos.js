import { abrirBaixaReceber, estornarBaixaReceber } from "./receber.js";
import { abrirBaixaPagar, estornarBaixaPagar } from "./pagar.js";

/*
 * Baixa de títulos pelo Maestria ERP (Recebimentos e Pagamentos), sobre o serviço único da API (GET /baixa_titulos/preparar,
 * POST /baixa_titulos e /baixa_titulos/estorno). Recebimentos (tipo "R") usam a janela de receber.js, com todas as
 * espécies (dinheiro, Pix, cheque, cartão e crédito do cliente), troco, baixa parcial e a mais. Pagamentos (tipo "P")
 * usam a janela de pagar.js, como a "Baixar pagamento" do desktop (data e caixa, juros e multa do tipo de pagamento,
 * lançamentos à parte, conciliar, histórico, agrupamento e recibo).
 *
 *   abrirBaixa({ tipo: "R" | "P", codigos: [..], aoConcluir })
 *   estornarBaixa({ tipo, codigo, documento, aoConcluir })
 */

/** Janela de baixa de um ou mais títulos (a receber "R" ou a pagar "P"). */
export function abrirBaixa({ tipo, codigos, aoConcluir }) {
    return tipo === "R" ? abrirBaixaReceber({ codigos, aoConcluir }) : abrirBaixaPagar({ codigos, aoConcluir });
}

/** Estorno da baixa de um título: ele volta a ficar em aberto e o lançamento sai do caixa ou da conta. */
export function estornarBaixa({ tipo, codigo, documento, aoConcluir }) {
    return tipo === "R" ? estornarBaixaReceber({ codigo, documento, aoConcluir }) : estornarBaixaPagar({ codigo, documento, aoConcluir });
}

/**
 * Liga os botões/itens com data-baixar-titulo="R|P" (data-codigo) e data-estornar-baixa="R|P" (data-codigo,
 * data-documento). Sem a permissão, o item usa data-sem-permissao (aviso do template) e não chega aqui.
 */
export function ligarBaixaTitulos({ aoConcluir } = {}) {
    if (window.__baixaTitulosLigada) return;
    window.__baixaTitulosLigada = true;
    $(document).on("click", "[data-baixar-titulo]", function (e) {
        e.preventDefault();
        abrirBaixa({ tipo: String($(this).data("baixar-titulo")), codigos: [String($(this).data("codigo"))], aoConcluir });
    });
    $(document).on("click", "[data-estornar-baixa]", function (e) {
        e.preventDefault();
        estornarBaixa({ tipo: String($(this).data("estornar-baixa")), codigo: $(this).data("codigo"), documento: $(this).data("documento"), aoConcluir });
    });
}
