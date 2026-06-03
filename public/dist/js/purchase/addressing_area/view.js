import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (filial_id) {
    api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
      $("#filial_spin").hide();
      if (response != null) {
        $("#filial").text(response.codigo + " / " + response.razao_social);
      }
    });
  } else {
    $("#filial_spin").hide();
  }
}

async function GetSetorId() {
  let setor_id = $("#setor_id").val();
  $("#setor_spin").show();

  if (setor_id) {
    api_get("/setor/" + setor_id, { ativo: "S" }).then((response) => {
      $("#setor_spin").hide();
      if (response != null) {
        $("#setor").text(response.codigo + " / " + response.nome);
      }
    });
  } else {
    $("#setor_spin").hide();
  }
}

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/enderecamento_area/', $("#id").val()).then(response => {
    if (response.ativo !== undefined) {
      let isAtivo = response.ativo === true || String(response.ativo).trim().toUpperCase() === 'S';
      $('input[name="ativo"]').bootstrapSwitch('disabled', false);
      $('input[name="ativo"]').bootstrapSwitch('state', isAtivo);
      $('input[name="ativo"]').bootstrapSwitch('disabled', true);
    } else if (response.situacao !== undefined) {
      let isAtivo = String(response.situacao).trim().toUpperCase() === 'A' || String(response.situacao).trim().toUpperCase() === 'S';
      $('input[name="ativo"]').bootstrapSwitch('disabled', false);
      $('input[name="ativo"]').bootstrapSwitch('state', isAtivo);
      $('input[name="ativo"]').bootstrapSwitch('disabled', true);
    }
    $("input[name=descricao]").val(response.descricao);
    $("select[name=exige_qtd_min_max]").val(response.exige_qtd_min_max || 'N');
    
    // Atualiza os campos de filial e setor com base na resposta, se houver
    if (response.filial_id) {
        $("#filial_id").val(response.filial_id);
        GetEmpresaId();
    }
    if (response.setor_id) {
        $("#setor_id").val(response.setor_id);
        GetSetorId();
    }
  })
});
