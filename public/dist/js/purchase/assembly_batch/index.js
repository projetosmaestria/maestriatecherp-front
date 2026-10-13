import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";

var dataTable;

window.verificarAcesso = function(acao, url) {
    Swal.fire({
        title: 'Verificando...',
        text: 'Aguarde enquanto verificamos sua permissão.',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    fetch(api_url + '/lote_montagem/permissao/' + acao, {
        method: 'GET',
        headers: headers
    })
    .then(async (response) => {
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.message || 'Sem permissão');
        }
        return response.json();
    })
    .then(() => {
        Swal.close();
        location.href = url;
    })
    .catch((error) => {
        Swal.fire({
            icon: 'error',
            title: 'Acesso Negado',
            html: error.message
        });
    });
};

$(document).ready(function() {

      $("#datatable-list-assembly_batch").html(datatable_html());
      dataTable = datatable();
      filters(dataTable, '/lote_montagem/');
      
});