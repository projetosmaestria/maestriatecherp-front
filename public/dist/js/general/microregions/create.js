import { api_post } from "../../helpers/api/post.js";
import { ModalVendedores } from "./utils/datatable.js";

$(function () {
    $("input[data-bootstrap-switch]").each(function(){
        $(this).bootstrapSwitch('state', $(this).prop('checked'));
    });

    $('form').on('submit', function(e){
        e.preventDefault();
        console.log($('#ativo').val())
        var form = $(this)[0];
        var body = JSON.stringify({
            descricao: $('#descricao').val(),
            vendedor_id: $('#vendedor_id').val(),
            cep_inicial: $('#cep_inicial').val(),
            cep_final: $('#cep_final').val(),
            estado: $('#estado').val(),
            cidade: $('#cidade').val(),
            ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
        });
        
        api_post('/microrregiao/', body).then(response => {
            console.log(response)
            toastr["success"]("Microrregião #"+response.codigo+" criada.", "Sucesso");
            // window.history.back();
            location.href = '/general/microregions'
        });
    });
    
    $('#vendedor-texto').on('click', ()=>{ ModalVendedores() })
    $('#vendedor-buscar').on('click', ()=>{ ModalVendedores() })
});
