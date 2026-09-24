import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

const interPagamentoModalController = configurarListagemModalMobile({
    modalId: '#modal-inter_pagamento',
    inputId: '#m_busca-inter_pagamento',
    listaId: '#lista-inter_pagamento',
    endpoint: '/fornecedor/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código, razão social ou fantasia...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Nome:</b> <span>${r.razao_social}</span><br>
            ${r.nome_fantasia && r.razao_social != r.nome_fantasia ? `<b>Apelido:</b> <span>${r.nome_fantasia}</span><br>` : ''}
            <b>Para consumo:</b> <span>${r.para_consumo == 'S' ? 'Sim' : 'Não'}</span><br>
        </li>`,
    onSelectItem: (r) => {
        $("#intermediador_pagamento_id").val(r.codigo);
        $("#intermediador_pagamento").text(`${r.codigo} / ${r.nome_fantasia || r.razao_social}`);
    }
});

function GetInterPagamento() {
    interPagamentoModalController.abrirModal();
}

export { GetInterPagamento }