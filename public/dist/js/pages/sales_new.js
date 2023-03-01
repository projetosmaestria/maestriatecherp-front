async function api_get(endpoint, params) {
      const response = await fetch(api_url + endpoint+'?' + new URLSearchParams(params), {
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

$(document).ready(function() {
      bsCustomFileInput.init();
});
document.addEventListener('DOMContentLoaded', function () {
    window.stepper = new Stepper(document.querySelector('.bs-stepper'))
});

var dt_list;
$(document).ready(function() {
      $('.select2').select2({
            language: {
                  noResults: function () {
                       return "Sem resultado(s)";
                  }
            },
            width: '100%'
      });
      $('.decimal').inputmask({
            'alias':          'decimal',
            'groupSeparator': ',',
            'autoGroup':      true, 
            'digits':         2,
            'digitsOptional': false,
            'placeholder':    '0,00',
            'radixPoint': ','
      });

      toastr.options = {
            "closeButton": false,
            "debug": false,
            "newestOnTop": false,
            "progressBar": false,
            "positionClass": "toast-top-right",
            "progressBar": true,
            "preventDuplicates": false,
            "onclick": null,
            "showDuration": "300",
            "hideDuration": "1000",
            "timeOut": "5000",
            "extendedTimeOut": "1000",
            "showEasing": "swing",
            "hideEasing": "linear",
            "showMethod": "fadeIn",
            "hideMethod": "fadeOut"
      }

      $('#data_limite').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });

      var data = {};
      if($("input[name=id]").val()) {
            data = { "id" : $("input[name=id]").val() };

            dt_list = $("#datatable-lista_produto").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 3 },
                        { orderable: false, targets: [ -1 ] }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "sDom": "rtipl",
                  "processing": true,
                  "serverSide": false,
                  "aaSorting": [ [0,'desc'] ],
                  "ajax": {
                        "url": base_url + "/products/api_get",
                        "dataType": "json", 
                        "type":"post", 
                        "data": data
                  },
            });
      } else {
            dt_list = $("#datatable-lista_produto").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 3 },
                        { orderable: false, targets: [ -1 ] }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": false,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "sDom": "rtipl",
                  "aaSorting": [ [0,'asc'] ],
            });
      }

});

function myCallbackFunction(updatedCell, updatedRow, oldValue) {
      /*console.log("The new value for the cell is: " + updatedCell.data());
      console.log("The old value for that cell was: " + oldValue);
      console.log("The values for each cell in that row are: " + updatedRow.data());
      console.log(updatedRow.data());*/

      var custo_medio = updatedRow.data()[3].replace(".", "");
      custo_medio = custo_medio.replace(",", ".");

      var perc = (parseFloat(updatedCell.data().replace(",", ".")) - parseFloat(custo_medio)) / parseFloat(custo_medio) * 100;

      var id = updatedRow.index();
      var res = Math.round(perc, -2);
      if (res == Number.POSITIVE_INFINITY || res == Number.NEGATIVE_INFINITY) {
            dt_list.cell({row:id, column: 5}).data( "0%" );
      } else {
            dt_list.cell({row:id, column: 5}).data( res + "%" );
      }
}


var stepperFormEl = document.querySelector('#stepperForm');
window.stepperForm = new Stepper(stepperFormEl, {
      animation: true
});
var btnNextList = [].slice.call(document.querySelectorAll('.btn-next-form'));
var stepperPanList = [].slice.call(stepperFormEl.querySelectorAll('.bs-stepper-pane'));
var form = stepperFormEl.querySelector('.bs-stepper-content form');
var ErrorMsgs = "";

/*btnNextList.forEach(function (btn) {
      btn.addEventListener('click', function () {
            window.stepperForm.next();
      })
});*/

function delVolume(btn) {
      var btnIdDelVolume = $(btn).attr('id');
      $(btn).closest("tr").remove();
      $("#descricao-"+btnIdDelVolume).remove();
      $("#altura-"+btnIdDelVolume).remove();
      $("#largura-"+btnIdDelVolume).remove();
      $("#profundidade-"+btnIdDelVolume).remove();
      $("#peso-"+btnIdDelVolume).remove();
      $("#empilhamento_maximo-"+btnIdDelVolume).remove();
};


