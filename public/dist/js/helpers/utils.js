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
            $('#cod_cidade_ibge').val(result.ibge);
        },
        error: function (result) {
            console.log('Erro',result);
        }
    });
}

$(document).ready(function() {
    try{
        $('[data-mask]').inputmask();

        $('input[type="text"][name="doc"]').inputmask("99.999.999/9999-99");
        $('input[type="text"][name="cnpj"]').inputmask("99.999.999/9999-99");
        $('input[type="text"][name="cpf"]').inputmask("999.999.999-99");
        $('input[type="text"][name="placa"]').inputmask("AAA-99B9");

        $('input[type="radio"][name="tipo"]').change(function(e) {
            var value = $(this).val();
            if (value == "F") {
                $('input[type="text"][name="doc"]').inputmask("999.999.999-99");
                $('label[for="doc"]').text("CPF");  // Alterando o label para CPF
            } else {
                $('input[type="text"][name="doc"]').inputmask("99.999.999/9999-99");
                $('label[for="doc"]').text("CNPJ");  // Alterando o label para CNPJ
            }
        });var initialValue = $('input[type="radio"][name="tipo"]:checked').val();
        if (initialValue == "F") {
            $('label[for="doc"]').text("CPF");
        } else {
            $('label[for="doc"]').text("CNPJ");
        }

    } catch (e) {
        console.error(e);
    }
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
            if(result.estabelecimento.nome_fantasia)
                $('#nome_fantasia').val(result.estabelecimento.nome_fantasia);
            else
                $('#nome_fantasia').val(result.razao_social);
            
            if (result.estabelecimento.inscricoes_estaduais.length > 0)
                $('#inscricao').val(result.estabelecimento.inscricoes_estaduais[0].inscricao_estadual);
            else
                $('#inscricao').val('0')

            $('#telefone').val(result.estabelecimento.ddd1 + result.estabelecimento.telefone1);
            $('#email').val(result.estabelecimento.email);
            $('#cep').val(result.estabelecimento.cep);
            $('#logradouro').val(result.estabelecimento.logradouro);
            $('#numero').val(result.estabelecimento.numero);
            $('#complemento').val(result.estabelecimento.complemento);
            $('#bairro').val(result.estabelecimento.bairro);
            $('#cidade').val(result.estabelecimento.cidade.nome);
            $('#cod_cidade_ibge').val(result.estabelecimento.cidade.ibge_id);
            $('#estado').val(result.estabelecimento.estado.nome);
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
