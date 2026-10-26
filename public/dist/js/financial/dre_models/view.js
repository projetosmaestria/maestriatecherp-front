import { api_get_id } from "../../helpers/api/get_id.js";
import { initBlocksEditor, renderBlocks } from "./utils/blocks.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  var id = $("#id").val();

  Promise.all([
    initBlocksEditor({ readonly: true }),
    api_get_id('/dre_modelo/', id)
  ]).then(([, response]) => {
    $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
    $("input[data-bootstrap-switch]").bootstrapSwitch('state', response.ativo == 'S');
    $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    $('#nome').val(response.nome);
    $('#descricao').val(response.descricao);
    renderBlocks(response.blocos || [], { readonly: true });
  });
});
