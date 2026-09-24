import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

function GetTipoPedidoId(){
    let rawId = $('#tipo_pedido_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    if (rawId.length > 1 && /[^a-zA-Z0-9\s]$/.test(rawId)) {
        rawId = rawId.slice(0, -1).trim();
    }

    $('#tipo_pedido_spin').show();
    api_get('/tipo_pedido/' + encodeURIComponent(rawId), { ativo: '1' }).then(response => {
        $('#tipo_pedido_spin').hide();
        
        if (response != null && response.codigo) {
            $('#tipo_pedido_id').val(response.codigo);
            $('#tipo_pedido').text(response.codigo + " / " + (response.tipo || response.nome));
            $('#tipo_pedido_p').text('');
        } else {
            $('#tipo_pedido_id').val('');
            $('#tipo_pedido').text('');
            $('#tipo_pedido_p').text('Tipo de pedido não encontrado');
        }
    }).catch(err => {
        $('#tipo_pedido_spin').hide();
        $('#tipo_pedido_id').val('');
        $('#tipo_pedido').text('');
        $('#tipo_pedido_p').text('Tipo de pedido não encontrado');
    });
}

const tipoPedidoModalController = configurarListagemModalMobile({
    modalId: '#modal-tipo_pedido',
    inputId: '#m_busca-tipo_pedido',
    listaId: '#lista-tipo_pedido',
    endpoint: '/tipo_pedido/',
    getExtraParams: () => ({ ativo: '1' }),
    placeholder: 'Buscar por código ou tipo...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Desc.:</b> <span>${r.tipo}</span>
        </li>`,
    onSelectItem: (r) => {
        $("#tipo_pedido_id").val(r.codigo);
        $("#tipo_pedido").text(`${r.codigo} / ${r.tipo}`);
    }
});

function GetTipoPedidoMobile() {
    tipoPedidoModalController.abrirModal();
}

export { GetTipoPedidoId, GetTipoPedidoMobile }