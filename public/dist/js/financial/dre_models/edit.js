import { api_get_id } from "../../helpers/api/get_id.js";
import { api_put } from "../../helpers/api/put.js";
import { initBlocksEditor, renderBlocks, serializeBlocks } from "./utils/blocks.js";

$(function () {
  var id = $("#id").val();

  Promise.all([
    initBlocksEditor({ readonly: false }),
    api_get_id('/dre_modelo/', id)
  ]).then(([, response]) => {
    if (response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $('#nome').val(response.nome);
    $('#descricao').val(response.descricao);
    renderBlocks(response.blocos || []);
  });

  $('#formDreModelo').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      nome: $('#nome').val(),
      descricao: $('#descricao').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      blocos: serializeBlocks()
    });
    api_put('/dre_modelo/', id, body).then(response => {
      toastr["success"]("Modelo de DRE #"+id+" editado.", "Sucesso");
      window.history.back();
    });
  });
});
