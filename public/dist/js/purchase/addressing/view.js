import { api_get_id } from "/dist/js/helpers/api/get_id.js";

$(function () {

  $(".bootstrap-switch").bootstrapSwitch('destroy');
  $("input[data-bootstrap-switch]").bootstrapSwitch();

  api_get_id('/enderecamento/', $("#id").val()).then(response => {
    // Se a resposta vier como array, pega o primeiro item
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
});
