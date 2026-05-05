import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable as dtArea } from "../../purchase/addressing_area/utils/datatable.js";
import { datatable as dtSetor } from "../../purchase/addressing_sector/utils/datatable.js";
import { api_get } from "../../helpers/api/get.js";
import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data[0].codigo;
    });
  }
  api_get("/empresa/" + filial_id, { situacao: "A" }).then((response) => {
    GetEmpresaIdData(response);
  });
}

function GetEmpresaIdData(response) {
  $("#filial_spin").hide();

  if (response != null) {
    $("#filial_id").val(response.codigo);
    $("#filial").text(response.codigo + " / " + response.razao_social);
    $("#empresa_p").text("");
    
    $(".parametro_campo").hide();
    if (response.parametro_campos) {
      response.parametro_campos.map((r) => {
        if (r.ativo == "S") {
          $("#campo_" + r.campo).show();
        }
      });
    }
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
    $("#modal-empresa").modal("hide");
  });
}

// Funções para Área
async function GetAreaId() {
  let area_id = $("#area_id").val();
  $("#area_spin").show();

  if (!area_id) {
    await api_get("/enderecamento_area/", { situacao: "A" }).then((response) => {
      area_id = response.data[0] ? response.data[0].codigo : null;
    });
  }
  
  if (area_id) {
    api_get("/enderecamento_area/" + area_id, { situacao: "A" }).then((response) => {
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
  $("#modal-area").modal("show");

  if ($.fn.DataTable.isDataTable("#datatable-area")) {
    $("#datatable-area").DataTable().destroy();
  }
  dtArea(true, "#datatable-area");

  $("#datatable-area tbody").off("click").on("click", "tr", function () {
    $("#area_id").val(this.childNodes[0].innerText);
    $("#area").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-area").modal("hide");
  });
}

// Funções para Setor
async function GetSetorId() {
  let setor_id = $("#setor_id").val();
  $("#setor_spin").show();

  if (!setor_id) {
    await api_get("/enderecamento_setor/", { situacao: "A" }).then((response) => {
      setor_id = response.data[0] ? response.data[0].codigo : null;
    });
  }
  
  if (setor_id) {
    api_get("/enderecamento_setor/" + setor_id, { situacao: "A" }).then((response) => {
      GetSetorIdData(response);
    });
  } else {
    $("#setor_spin").hide();
  }
}

function GetSetorIdData(response) {
  $("#setor_spin").hide();

  if (response != null) {
    $("#setor_id").val(response.codigo);
    $("#setor").text(response.codigo + " / " + response.descricao);
    $("#setor_p").text("");
  } else {
    $("#setor_id").val("");
    $("#setor").text("");
    $("#setor_p").text("Setor não encontrado");
  }
}

function getSetor() {
  $("#modal-setor").modal("show");

  if ($.fn.DataTable.isDataTable("#datatable-setor")) {
    $("#datatable-setor").DataTable().destroy();
  }
  dtSetor(true, "#datatable-setor");

  $("#datatable-setor tbody").off("click").on("click", "tr", function () {
    $("#setor_id").val(this.childNodes[0].innerText);
    $("#setor").text(
      this.childNodes[0].innerText + " / " + this.childNodes[1].innerText
    );
    $("#modal-setor").modal("hide");
  });
}

$(function () {
    $(".bootstrap-switch").bootstrapSwitch('destroy');
    $("input[data-bootstrap-switch]").bootstrapSwitch();  

    api_get_id('/enderecamento/', $("#id").val()).then(response => {
      const data = Array.isArray(response) ? response[0] : response;
      
      if (data) {
        if (data.ativo !== undefined) {
          const state = data.ativo === true || data.ativo === 'S' || data.ativo === 1;
          $('input[name="ativo"]').bootstrapSwitch('state', state);
        }
        
        $("#filial_id").val(data.id_filial ? data.id_filial.codigo : "");
        $("#filial").text(data.id_filial ? data.id_filial.codigo + " / " + (data.id_filial.nome_fantasia || data.id_filial.razao_social) : "");
        $("input[name=nome]").val(data.nome);
        $("#area_id").val(data.id_area ? data.id_area.codigo : "");
        $("#area").text(data.id_area ? data.id_area.codigo + " / " + data.id_area.descricao : "");
        $("#setor_id").val(data.id_setor ? data.id_setor.codigo : "");
        $("#setor").text(data.id_setor ? data.id_setor.codigo + " / " + data.id_setor.descricao : "");
        $("[name=seta]").val(data.seta);
      }
    }).catch(err => {
      console.error("Erro ao carregar dados do endereçamento:", err);
    });

    $('form').on('submit', function(e){
      e.preventDefault();
      
      let btnSubmit = $(this).find('button[type="submit"]');
      let originalText = btnSubmit.html();
      btnSubmit.prop('disabled', true).html('<i class="fas fa-spinner fa-spin"></i> Salvando...');

      var body = JSON.stringify({
        id_filial: $('#filial_id').val(),
        nome: $('input[name="nome"]').val(),
        id_area: $('#area_id').val(),
        id_setor: $('#setor_id').val(),
        seta: $('select[name="seta"]').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 1 : 0
      });

      api_put('/enderecamento/', $("#id").val(), body).then(response => {
        if(typeof toastr !== 'undefined') toastr["success"]("Endereçamento editado com sucesso.", "Sucesso");
        window.location.href = base_url + '/purchase/addressing';
      }).catch(err => {
        btnSubmit.prop('disabled', false).html(originalText);
      });
    });
});

$(document).ready(function () {
    // Filial
    $("#filial_id").on("blur", () => {
        GetEmpresaId();
    });
    $("#filial_btn").on("click", () => {
        getEmpresa();
    });

    // Área
    $("#area_id").on("blur", () => {
        GetAreaId();
    });
    $("#area_btn").on("click", () => {
        getArea();
    });

    // Setor
    $("#setor_id").on("blur", () => {
        GetSetorId();
    });
    $("#setor_btn").on("click", () => {
        getSetor();
    });
});