function saveSale(etapa) {
      var formData = [];
      var action = "create";

      var contentType = "application/x-www-form-urlencoded";
      var processData = true;

      if(etapa == 1) {
            if($("#cliente").val() == "") {
                  if($("#cliente").val() == "" || $("#setEstoque").val() == "" || $("#vendedor").val() == "" || $("#tabelapreco").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>Cliente</b> para continuar.</p>");
                        $("#modal-msg-error").modal('show');
                        return false;
                  }
            } else {
                  if($("#nome").val() == "" || $("#marca").val() == "" || $("#fornecedor").val() == "") {
                        $("#modal-msg-error").find('.modal-title').html("Atenção");
                        $("#modal-msg-error").find('.modal-body').html("<p>Preencha o campo <b>nome</b>, <b>marca</b> e <b>fornecedor</b> para continuar.</p>");
                        $("#modal-msg-error").modal('show');
                        return false;
                  }
            }

            formData = $("#desc-form").serializeArray();

            if($("#product_id").val() != "") {
                  action = "edit";
                  formData.push({"name": "product_id", "value": $("#product_id").val()});
            }

            formData.push({"name": "action", "value": action});
            formData.push({"name": "type", "value": $("#type").val()});

            $('<input>').attr({
                type: 'hidden',
                id: 'action',
                name: 'action',
                value: action
            }).appendTo('#desc-form');

            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: "simple"
            }).appendTo('#desc-form');
      }

      if(etapa == 2) {
            formData.push({"name": "sales_id", "value": $("#sales_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
      }

      if(etapa == 3) {
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'sales_id',
                value: $("#sales_id").val()
            }).appendTo('#servicos-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'type',
                value: $("#type").val()
            }).appendTo('#servicos-form');
            $('<input>').attr({
                type: 'hidden',
                id: 'type',
                name: 'etapa',
                value: etapa
            }).appendTo('#servicos-form');

            var formData = new FormData();

            var form_data = $("#servicos-form").serializeArray();
            $.each(form_data, function (key, input) {
                formData.append(input.name, input.value);
            });

            var file_data = $('input[name="manual_file"]')[0].files;
            for (var i = 0; i < file_data.length; i++) {
                formData.append("manual", file_data[i]);
            }

            contentType = false;
            processData = false;
      }

      if(etapa == 4) {
            formData = $("#volumes-form").serializeArray();
            formData.push({"name": "product_id", "value": $("#product_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
      }

      if(etapa == 5) {
            formData.push({"name": "sales_id", "value": $("#sales_id").val()});
            formData.push({"name": "type", "value": $("#type").val()});
            if($('#divErrorMsgs').is(":visible")) {
                  formData.push({"name": "ativo", "value": false});
                  formData.push({"name": "situacao_dropship", "value": "RASCUNHO"});
            } else {
                  formData.push({"name": "ativo", "value": true});
                  formData.push({"name": "situacao_dropship", "value": "EM_APROVACAO"});
            }
      }

      if(etapa != 3)
            formData.push({"name": "etapa", "value": etapa});

      $.ajax({
            url: base_url + "/sales/api_post",
            type: 'post',
            contentType: contentType,
            processData: processData,
            data: formData,
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            obj = JSON.parse(data);
            if(obj.erro == false) {
                  $("#sales_id").val(obj.data.id);

                  if(etapa == 1) {
                        $("#action").val('edit');
                  }
                  if(etapa == 5) {
                        window.location.href = base_url + "/sales";
                        return false;
                  }

                  $(".overlay").addClass('d-none');
                  stepper.next();
            } else {
                  $(".overlay").addClass('d-none');
                  $("#modal-msg-error").find('.modal-title').html("Houve um erro no cadastro");
                  $("#modal-msg-error").find('.modal-body').html("<p>"+obj.msg+"</p>");
                  $("#modal-msg-error").modal('show');
                  return false;
            }
      });

}

function getEmpresa() {
      $( "#modal-empresa" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-empresa' ) ) {
            var dt_empresa = $("#datatable-empresa").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 },
                        { "responsivePriority": 4, "targets": 3 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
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
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "razao_social";
                        if(data.order[0].column == 2)
                              column_to_order = "nome_fantasia";
                        if(data.order[0].column == 3)
                               column_to_order = "cnpj";
                        // if(data.order[0].column == 4)
                        //       column_to_order = "inscricao";
                        // if(data.order[0].column == 5)
                        //       column_to_order = "ativo";
                        // if(data.order[0].column == 6)
                        //       column_to_order = "data_cadastro";
      
                        var params_get = {};
      
                        api_get('/empresa/', params_get).then(response => {
                              
                              console.log(response)
                              const objs = [];
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.razao_social);
                                    obj.push(value.nome_fantasia);
                                    obj.push(value.cnpj);
                                    obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };

                              callback(json_data);
                        })
                  },
            });
      }

      $('#datatable-empresa tbody').on('click', 'tr', function () {
            $("input[name='filial_id']").val(dt_empresa.row( this ).data()[0]);
            $("input[name='filial']").val(dt_empresa.row( this ).data()[1]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-empresa" ).modal( "hide" );
      });
}

