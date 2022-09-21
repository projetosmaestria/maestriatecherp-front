$(function () {
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    api_post().then(response => {
      toastr["success"]("Cliente #"+response.codigo+" criado.", "Sucesso");
      form.reset();
    });
  });
});

async function api_post() {
  try {
    showSpinner();
    const response = await fetch(api_url + '/cliente/', {
      method: "post",
      headers: headers,
      body: JSON.stringify({
        tipo: $('input[name="tipo"]').val(),
        nome: $('input[name="nome"]').val(),
        doc: $('input[name="doc"]').val(),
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