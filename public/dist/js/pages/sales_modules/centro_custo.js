import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

function GetCentroCustoId(){
    let rawId = $('#centro_custo_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    if (rawId.length > 1 && /[^a-zA-Z0-9\s]$/.test(rawId)) {
        rawId = rawId.slice(0, -1).trim();
    }

    $('#centro_custo_spin').show();
    api_get('/centro_custo/' + encodeURIComponent(rawId), { ativo: 'S' }).then(response => {
        $('#centro_custo_spin').hide();
        
        if (response != null && response.codigo) {
            $('#centro_custo_id').val(response.codigo);
            $('#centro_custo').text(response.nome);
            $('#centro_custo_p').text('');
        } else {
            $('#centro_custo_id').val('');
            $('#centro_custo').text('');
            $('#centro_custo_p').text('Centro de custo não encontrado');
        }
    }).catch(err => {
        $('#centro_custo_spin').hide();
        $('#centro_custo_id').val('');
        $('#centro_custo').text('');
        $('#centro_custo_p').text('Centro de custo não encontrado');
    });
}

const centroCustoModalController = configurarListagemModalMobile({
    modalId: '#modal-centro_custo',
    inputId: '#m_busca-centro_custo',
    listaId: '#lista-centro_custo',
    endpoint: '/centro_custo/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código ou nome...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Desc.:</b> <span>${r.nome}</span>
        </li>`,
    onSelectItem: (r) => {
        $("#centro_custo_id").val(r.codigo);
        $("#centro_custo").text(`${r.codigo} / ${r.nome}`);
    }
});

function GetCentroCustoMobile() {
    centroCustoModalController.abrirModal();
}

export { GetCentroCustoId, GetCentroCustoMobile }