function getCliente() {
      $( "#modal-cliente" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-cliente' ) ) {
            var dt_cliente = $("#datatable-cliente").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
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
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "tipo";
                        if(data.order[0].column == 2)
                              column_to_order = "nome";
                        if(data.order[0].column == 3)
                              column_to_order = "doc";
                        if(data.order[0].column == 4)
                              column_to_order = "ativo";
                        if(data.order[0].column == 5)
                              column_to_order = "data_cadastro";
      
                        var params_get = {};
      
                        api_get('/cliente/', params_get).then(response => {
                              const objs = [];
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push((value.tipo == "F") ? "Física" : "Jurídica");
                                    obj.push(value.nome);
                                    obj.push(value.doc);
                                    obj.push((value.ativo == "S") ? "Sim" : "Não");
                                    obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };

                              callback(json_data);
                        })
                  },
            });
      }

      $('#datatable-cliente tbody').on('click', 'tr', function () {
            $("input[name='cliente_id']").val(dt_cliente.row( this ).data()[0]);
            $("input[name='cliente']").val(dt_cliente.row( this ).data()[2]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-cliente" ).modal( "hide" );
      });
}

$( "#cliente" ).focus(function() {
      getCliente();
});

function getEditCliente() {
      $( "#modal-editcliente" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-editcliente' ) ) {
            var dt_cliente = $("#datatable-editcliente").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": {
                        "url": base_url + "/sales/api_get_cliente", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-editcliente tbody').on('click', 'tr', function () {
            $("input[name='editcliente']").val(dt_editcliente.row( this ).data()[0]);
            $("input[name='editcliente']").val(dt_editcliente.row( this ).data()[1] + " - " + dt_editcliente.row( this ).data()[2]);
            //$(".class_fiscal_desc").html("<small>"+dt_class_fiscal.row( this ).data()[1] + " - " + dt_class_fiscal.row( this ).data()[2]+"</small>");
            $( "#modal-editcliente" ).modal( "hide" );
      });
}

$( "#categoria_sax" ).focus(function() {
      getCategoria();
});

function getSetEstoque() {
      $( "#modal-setEstoque" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-setEstoque' ) ) {
                  var dt_setEstoque = $("#datatable-setEstoque").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  "searching": true,
                  "aaSorting": [ [0,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": {
                        "url": base_url + "/sales/api_get_estoque", 
                        "dataType": "json", 
                        "type":"post", 
                        /*"data":{type: "list"}*/
                  },
            });
      }

      $('#datatable-setEstoque tbody').on('click', 'tr', function () {
            $("input[name='setEstoque_id']").val(dt_setEstoque.row( this ).data()[0]);
            $("input[name='cliente']").val(dt_cliente.row( this ).data()[0] + " - " + dt_cliente.row( this ).data()[1] + " - " + dt_setEstoque.row( this ).data()[2]);
            $( "#modal-setEstoque" ).modal( "hide" );
      });
}

