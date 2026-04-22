import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  function loadProductsTable(products) {
    const tableBody = $('#tabela_produtos tbody');
    tableBody.empty();
    
    products.forEach(prod_lote => {
      const produto = prod_lote.produto || {};
      const row = `
        <tr data-id="${prod_lote.id}">
          <td>${produto.codigo || ''}</td>
          <td>${produto.num_original || ''}</td>
          <td>${produto.num_fabricante || ''}</td>
          <td>${produto.descricao || ''}</td>
          <td class="text-right">${prod_lote.qtde || 1}</td>
          <td>
            <button type="button" class="btn btn-danger btn-sm btn-remove-produto" data-id="${prod_lote.id}">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
      tableBody.append(row);
    });
    
    $('.btn-remove-produto').on('click', function() {
      const id = $(this).data('id');
      $(this).closest('tr').remove();
    });
  }

function loadResponsiblesTable(response) {
    const tableBody = $('#tabela_colaboradores tbody');
    tableBody.empty();

    const responsibles = response.data ? response.data : (Array.isArray(response) ? response : []);
    
    if (!responsibles || responsibles.length === 0) {
        console.warn("Nenhum responsável encontrado ou estrutura inválida");
        tableBody.append('<tr><td colspan="4" class="text-center">Nenhum responsável encontrado</td></tr>');
        return;
    }
    
    responsibles.forEach(item => {
        const colaborador = item.colaborador || item.responsavel || item || {};
        const responsavelId = item.id || colaborador.id || '';
        
        const row = `
            <tr data-id="${responsavelId}">
                <td>${colaborador.codigo || colaborador.id || ''}</td>
                <td>${colaborador.id_responsavel?.nome || ''}</td>
                <td>${colaborador.id_responsavel?.tipo === 'F' ? 'Funcionário' :  colaborador.tipo === 'I' ? 'Indicação' :  colaborador.tipo === 'V' ? 'Vendedor' :
                    colaborador.tipo === 'P' ? 'Professor' :  colaborador.tipo === 'T' ? 'Técnico' : colaborador.tipo || ''}</td>
                <td>
                    <button type="button" class="btn btn-danger btn-sm btn-remove-colaborador" data-id="${responsavelId}">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
        tableBody.append(row);
    });
    
    $('.btn-remove-colaborador').off('click').on('click', function() {
        $(this).closest('tr').remove();
    });
}

  api_get_id('/lote_montagem/', $("#id").val()).then(response => {
    $('input[name="codigo"]').val(response.codigo);
    $('input[name="data_abertura"]').val(response.data_abertura);
    $('input[name="hora_abertura"]').val(response.hora_abertura);
    $('input[name="setor_id"]').val(response.setor_estoque.codigo);
    $('#setor').text((response.setor_estoque?.codigo || '') + ' / ' + (response.setor_estoque?.nome || ''));
    
    api_get(`/prod_lote/find/${response.codigo}`).then(response => {
      loadProductsTable(response.data);
    });
    
    api_get(`/resp_lote/find/${response.codigo}`)
    .then(apiResponse => {
        loadResponsiblesTable(apiResponse);
    })
    .catch(error => {
        console.error("Erro ao carregar responsáveis:", error);
        loadResponsiblesTable([]);
    });
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
        origem: $('input[name="setor_id"]').val(),
    });
    api_put('/lote_montagem/', $("#id").val(), body).then(response => {
      toastr["success"]("Lote de Montagem #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });

});