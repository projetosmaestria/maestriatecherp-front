import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";
import { configurarListagemModalMobile } from "./helper_modal_paginacao.js";
import { GetSetorEstoqueId } from "./setor_estoque.js";

function GetVendedorId(aplicarPadroes = true) {
    let rawId = $('#vendedor_id').val();
    if (!rawId) return;
    rawId = String(rawId).trim();
    if (rawId.length > 1 && /[^a-zA-Z0-9\s]$/.test(rawId)) {
        rawId = rawId.slice(0, -1).trim();
    }

    $('#vendedor_spin').show();
    api_get('/colaborador/' + encodeURIComponent(rawId), { ativo: 'S' }).then(response => {
        $('#vendedor_spin').hide();

        if (response && response.codigo) {
            $('#vendedor_id').val(response.codigo);
            $('#vendedor').text(response.codigo + " / " + response.nome);
            $('#vendedor_p').text('');

            if (!aplicarPadroes) return;

            // Setor de estoque como o desktop (CadOrcamentos.pas): o do cadastro do vendedor; sem ele, o marcado como
            // padrão nos setores do vendedor; sem nenhum, o Setor do Estoque Padrão Pedidos da empresa (sales_new.js)
            const setores = response.setores || [];
            const doCadastro = Number(response.setor) || 0;
            let setor = doCadastro > 0
                ? (setores.find(s => Number(s.codigo) === doCadastro) || { codigo: doCadastro, nome: '' })
                : setores.filter(s => s.padrao == 'S').pop();
            if (!setor && window.setorPadraoPedidoEmpresa) setor = window.setorPadraoPedidoEmpresa;
            if (setor) {
                $("#setor_id").val(setor.codigo);
                $("#setor").text(setor.codigo + " / " + (setor.nome || ''));
                if (!setor.nome) GetSetorEstoqueId();
            }

            if (response.tipo_pedido != 0 && response.tipo_pedido_model) {
                $("#tipo_pedido_id").val(response.tipo_pedido_model.codigo);
                $("#tipo_pedido").text(response.tipo_pedido_model.tipo);
            }

            if (response.depart != 0 && response.centro_custo_model) {
                $("#centro_custo_id").val(response.centro_custo_model.codigo);
                $("#centro_custo").text(response.centro_custo_model.nome);
            }
        } else {
            $('#vendedor_id').val('');
            $('#vendedor').text('');
            $('#vendedor_p').text('Vendedor não encontrado');
        }
    }).catch(error => {
        $('#vendedor_spin').hide();
        $('#vendedor_id').val('');
        $('#vendedor').text('');
        $('#vendedor_p').text('Vendedor não encontrado');
    });
}

const vendedorModalController = configurarListagemModalMobile({
    modalId: '#modal-vendedor',
    inputId: '#m_busca-vendedores',
    listaId: '#lista-vendedores',
    endpoint: '/colaborador/',
    getExtraParams: () => ({ ativo: 'S' }),
    placeholder: 'Buscar por código, nome ou apelido...',
    renderItem: (r) => `
        <li class="list-group-item list-group-item-action" style="cursor: pointer;">
            <b>Código:</b> <span>${r.codigo}</span><br>
            <b>Nome:</b> <span>${r.nome}</span><br>
            ${r.apelido && r.nome != r.apelido ? `<b>Apelido:</b> <span>${r.apelido}</span><br>` : ''}
            ${r.cidade ? `<b>Cidade:</b> <span>${r.cidade} - ${r.estado || ''}</span><br>` : ''}
            ${r.tipo ? `<b>Tipo:</b> <span>${r.tipo}</span><br>` : ''}
        </li>`,
    onSelectItem: (r) => {
        $("#vendedor_id").val(r.codigo);
        $("#vendedor").text(`${r.codigo} / ${r.nome}`);
        GetVendedorId();
    }
});

function GetVendedorMobile() {
    vendedorModalController.abrirModal();
}

export { GetVendedorId, GetVendedorMobile }