function getEstoque() {
      $( "#modal-setEstoque .modal-title" ).html( "Setor Estoque" );
      $( "#modal-setEstoque" ).modal( "show" );
      //$( "#sales_id" ).val( id );

      if ( $.fn.DataTable.isDataTable( '#datatable-dt_setEstoque' ) ) {
            $("#datatable-dt_setEstoque").DataTable().MakeCellsEditable("destroy");
            $("#datatable-dt_setEstoque").DataTable().clear().destroy();
      }
       
      var dt_setEstoque = $("#datatable-dt_setEstoque").DataTable({
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
            ],
            "lengthChange": true, 
            "pageLength" : 10,
            "lengthMenu": [ 10, 25, 50, 75, 100 ],
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "processing": true,
            "serverSide": true,
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "nome";

                  var params_get = {}

                  api_get('/setor/', params_get).then(response => {
                        const objs = [];
                        $.each(response.data, function (index, value) {
                              let obj = [];
                              obj.push(value.codigo);
                              obj.push(value.nome);
                              objs.push(obj);
                        });
                        var json_data = {
                              "draw"            : data.draw,  
                              "recordsTotal"    : response.total,  
                              "recordsFiltered" : response.total, 
                              "data"            : objs
                        };
                        
                        callback(json_data);
                  })
            }
      });

      $('#datatable-dt_setEstoque tbody').on('click', 'tr', function () {
            $("input[name='setor_id']").val(dt_setEstoque.row( this ).data()[0]);
            $("input[name='setor']").val(dt_setEstoque.row( this ).data()[1]);
            $( "#modal-setEstoque" ).modal( "hide" );
      });
}

$( "#setEstoque" ).focus(function() {
      getEstoque();
});

function getVendedor() {
      $( "#modal-vendedor" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-vendedor' ) ) {
                  var dt_vendedor = $("#datatable-vendedor").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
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
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "nome";
                        if(data.order[0].column == 2)
                              column_to_order = "apelido";
                        if(data.order[0].column == 3)
                              column_to_order = "cidade";
                        if(data.order[0].column == 4)
                              column_to_order = "estado";
                        if(data.order[0].column == 5)
                              column_to_order = "tipo";
                        if(data.order[0].column == 6)
                              column_to_order = "ativo";
      
                        var params_get = {};
      
                        api_get('/colaborador/', params_get).then(response => {
                              const objs = [];
                              
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.nome);
                                    obj.push(value.apelido);
                                    obj.push(value.cidade);
                                    obj.push(value.estado);
                                    obj.push((value.tipo == "V") ? "Vendedor" : "Funcionário");
                                    obj.push((value.ativo == "S") ? "Sim" : "Não");
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };
                              
                              callback(json_data);
                        })
                  }
            });
      }

      $('#datatable-vendedor tbody').on('click', 'tr', function () {
            $("input[name='vendedor_id']").val(dt_vendedor.row( this ).data()[0]);
            $("input[name='vendedor']").val(dt_vendedor.row( this ).data()[1]);
            $( "#modal-vendedor" ).modal( "hide" );
      });
}

function getCentroCusto() {
      $( "#modal-centro_custo" ).modal( "show" );

      if ( ! $.fn.DataTable.isDataTable( '#datatable-centro_custo' ) ) {
                  var dt_centro_custo = $("#datatable-centro_custo").DataTable({
                  "responsive": true, 
                  "select": true,
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 1 },
                        { "responsivePriority": 3, "targets": 2 }
                  ],
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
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
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "nome";
      
                        var params_get = {};
      
                        api_get('/centro_custo/', params_get).then(response => {
                              const objs = [];
                              
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.nome);
                                    objs.push(obj);
                              });
                              var json_data = {
                                    "draw"            : data.draw,  
                                    "recordsTotal"    : response.total,  
                                    "recordsFiltered" : response.total, 
                                    "data"            : objs
                              };
                              
                              callback(json_data);
                        })
                  }
            });
      }

      $('#datatable-centro_custo tbody').on('click', 'tr', function () {
            $("input[name='centro_custo_id']").val(dt_centro_custo.row( this ).data()[0]);
            $("input[name='centro_custo']").val(dt_centro_custo.row( this ).data()[1]);
            $( "#modal-centro_custo" ).modal( "hide" );
      });
}

