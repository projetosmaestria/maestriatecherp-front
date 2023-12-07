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
      $('#nome_fantasia').val(result.estabelecimento.nome_fantasia);
      // $('#cnpj').val(result.cnpj);
      $('#inscricao').val(result.estabelecimento.inscricoes_estaduais[0].inscricao_estadual);
      $('#telefone').val(result.estabelecimento.telefone1);
      $('#cep').val(result.estabelecimento.cep);
    },
    error: function (result) {
      console.log('Erro',result);
    }
  })
}

function combinations(conjunto, p) {
  // função auxiliar, cria um sub-array de "conjunto", usando as posições de "indices"
  function fromIndices(conjunto, indices) {
      var v = [];
      for (var i of indices) {
          v.push(conjunto[i]);
      }
      return v;
  }

  if (p > conjunto.length)
      return [];
  var result = [];
  // índices (números de 0 a r-1)
  var indices = [...Array(p).keys()];
  result.push(fromIndices(conjunto, indices));
  while (true) {
      var found = false;
      for (var i = p - 1; i >= 0; i--) {
          if (indices[i] != i + conjunto.length - p) {
              found = true;
              indices[i]++;
              break; // encontrou índice que vai variar, sai do for
          }
      }
      if (!found) // não tem mais variações, sai do while
          break;
      for (var j = i + 1; j < p; j++)
          indices[j] = indices[j - 1] + 1;
      result.push(fromIndices(conjunto, indices));
  }
  return result;
}