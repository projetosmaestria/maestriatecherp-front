import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

let isTabelaProd = false;

const tabelaPrecoModalController = configurarListagemModalMobile({
    modalId: '#modal-tabela_precos',
    inputId: '#m_busca-tabela_precos',
    listaId: '#lista-tabela_precos',
    endpoint: '/tabela_precos/',
    getExtraParams: () => ({
        cliente: $('#cliente_id').val(),
        vendedor: $('#vendedor_id').val(),
        ativo: 'S'
    }),
    placeholder: 'Buscar por código ou descrição...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Desc.:</b> <span>${r.descricao}</span>
        </li>`,
    onSelectItem: (r) => {
        if (isTabelaProd) {
            $("#m_tabela").val(r.codigo);
            $("#tabela_ref").text(r.descricao);
        } else {
            $("#tabela_id").val(r.codigo);
            $("#tabela").text(`${r.codigo} / ${r.descricao}`);
        }
    }
});

function GetTabelaPrecoMobile(prod = false) {
    isTabelaProd = prod;
    tabelaPrecoModalController.abrirModal();
}

export { GetTabelaPrecoMobile }