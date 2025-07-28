import { api_post } from "../../helpers/api/post.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { GetListSpan } from "../../pages/sales_modules/helper.js"

// Variável global para empresas
let empresas = [];

async function carregarEmpresas() {
  try {
    const response = await api_get('/empresa/', { situacao: 'A' });
    empresas = response.data || [];
    
    const select = $('#empresa_select');
    select.empty();
    
    if (empresas.length > 0) {
      select.append('<option value="">Selecione uma empresa</option>');
      
      empresas.forEach(empresa => {
        select.append(`<option value="${empresa.codigo}">${empresa.codigo} / ${empresa.nome_fantasia}</option>`);
      });
    } else {
      select.append('<option value="">Nenhuma empresa encontrada</option>');
    }
  } catch (error) {
    console.error('Erro ao carregar empresas:', error);
    $('#empresa_select').html('<option value="">Erro ao carregar empresas</option>');
  }
}

function GetSetorEstoqueId(){
    $('#setor_spin').show();
    api_get('/setor/'+$('#setor_id').val(), { ativo: 'S' }).then(response => {
        $('#setor_spin').hide();
        
        if(response != null){
            $('#setor').text(response.codigo + " / " + response.nome);
            $('#setor_p').text('');
        }else{
            $('#setor_id').val('');
            $('#setor').text('');
            $('#setor_p').text('Setor não encontrado');
        }
    });
}

function ListaEstoque(filialId = ''){
    var params_get = { 
        texto: $('#m_busca-setor_estoque').val(),
        ativo: 'S'
    };

    // Adiciona filial aos parâmetros se foi especificada
    if(filialId) {
        params_get.filial = filialId;
    }

    api_get('/setor/', params_get).then(response => {
        let html = '';
        if(response.data && response.data.length > 0) {
            response.data.map(r => {
                html += '<li class="list-group-item">';
                html += '    <b>Código:</b> <span>' + r.codigo + '</span><br>';
                html += '    <b>Setor:</b> <span>' + r.nome + '</span><br>';
                html += '</li>';
            });
        } else {
            html = '<li class="list-group-item">Nenhum setor encontrado</li>';
        }
        $('#lista-setor_estoque').html(html);
    }).catch(error => {
        console.error('Erro ao carregar setores:', error);
        $('#lista-setor_estoque').html('<li class="list-group-item">Erro ao carregar setores</li>');
    });
}

function GetSetorEstoqueMobile() {
    $("#modal-setEstoque .modal-title").html("Setor Estoque");
    $("#modal-setEstoque").modal("show");

    // Carrega as empresas
    carregarEmpresas();
    
    // Limpa a lista inicialmente
    $('#lista-setor_estoque').html('<li class="list-group-item">Selecione uma empresa</li>');
    
    // Configura o evento de mudança na seleção de empresa
    $('#empresa_select').off('change').on('change', function() {
        const filialId = $(this).val();
        if(filialId) {
            ListaEstoque(filialId);
        } else {
            $('#lista-setor_estoque').html('<li class="list-group-item">Selecione uma empresa</li>');
        }
    });

    // Configura a busca por texto
    $('#m_busca-setor_estoque').off('keyup').on('keyup', () => {
        const filialId = $('#empresa_select').val();
        ListaEstoque(filialId);
    });

    // Configura o clique nos itens da lista
    $('#lista-setor_estoque').off('click', 'li').on('click', 'li', function() {
        // Verifica se é um item válido (não é mensagem de "nenhum setor" ou similar)
        if($(this).find('span').length >= 2) {
            let lista = GetListSpan(this.childNodes);
            $("#setor_id").val(lista[0].innerText);
            $("#setor").text(lista[0].innerText + " / " + lista[1].innerText);
            $("#modal-setEstoque").modal("hide");
        }
    });
}

$(document).ready(() => {
    $("#setor_btn").on("click", () => {
        GetSetorEstoqueMobile();
    });
});