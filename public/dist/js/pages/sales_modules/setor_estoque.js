import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

function GetSetorEstoqueId(){
    let rawId = $('#setor_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    if (rawId.length > 1 && /[^a-zA-Z0-9\s]$/.test(rawId)) {
        rawId = rawId.slice(0, -1).trim();
    }

    $('#setor_spin').show();
    api_get('/setor/' + encodeURIComponent(rawId), { ativo: 'S' }).then(response => {
        $('#setor_spin').hide();
        
        if (response != null && response.codigo) {
            $('#setor_id').val(response.codigo);
            $('#setor').text(response.codigo + " / " + response.nome);
            $('#setor_p').text('');
        } else {
            $('#setor_id').val('');
            $('#setor').text('');
            $('#setor_p').text('Setor não encontrado');
        }
    }).catch(err => {
        $('#setor_spin').hide();
        $('#setor_id').val('');
        $('#setor').text('');
        $('#setor_p').text('Setor não encontrado');
    });
}

const setorModalController = configurarListagemModalMobile({
    modalId: '#modal-setEstoque',
    inputId: '#m_busca-setor_estoque',
    listaId: '#lista-setor_estoque',
    endpoint: '/setor/',
    getExtraParams: () => ({
        vendedor: $('#vendedor_id').val(),
        ativo: 'S',
        filial: $("#filial_id").val()
    }),
    placeholder: 'Buscar por código ou nome do setor...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Setor:</b> <span>${r.nome}</span><br>
        </li>`,
    onSelectItem: (r) => {
        $("#setor_id").val(r.codigo);
        $("#setor").text(r.nome);
    }
});

function GetSetorEstoqueMobile() {
    $( "#modal-setEstoque .modal-title" ).html( "Setor Estoque" );
    setorModalController.abrirModal();
}

export { GetSetorEstoqueId, GetSetorEstoqueMobile }