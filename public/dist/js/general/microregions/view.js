import { api_get_id } from "../../helpers/api/get_id.js";

$(function () {
    api_get_id('/microrregiao/', $("#id").val()).then(response => {
        $('#descricao').val(response.descricao)
        $('#vendedor_id').val(response.vendedor_id)
        $('#cep_inicial').val(response.cep_inicial)
        $('#cep_final').val(response.cep_final)
        $('#estado').val(response.estado)
        $('#cidade').val(response.cidade)

        if(response.vendedor)
            $('#vendedor-texto').text(response.vendedor.codigo + ' - ' + response.vendedor.nome)
        
        $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
        $("#vendedor-texto").attr('style', 'background-color: #e9ecef');
        $("#vendedor-buscar").hide();

        if(response.ativo == 'S')
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
        else
            $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
        
    })
});
