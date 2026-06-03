import { api_post } from "../../helpers/api/post.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtArea } from "../../purchase/addressing_area/utils/datatable.js";
import { api_get } from "../../helpers/api/get.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data && response.data[0] ? response.data[0].codigo : null;
    });
  }
  
  if (filial_id) {
    api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
      GetEmpresaIdData(response);
    });
  } else {
    $("#filial_spin").hide();
  }
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");
    // Limpa área ao trocar filial
    $("#area_id").val("");
    $("#area").text("");
  } else {
    $("#filial_id").val("");
    $("#filial").text("");
    $("#empresa_p").text("Empresa não encontrada");
  }
}

function getEmpresa() {
  $("#modal-empresa").modal("show");

  if ($.fn.DataTable.isDataTable("#datatable-empresa")) {
    $("#datatable-empresa").DataTable().destroy();
  }
  dtFilial(true, "#datatable-empresa");

  $("#datatable-empresa tbody").off("click").on("click", "tr", function () {
    $("#filial_id").val(this.childNodes[0].innerText);
    $("#filial").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    // Limpa área ao trocar filial
    $("#area_id").val("");
    $("#area").text("");
    $("#modal-empresa").modal("hide");
  });
}

async function GetAreaId() {
  let area_id = $("#area_id").val();
  $("#area_spin").show();

  if (area_id) {
    api_get("/enderecamento_area/" + area_id).then((response) => {
      GetAreaIdData(response);
    });
  } else {
    $("#area_spin").hide();
  }
}

function GetAreaIdData(response) {
  $("#area_spin").hide();

  if (response != null) {
    $("#area_id").val(response.codigo);
    $("#area").text(response.codigo + " / " + response.descricao);
    $("#area_p").text("");
  } else {
    $("#area_id").val("");
    $("#area").text("");
    $("#area_p").text("Área não encontrada");
  }
}

function getArea() {
  let filial_id = $("#filial_id").val();
  if (!filial_id) {
    if (typeof Swal !== 'undefined') {
      Swal.fire("Atenção", "Selecione uma filial antes de escolher a área.", "warning");
    } else {
      alert("Selecione uma filial antes de escolher a área.");
    }
    return;
  }

  $("#modal-dt-addressing-area").modal("show");

  if ($.fn.DataTable.isDataTable("#datatable-area")) {
    $("#datatable-area").DataTable().destroy();
  }
  dtArea(true, "#datatable-area", filial_id);

  $("#datatable-area tbody").off("click").on("click", "tr", function () {
    $("#area_id").val(this.childNodes[0].innerText);
    $("#area").text(
      this.childNodes[0].innerText + " / " + this.childNodes[3].innerText
    );
    $("#modal-dt-addressing-area").modal("hide");
  });
}

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    
    let filial_id = $('#filial_id').val();
    if (!filial_id) {
        if(typeof Swal !== 'undefined') {
            Swal.fire("Atenção", "Por favor, selecione uma empresa (filial).", "warning");
        } else {
            alert("Por favor, selecione uma empresa (filial).");
        }
        return false;
    }

    let area_id = $('#area_id').val();
    if (!area_id) {
        if(typeof Swal !== 'undefined') {
            Swal.fire("Atenção", "Por favor, selecione uma área de endereçamento.", "warning");
        } else {
            alert("Por favor, selecione uma área de endereçamento.");
        }
        return false;
    }

    var body = JSON.stringify({
      filial_id: filial_id,
      area_id: area_id,
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
    });
    api_post('/enderecamento_setor/', body).then(response => {
      toastr["success"]("Setor #"+response.codigo+" criado.", "Sucesso");
      form.reset();
      window.location.href = base_url + '/purchase/addressing_sector';
    });
  });
});

$(document).ready(function () {
    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        getEmpresa();
    });

    $("#area_id").on("blur", () => {
        let filial_id = $("#filial_id").val();
        if (!filial_id) {
            if (typeof Swal !== 'undefined') {
                Swal.fire("Atenção", "Selecione uma filial antes de informar a área.", "warning");
            }
            $("#area_id").val("");
            return;
        }
        GetAreaId();
    });
    $("#area_btn").on("click", () => {
        getArea();
    });
});
