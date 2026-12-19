import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";
// Parcelas pela forma de pagamento cadastrada (número de parcelas, intervalo e dias da entrada), as mesmas funções do
// formulário do computador. Antes o celular montava as parcelas pelo texto da descrição ("30/60/90 dias"): forma com
// outra descrição (ex.: "Cartão de crédito em 3x") virava 1 parcela sem vencimento e a gravação era recusada.
import { SetParcelas, CalculaValorParcelas } from "./helper_form_sale.js";

const formaPagamentoModalController = configurarListagemModalMobile({
    modalId: '#modal-forma_pagamento',
    inputId: '#m_busca-forma_pagamento',
    listaId: '#lista-forma_pagamento',
    endpoint: '/forma_pagamento/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código ou descrição...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Descrição:</b> <span>${r.descricao}</span><br>
            ${r.prazo_medio !== undefined ? `<b>Prazo médio:</b> <span>${r.prazo_medio}</span><br>` : ''}
            ${r.acrescimo !== undefined ? `<b>Acréscimo:</b> <span>${r.acrescimo}</span><br>` : ''}
            ${r.desconto !== undefined ? `<b>Desconto:</b> <span>${r.desconto}</span><br>` : ''}
            ${r.desc_maximo !== undefined ? `<b>Desc. máximo:</b> <span>${r.desc_maximo}</span><br>` : ''}
        </li>`,
    onSelectItem: (r) => {
        $("#forma_pagamento_id").val(r.codigo);
        $("#forma_pagamento").text(r.descricao);
        SetParcelas();
    }
});

function GetFormaPagamento() {
    formaPagamentoModalController.abrirModal();
}

export { GetFormaPagamento, CalculaValorParcelas }
