$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get($("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
      $("input[data-bootstrap-switch]").bootstrapSwitch('disabled', true);
    }
    $("input[name=grupo_id]").val(response.cod_grupo);
    $("input[name=grupo]").val(response.cod_grupo + " - " + response.grupo.nome);
    $("input[name=descricao]").val(response.descricao);
  })
});

async function api_get(id) {
  const response = await fetch(api_url + '/subgrupo/' + id, {
    method: "get",
    headers: headers
  });

  if (response.ok) {
    let json = await response.json();
    return json;
  } else {
    return `HTTP error: ${response.status}`;
  }
}