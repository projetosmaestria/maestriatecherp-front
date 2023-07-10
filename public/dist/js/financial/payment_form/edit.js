import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

$(function () {
  api_get_id('/forma_pagamento/', $("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=descricao]").val(response.descricao);
    $("input[name=prazo_medio]").val(response.prazo_medio);
    $("input[name=acrescimo]").val(response.acrescimo);
    $("input[name=desconto]").val(response.desconto);
    $("input[name=num_parcelas]").val(response.num_parcelas);
    $("input[name=intervalo]").val(response.intervalo);
    $("input[name=dias_entrada]").val(response.dias_entrada);
    $("input[name=desc_maximo]").val(response.desc_maximo);
  })
  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    var body = JSON.stringify({
      descricao: $('input[name="descricao"]').val(),
      prazo_medio: $('input[name="prazo_medio"]').val(),
      acrescimo: $('input[name="acrescimo"]').val(),
      desconto: $('input[name="desconto"]').val(),
      num_parcelas: $('input[name="num_parcelas"]').val(),
      intervalo: $('input[name="intervalo"]').val(),
      dias_entrada: $('input[name="dias_entrada"]').val(),
      desc_maximo: $('input[name="desc_maximo"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_put('/forma_pagamento/', $("#id").val(), body).then(response => {
      toastr["success"]("Forma de Pagamento #"+$("#id").val()+" editado.", "Sucesso");
      window.history.back();
    });
  });
});

const const_num_parcelas = $('input[name="num_parcelas"]');

const const_dias = $('input[name="dias_entrada"]');

const const_intervalo = $('input[name="intervalo"]');

const const_descricao = $('input[name="descricao"]');

const const_prazomedio = $('input[name="prazo_medio"]');

$(".descricao_valor").change(function(e){
    let num_parcelas = parseInt(const_num_parcelas.val());
    let descricao = [];

    let dias = 0;

    dias = parseInt(const_dias.val());

    if (dias == ""){
      descricao.push('ENTRADA');
    } else {
      descricao.push(dias);
    }

    let intervalo = parseInt(const_intervalo.val());
    for(let i = 0; i < num_parcelas - 1; i++){
      dias += intervalo;
      descricao.push(dias);
    }

    const_descricao.val(descricao.join('/')+' DIAS');

    const result = descricao.reduce((a,b) => a + b) / num_parcelas;

    $('#prazo_medio').val(result);

    

});

$('input[name="num_parcelas"]').change(function(e){

  if (const_num_parcelas.val() == 0 || const_num_parcelas.val() == "") {
    const_descricao.val('A VISTA');
    const_dias.val(0);
    const_intervalo.val(0);
  }

});