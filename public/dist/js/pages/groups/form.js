$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    
    api_post().then(response => {
      toastr["success"]("Grupo #"+response.codigo+" criado.", "Sucesso");
    });
  });
});

async function api_post() {
  const response = await fetch(api_url + '/grupo/', {
    method: "post",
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
}