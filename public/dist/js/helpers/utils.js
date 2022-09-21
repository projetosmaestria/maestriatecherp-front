function formatDate (input) {
  var datePart = input.match(/\d+/g),
  year = datePart[0];
  month = datePart[1], day = datePart[2];

  return day+'/'+month+'/'+year;
}

function findLocation(cep){
  cep = cep.replace('-', '');

  $.ajax({
    url: 'https://viacep.com.br/ws/'+cep+'/json/',
    method: 'get',
    dataType: 'json',
    success: function (result) {
      $('#logradouro').val(result.logradouro);
      $('#bairro').val(result.bairro);
      $('#complemento').val(result.complemento);
      $('#cidade').val(result.localidade);
      $('#estado').val(result.uf);
    },
    error: function (result) {
      console.log('Erro',result);
    }
  });
}

$(document).ready(function() {
  $('[data-mask]').inputmask();

  $('input[type="text"][name="doc"]').inputmask("99.999.999-99");

  $('input[type="radio"][name="tipo"]').change(function(e) {
    var value = $(this).val();
    if(value == "F")
      $('input[type="text"][name="doc"]').inputmask("99.999.999-99");
    else
      $('input[type="text"][name="doc"]').inputmask("99.999.999/9999-99");
  });
});