function getTabPreco() {
      $( "#modal-tabpreco" ).modal( "show" );

      if ( $.fn.DataTable.isDataTable( '#datatable-tabpreco' ) ) {
            $("#datatable-tabpreco").DataTable().clear().destroy();
      }

      var dt_tabPreco = $("#datatable-tabpreco").DataTable({
            "responsive": true, 
            "select": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 }
            ],
            "lengthChange": true, 
            "pageLength" : 10,
            "lengthMenu": [ 10, 25, 50, 75, 100 ],
            "autoWidth": false,
            "ordering": false,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "aaSorting": [ [0,'asc'] ],
            "processing": true,
            "ajax": {
                  "url": base_url + "/products/api_get_tabpreco", 
                  "dataType": "json", 
                  "type": "post",
                  "data": {grupo_id: $("input[name='tabpreco_id']").val()}
            },
      });

      $('#datatable-tabpreco tbody').on('click', 'tr', function () {
            $("input[name='tabpreco_id']").val(dt_tabPreco.row( this ).data()[0]);
            $("input[name='tabprecoa']").val(dt_tabPreco.row( this ).data()[1]);
            $( "#modal-tabpreco" ).modal( "hide" );
      });
}

function modalProduto(){
      $('#produto_ref').val('')
      $('#produto_id').val('')
      $('#m_quantidade').val(1)
      $('#modal-produto').modal('show')
}

function modalProdutoSalvar(){
      let id = $('#produto_id').val()
      let quantidade = $('#m_quantidade').val()

      api_get('/produto/'+id, {}).then(response => {
            let tr = $("<tr id='"+response.codigo+"'>")
            
            let td = $('<td>').text(response.codigo)
            td.append($("<input type='hidden' class='produtos_id'>").val(response.codigo))
            td.append($("<input type='hidden' class='produtos_qtd'>").val(quantidade))
            
            let btnRemove = $("<a href='javascript:void(0)' onclick='produtoRemove(\""+response.codigo+"\")'>")
            btnRemove.addClass("text-danger")
            btnRemove.html($("<i class='fas fa-trash'>"))

            tr.append(td)
            tr.append($('<td>').text(response.descricao))
            tr.append($('<td>').text(quantidade))
            tr.append($('<td>').text('UNID'))
            tr.append($('<td>').text(0))
            tr.append($('<td>').text(0))
            tr.append($('<td>').append(btnRemove))

            $('#datatable-produtos').append(tr)
            
            $('#modal-produto').modal('hide')
      })
}

function produtoRemove(id){
      $('#'+id).remove()
}

