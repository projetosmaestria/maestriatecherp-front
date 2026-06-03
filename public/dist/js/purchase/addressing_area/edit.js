import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { datatable as dtFilial } from "../../param/companies/utils/datatable.js";
import { datatable_sector as dtSetor } from "../../purchase/sectors/utils/datatable.js";
import { api_get } from "../../helpers/api/get.js";

async function GetEmpresaId() {
  let filial_id = $("#filial_id").val();
  $("#filial_spin").show();

  if (!filial_id) {
    await api_get("/empresa/", { situacao: "A" }).then((response) => {
      filial_id = response.data[0] ? response.data[0].codigo : null;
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

// Funções para Setor
async function GetSetorId() {
  let setor_id = $("#setor_id").val();
  $("#setor_spin").show();

  if (!setor_id) {
    await api_get("/setor/", { ativo: "S" }).then((response) => {
      setor_id = response.data[0] ? response.data[0].codigo : null;
    });
  }
  
  if (setor_id) {
    api_get("/setor/" + setor_id, { ativo: "S" }).then((response) => {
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
    $("#setor").text(response.codigo + " / " + response.nome);
    $("#setor_p").text("");
  } else {
    $("#setor_id").val("");
    $("#setor").text("");
    $("#setor_p").text("Setor não encontrado");
  }
}

function getSetor() {
  let filial_id = $("#filial_id").val();
  if (!filial_id) {
    if (typeof Swal !== 'undefined') {
      Swal.fire("Atenção", "Selecione uma filial antes de escolher o setor de estoque.", "warning");
    } else {
      alert("Selecione uma filial antes de escolher o setor de estoque.");
    }
    return;
  }

  $("#modal-setEstoque").modal("show");

  if ($.fn.DataTable.isDataTable("#datatable-dt_setEstoque")) {
    $("#datatable-dt_setEstoque").DataTable().destroy();
  }
  dtSetor(true, "#datatable-dt_setEstoque");

  $("#datatable-dt_setEstoque tbody").off("click").on("click", "tr", function () {
    $("#setor_id").val(this.childNodes[0].innerText);
    $("#setor").text(
      this.childNodes[0].innerText + " / " + this.childNodes[2].innerText
    );
    $("#modal-setEstoque").modal("hide");
  });
}

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get_id('/enderecamento_area/', $("#id").val()).then(response => {
    if (response.ativo !== undefined) {
      $('input[name="ativo"]').bootstrapSwitch('state', response.ativo === true || String(response.ativo).trim().toUpperCase() === 'S');
    } else if (response.situacao !== undefined) {
      $('input[name="ativo"]').bootstrapSwitch('state', String(response.situacao).trim().toUpperCase() === 'A' || String(response.situacao).trim().toUpperCase() === 'S');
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
  });

  $('form').on('submit', function(e){
    e.preventDefault();

    let filial_id = $('#filial_id').val();
    let setor_id = $('#setor_id').val();

    if (!filial_id) {
        if(typeof Swal !== 'undefined') {
            Swal.fire("Atenção", "Por favor, selecione uma empresa (filial).", "warning");
        } else {
            alert("Por favor, selecione uma empresa (filial).");
        }
        return false;
    }

    if (!setor_id) {
        if(typeof Swal !== 'undefined') {
            Swal.fire("Atenção", "Por favor, selecione um setor de estoque.", "warning");
        } else {
            alert("Por favor, selecione um setor de estoque.");
        }
        return false;
    }

    var body = JSON.stringify({
      filial_id: filial_id,
      setor_id: setor_id,
      descricao: $('input[name="descricao"]').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      exige_qtd_min_max: $('select[name="exige_qtd_min_max"]').val()
    });
    api_put('/enderecamento_area/', $("#id").val(), body).then(response => {
      toastr["success"]("Área #"+$("#id").val()+" editada.", "Sucesso");
      window.location.href = base_url + '/purchase/addressing_area';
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

    // Setor
    $("#setor_id").on("blur", () => {
        let filial_id = $("#filial_id").val();
        if (!filial_id) {
            if (typeof Swal !== 'undefined') {
                Swal.fire("Atenção", "Selecione uma filial antes de informar o setor de estoque.", "warning");
            }
            $("#setor_id").val("");
            return;
        }
        GetSetorId();
    });
    $("#setor_btn").on("click", () => {
        getSetor();
    });
});
