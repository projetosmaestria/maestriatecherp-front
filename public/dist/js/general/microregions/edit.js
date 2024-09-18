import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { ModalVendedores } from "./utils/datatable.js";

$(function () {
    api_get_id('/microrregiao/', $("#id").val()).then(response => {
        if(response.ativo == 'S') {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
        } else {
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
        }
        $('#descricao').val(response.descricao)
        $('#vendedor_id').val(response.vendedor_id)
        $('#cep_inicial').val(response.cep_inicial)
        $('#cep_final').val(response.cep_final)
        $('#estado').val(response.estado)
        $('#cidade').val(response.cidade)

        if(response.vendedor)
            $('#vendedor-texto').text(response.vendedor.codigo + ' - ' + response.vendedor.nome)
    })

    $('form').on('submit', function(e){
        e.preventDefault();
        
        var form = $(this)[0];
        var body = JSON.stringify({
            codigo: $('#id').val(),
            descricao: $('#descricao').val(),
            vendedor_id: $('#vendedor_id').val(),
            cep_inicial: $('#cep_inicial').val(),
            cep_final: $('#cep_final').val(),
            estado: $('#estado').val(),
            cidade: $('#cidade').val(),
            ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
        });
        api_put('/microrregiao/', $("#id").val(), body).then(response => {
            toastr["success"]("Colaborador #"+$("#id").val()+" editado.", "Sucesso");
            //window.history.back();
            location.href = '/general/microregions'
        });
    });
    
    $('#vendedor-texto').on('click', ()=>{ ModalVendedores() })
    $('#vendedor-buscar').on('click', ()=>{ ModalVendedores() })
});
