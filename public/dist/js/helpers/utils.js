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

function combinations (arr, n) {
  var i, j, k, elem, l = arr.length, childperm, ret = [];
  if (n == 1){
      for (i = 0; i < arr.length; i++) {
          for (j = 0; j < arr[i].length; j++) {
              ret.push([arr[i][j]]);
          }
      }
      return ret;
  }
  else {
      for (i = 0; i < l; i++) {
          elem = arr.shift();
          for (j = 0; j < elem.length; j++) {
              childperm = combinations(arr.slice(), n-1);
              for (k = 0; k < childperm.length; k++) {
                  ret.push([elem[j]].concat(childperm[k]));
              }
          }
      }
      return ret;
  }
}

function serializeForm(formdata) {
  let entries = {};

  formdata.forEach((value, key) => {
    if(!Reflect.has(entries, key)){
        entries[key] = value;
        return;
    }
    if(!Array.isArray(entries[key])){
        entries[key] = [entries[key]];
    }
    entries[key].push(value);
  });

  return entries;
}
