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

async function GetAreaId() {
  let area_id = $("#area_id").val();
  $("#area_spin").show();

  if (area_id) {
    api_get("/enderecamento_area/" + area_id).then((response) => {
      $("#area_spin").hide();
      if (response != null) {
        $("#area").text(response.codigo + " / " + response.descricao);
      }
    });
  } else {
    $("#area_spin").hide();
  }
}

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/enderecamento_setor/', $("#id").val()).then(response => {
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
    
    if (response.area && response.area.filial_id) {
        $("#filial_id").val(response.area.filial_id);
        // Preenche o campo empresa com os dados já retornados pela API
        if (response.area.empresa) {
            let emp = response.area.empresa;
            $("#filial").text(emp.codigo + " / " + (emp.nome_fantasia || emp.razao_social));
            $("#filial_spin").hide();
        } else {
            GetEmpresaId();
        }
    } else if (response.filial_id) {
        $("#filial_id").val(response.filial_id);
        GetEmpresaId();
    }
    if (response.area_id) {
        $("#area_id").val(response.area_id);
        GetAreaId();
    }
  })
});
