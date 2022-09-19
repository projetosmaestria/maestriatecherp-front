$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  api_get($("#id").val()).then(response => {
    if(response.ativo == 'N') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=nome]").val(response.nome);
  })

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    api_put($("#id").val()).then(response => {
      toastr["success"]("Grupo #"+$("#id").val()+" editado.", "Sucesso");
    });
  });
});

async function api_get(id) {
  const response = await fetch(api_url + '/grupo/' + id, {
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

async function api_put(id) {
  try {
    showSpinner();
    const response = await fetch(api_url + '/grupo/' + id, {
      method: "put",
      headers: headers,
      body: JSON.stringify({
        nome: $('input[name="nome"]').val(),
        ativo: $('[name="ativo"]').is(":checked") ? 'S' : 'N'
      })
    });

    if (response.ok) {
      let json = await response.json();
      return json;
    } else {
      return `HTTP error: ${response.status}`;
    }
  } catch (err) {
    console.error(err);
  } finally {
    hideSpinner();
  }
}