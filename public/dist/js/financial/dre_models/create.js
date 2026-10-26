import { api_post } from "../../helpers/api/post.js";
import { initBlocksEditor, renderBlocks, serializeBlocks } from "./utils/blocks.js";

$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  initBlocksEditor({ readonly: false }).then(() => {
    renderBlocks([]);
  });

  $('#formDreModelo').on('submit', function(e){
    e.preventDefault();
    var body = JSON.stringify({
      nome: $('#nome').val(),
      descricao: $('#descricao').val(),
      ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N',
      blocos: serializeBlocks()
    });
    api_post('/dre_modelo/', body).then(response => {
      toastr["success"]("Modelo de DRE #"+response.codigo+" criado.", "Sucesso");
      window.history.back();
    });
  });
});
