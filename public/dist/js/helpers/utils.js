function findLocation(cep){
  cep = cep.replace('-', '');

  $.ajax({
    url: 'https://viacep.com.br/ws/'+cep+'/json/',
    method: 'get',
    dataType: 'json',
    success: function (result) {
      $('#logradouro').val(result.logradouro);
      $('#endereco').val(result.logradouro);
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
  try{
    $('[data-mask]').inputmask();

    $('input[type="text"][name="doc"]').inputmask("99.999.999-99");

    $('input[type="radio"][name="tipo"]').change(function(e) {
      var value = $(this).val();
      if(value == "F")
        $('input[type="text"][name="doc"]').inputmask("99.999.999-99");
      else
        $('input[type="text"][name="doc"]').inputmask("99.999.999/9999-99");
    });
  }catch{}
});

function findCNPJ(cnpj){
  cnpj = cnpj.replaca('-', '');

  $.ajax({
    url: 'https://servicos.receita.fazenda.gov.br/Servicos/CPF/ConsultaSituacao/ConsultaPublica.asp',
    method: 'get',
    dataType: 'json',

  })
}

function checkCNPJ(cnpj) {
  cnpj = cnpj.replace('-', '/', '');

  $.ajax ({
    url: 'https://publica.cnpj.ws/cnpj/'+ cnpj.replace(/[^0-9]/g, ''),
    method: 'get', 
    datatype: 'json',
    success: function (result) {
      $('#razao_social').val(result.razao_social);
      $('#nome_fantasia').val(result.nome_fantasia);
      $('#cnpj').val(result.cnpj);
      $('#inscricao').val(result.inscricao_estadual);
      $('#telefone').val(result.telefone1);
    },
    error: function (result) {
      console.log('Erro',result);
    }
  })
}