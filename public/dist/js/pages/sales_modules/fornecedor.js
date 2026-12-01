import { GetListSpan } from "./helper.js"
import { api_get } from "../../helpers/api/get.js";

function GetFornecedorId(){
    $('#fornecedor_spin').show()
    api_get('/fornecedor/'+$('#fornecedor_id').val(), { ativo: 'S' }).then(response => {
        $('#fornecedor_spin').hide()
        
        if(response != null){

            $('#fornecedor').text(response.codigo + " / " + response.nome_fantasia);
            $('#fornecedor_p').text('');
            $('#pc_fornecedor').text(response.codigo + " / " + response.nome_fantasia);

            // vendedor
            if(response.vendedor != null){
                $('#vendedor_id').val(response.vendedor.codigo)
                $('#vendedor').text(response.vendedor.nome)
                
                // setor de estoque
                if(response.vendedor.setor_obj != null){
                    $('#setor_id').val(response.vendedor.setor_obj.codigo)
                    $('#setor').text(response.vendedor.setor_obj.nome)
                }
            }

            // tipo de recebimento
            if(response.tipo_recebimento_padrao != null){
                $('.parcelas_tipo_recebimento').val(response.tipo_recebimento_padrao.codigo)
            }

        }else{
            $('#fornecedor_id').val('')
            $('#fornecedor').text('')
            $('#fornecedor_p').text('Fornecedor não encontrado')
        }
    })
}

function ListaFornecedores(params = {}) {
    const defaultParams = { 
        texto: $('#m_busca-fornecedores').val(),
        ativo: 'S'
    };
    
    const params_get = {...defaultParams, ...params};

    api_get('/fornecedor/', params_get).then(response => {
        let html = '';
        response.data.forEach(r => {
            html += `
            <li class="list-group-item d-flex justify-content-between align-items-start" >
                <div class="ms-2 me-auto" data-id="${r.codigo}">
                    <div class="fw-bold">${r.razao_social} <small class="text-muted">#${r.codigo}</small></div>
                    <div class="fornecedor-info">
                        <span class="badge bg-${r.tipo=='J'?'info':'primary'}">${r.tipo=='J'?'CNPJ':'CPF'}: ${r.cnpj}</span>
                        ${r.razao_social != r.nome_fantasia ? `<div class="text-muted"><small>Nome Fantasia: ${r.nome_fantasia}</small></div>` : ''}
                        <div class="text-muted"><small>Cadastro: ${r.data_cadastro.split('-').reverse().join('/')}</small></div>
                    </div>
                </div>
                <button type="button" class="btn btn-sm btn-warning btn-edit-fornecedor" 
                        data-id="${r.codigo}"
                        data-toggle="modal" 
                        data-target="#modal-edit_fornecedor"
                        title="Alterar Fornecedor">
                    <i class="fas fa-edit"></i>
                </button>
            </li>`;
        });
        $('#lista-fornecedores').html(html);
    }).catch(error => {
        console.error('Erro ao carregar fornecedores:', error);
    });
}

function GetFornecedorMobile() {
    $("#modal-fornecedor").modal("show");
    
    // Primeiro carrega a lista
    ListaFornecedores();

    // Configura busca
    $('#m_busca-fornecedores').off('keyup').on('keyup', function() {
        ListaFornecedores({texto: $(this).val()});
    });

    $('#lista-fornecedores').off('click', 'li.list-group-item').on('click', 'li.list-group-item', function(e) {
        if ($(e.target).closest('.btn-edit-fornecedor').length) {
            return;
        }
        
        const $div = $(this).find('div[data-id]');
        const codigo = $div.data('id');
        
        if (!codigo) {
            console.error('ID do fornecedor não encontrado');
            return;
        }

        // Buscar as informações do fornecedor selecionado
        const nomeFantasia = $(this).find('.fw-bold').contents().first().text().trim();
        const cnpj = $(this).find('.badge').text().replace('CNPJ: ', '').replace('CPF: ', '');
        const razaoSocial = nomeFantasia.replace(`#${codigo}`, '').trim();
        
        // Definir o que será exibido - ajuste conforme necessidade
        const textoExibicao = `${codigo} / ${razaoSocial}`;
        
        // Preencher os campos
        $("#fornecedor_id").val(codigo);
        $("#fornecedor").text(textoExibicao);
        
        // Fechar modal
        $("#modal-fornecedor").modal("hide");
        
        // Atualizar outras informações se necessário
        GetFornecedorId();
    });
}

function initFornecedorMobile() {
    $(document).off('click', '.btn-open-fornecedores').on('click', '.btn-open-fornecedores', GetFornecedorMobile);
}

$(document).ready(function() {
    initFornecedorMobile();
});

export { GetFornecedorMobile }