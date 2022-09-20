$(function () {
  api_get($("#id").val()).then(response => {
    if(response.ativo == 'S') {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', true);
    } else {
      $("input[data-bootstrap-switch]").bootstrapSwitch('state', false);
    }
    $("input[name=grupo_id]").val(response.cod_grupo);
    $("input[name=grupo]").val(response.cod_grupo + " - " + response.grupo.nome);
    $("input[name=descricao]").val(response.descricao);
  })

  $('form').on('submit', function(e){
    e.preventDefault();
    var form = $(this)[0];
    api_put($("#id").val()).then(response => {
      toastr["success"]("Subgrupo #"+$("#id").val()+" editado.", "Sucesso");
    });
  });
});

$( "#grupo" ).focus(function() {
      getGrupo();
});

function getGrupo() {
      $( "#modal-grupo" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-grupo' ) ) {
            var dt_grupo = $("#datatable-grupo").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": async (data, callback) => {
                        api_get_grupo(data).then(response => {
                              const objs = [];
                              
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.nome);
                                    obj.push((value.ativo == "S") ? "Sim" : "Não");
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };
                              console.log(json_data);
                              callback(json_data);
                        })
                  }
            });
      }

      $('#datatable-grupo tbody').on('click', 'tr', function () {
            $("input[name='grupo_id']").val(dt_grupo.row( this ).data()[0]);
            $("input[name='grupo']").val(dt_grupo.row( this ).data()[0] + " - " + dt_grupo.row( this ).data()[1]);
            $( "#modal-grupo" ).modal( "hide" );
      });
}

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

async function api_put(id) {
  try {
    showSpinner();
    const response = await fetch(api_url + '/subgrupo/' + id, {
      method: "put",
      headers: headers,
      body: JSON.stringify({
        cod_grupo: $('input[name="grupo_id"]').val(),
        descricao: $('input[name="descricao"]').val(),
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

async function api_get_grupo(data) {
  var column_to_order = "";
  if(data.order[0].column == 0)
        column_to_order = "codigo";
  if(data.order[0].column == 1)
        column_to_order = "nome";
  if(data.order[0].column == 2)
        column_to_order = "ativo";
  const response = await fetch(api_url + '/grupo/?' + new URLSearchParams({ 
        offset: data.start, 
        limit: data.length, 
        texto: data.search.value,
        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}])
  }), {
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