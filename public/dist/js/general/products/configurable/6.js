import { api_get } from "../../../helpers/api/get.js";

$(function () {

  var loadEng = false;
  $( "#tab-engenharia-tab" ).click(function() {
    if(!loadEng) {

      $(".overlay").removeClass('d-none');

      api_get('/caracteristica/').then(response => {

        var dt_engenharia_add = $(".dt-engenharia-add").DataTable();
        $.each(response.data, function (index, value) {
          console.log(value)
          var obj = [];
          obj.push(value.codigo);
          obj.push(value.descricao);
          obj.push(value.unidade);
          obj.push('<input type="text" name="valor_padrao-'+value.codigo+'" class="form-control decimal" value="">');
          var row = dt_engenharia_add.row.add(obj).draw();
        });
        $('.decimal').inputmask({
          'alias':          'decimal',
          'groupSeparator': ',',
          'autoGroup':      true, 
          'digits':         2,
          'digitsOptional': false,
          'placeholder':    '0,00',
          'radixPoint': ','
        });
        $(".overlay").addClass('d-none');
        loadEng = true;
      });

    }
  });

});