function getProdutos() {
      $( "#modalAddProduct" ).modal( "show" );
      if ( ! $.fn.DataTable.isDataTable( '#datatable-add_product' ) ) {
            var dt_add = $("#datatable-add_product").DataTable({
                  "responsive": true, 
                  "lengthChange": true, 
                  "pageLength" : 10,
                  "lengthMenu": [ 10, 25, 50, 75, 100 ],
                  "autoWidth": false,
                  "ordering": true,
                  "language": {
                        "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
                  },
                  'columnDefs': [
                        { "responsivePriority": 1, "targets": 1 },
                        { "responsivePriority": 2, "targets": 2 },
                        { "responsivePriority": 3, "targets": 3 }
                  ],
                  "searching": true,
                  "aaSorting": [ [1,'asc'] ],
                  "processing": true,
                  "serverSide": true,
                  "ajax": async (data, callback) => {
                        var column_to_order = "";
                        if(data.order[0].column == 0)
                              column_to_order = "codigo";
                        if(data.order[0].column == 1)
                              column_to_order = "descricao";
                        if(data.order[0].column == 2)
                              column_to_order = "ativo";
                        if(data.order[0].column == 3)
                              column_to_order = "data_cadastro";
      
                        var params_get = {};
      
                        api_get('/produto/', params_get).then(response => {
                              const objs = [];
                              
                              $.each(response.data, function (index, value) {
                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.descricao);
                                    obj.push((value.ativo == "S") ? "Sim" : "Não");
                                    obj.push((moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : "");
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

            $('#datatable-add_product tbody').on('click', 'tr', function () {
                  $("#produto").val(dt_add.row( this ).data()[2]);
                  $("#produto_id").val(dt_add.row( this ).data()[0]);
                  $("#produto_ref").val(dt_add.row( this ).data()[1]);
                  $("#produto_desc").val(dt_add.row( this ).data()[2]);
                  $( "#modalAddProduct" ).modal( "hide" );
            });

      }
}

function delProduto(btn) {
      var btnIdDelProd = $(btn).attr('id');
      $(btn).closest("tr").remove();
};

function addTabProduto() {
      if($("#produto_id").val() == "") {
            alert("Selecione um produto.");
      return;
      };

      if( Number.isInteger(parseInt($("#quantidade").val())) == false || parseInt($("#qtd_produto").val()) <= 0 ) {
            alert("A quantidade não pode ser 0.");
            return;
      };

      if($("#vlrunit").val() == "") {
            alert("O valor unitário não pode ser 0.");
            return;
      };
      dt_list.row.add([$("#produto_id").val(), $("#produto_ref").val(), $("#produto_desc").val(), $("#quantidade").val(), $("#vlrunit").val(), '<div class="btn-group"><button type="button" class="btn btn-danger" id="'+$("#produto_id").val()+'" onclick="delProduto(this)"><i class="fas fa-trash"></i></button></div>']).draw();
      
      $("#produto").val('');
      $("#produto_id").val('');
      $("#produto_ref").val('');
      $("#produtos_desc").val('');
      $("#quantidade").val('');
      $("#vlrunit").val('');

};

function save(){
      let erro = false

      $('.form-control').removeClass('is-invalid')

      if($('#filial_id').val() == ''){
            $('#filial').addClass('is-invalid')
            erro = true;
      }
      // data_cadastro
      if($('#hora_cadastro').val() == ''){
            $('#hora_cadastro').addClass('is-invalid')
            erro = true;
      }
      if($('#cliente_id').val() == ''){
            $('#cliente').addClass('is-invalid')
            erro = true;
      }
      if($('#vendedor_id').val() == ''){
            $('#vendedor').addClass('is-invalid')
            erro = true;
      }
      if($('#previsao_entrega').val() == ''){
            $('#previsao_entrega').addClass('is-invalid')
            erro = true;
      }
      if($('#hora_previsao').val() == ''){
            $('#hora_previsao').addClass('is-invalid')
            erro = true;
      }
      // setEstoque_id
      // centro_custo_id
      // tipo_pedido_id
      // tabela

      console.log($('.produtos_id'))
      // lista_produto_qtd
      
      if(!erro){
      let pedido = {
                  codigo: $('#codigo').val(),
                  id_interna: $('#id_interna').val(),
                  cliente: $('#cliente').val(),
                  /*
                  "logradouro": "MARQUES DE SAO VICENTE",
                  "numero": "1619",
                  "complemento": "Sala 2211 - Mercadocar",
                  "bairro": "VARZEA DA BARRA FUNDA",
                  "cidade": "SAO PAULO",
                  "estado": "SP",
                  "cep": "01139-003",
                  "situacao": "AI",
                  "data_cancelamento": null,
                  */
                  contato: $('#contato').val(),
                  "frete": "C",
                  "tabela": "1",
                  "destacar": "N",
                  "data_inicio_separacao": null,
                  "tipo_pedido": 0,
                  "status": 0,
                  filial: $('#filial_id').val(),
                  vendedor: $('#vendedor').val(),
                  "transportadora": 906,
                  "forma_pagamento": 4,
                  "setor": 5,
                  "total_servico": "0.00",
                  "per_desconto_servico": null,
                  "total_produtos": "571.20",
                  "per_desconto_produto": "0.00",
                  "valor_frete": "87.73",
                  "outras_despesas": "0.00",
                  "total_geral": "658.93",
                  "peso_bruto": "65.80",
                  "peso_liquido": "65.80",
                  "quantidade": 2,
                  "pis_dest": "0.00",
                  "pis_subtr": "0.00",
                  "confins_dest": "0.00",
                  "confins_subtr": "0.00",
                  "valor_fcp": "0.00",
                  "valor_icms_rec": "0.00",
                  "valor_icms_sub": "0.00",
                  "base_icms_sub": "0.00",
                  "base_fcp": "0.00",
                  "tributos": "N",
                  "data_cadastro": "2023-02-15",
                  "hora_cadastro": "18:19:00",
                  "data_pedido": "2023-02-22",
                  "hora_pedido": "09:39:39",
                  "data_aprov": "2023-02-22",
                  "hora_aprov": "09:39:39",
                  "previsao_entrega": "2023-02-27",
                  "data_prazo_faturamento": "2023-02-26",
                  "ultima_atualizacao": "2023-02-22 12:39:46",
                  "data_atualizacao_integracao": "1899-12-30 00:00:00",
                  "lig_id_usuario": 1,
                  "observacoes": "",
                  "observacoes2": ""
            }
      }
}