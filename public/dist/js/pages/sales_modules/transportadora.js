import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";

const transportadoraModalController = configurarListagemModalMobile({
    modalId: '#modal-transportadora',
    inputId: '#m_busca-transportadora',
    listaId: '#lista-transportadora',
    endpoint: '/fornecedor/',
    getExtraParams: () => ({
        ativ_empr: 'P',
        ativo: 'S'
    }),
    placeholder: 'Buscar por código, razão social ou fantasia...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Nome:</b> <span>${r.razao_social}</span><br>
            ${r.nome_fantasia && r.razao_social != r.nome_fantasia ? `<b>Apelido:</b> <span>${r.nome_fantasia}</span><br>` : ''}
        </li>`,
    onSelectItem: (r) => {
        $("#transportadora_id").val(r.codigo);
        $("#transportadora").text(`${r.codigo} / ${r.nome_fantasia || r.razao_social}`);
    }
});

function GetTransportadora() {
    transportadoraModalController.abrirModal();
}

export { GetTransportadora }