import { api_get } from "../helpers/api/get.js";

var dataTable;

function isMobileDevice() {
    return (typeof window.orientation !== "undefined") || 
           (navigator.userAgent.indexOf('IEMobile') !== -1) ||
           (window.innerWidth <= 768);
}

// Renderização de cards para visualização mobile
function renderCards(data, total, currentPage, pageLength) {
    const container = $('#cards-container');
    container.empty();

    if (!data || data.length === 0) {
        container.html(`
            <div class="col-12 text-center py-4">
                <p class="text-muted"><i class="fas fa-box-open fa-2x mb-2 d-block"></i>Nenhum produto encontrado</p>
            </div>
        `);
        $('#cards-pagination').html('');
        return;
    }

    data.forEach(item => {
        const codigo = item[0] || '-';
        const referencia = item[1] || '-';
        const ean = item[2] || '-';
        const descricao = item[3] || 'Sem descrição';
        const dataCadastro = item[4] || '-';
        const custo = item[5] || '-';
        const statusBadge = item[6] || '';
        const situacao = item[7] || '';
        const acoesHtml = item[8] || '';
        const fotoHtml = item[9] || '';
        const marca = item[10] || '-';

        const card = `
            <div class="col-12 mb-3">
                <div class="card shadow-sm border">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                        <span class="font-weight-bold">Cód: ${codigo}</span>
                        <div>${statusBadge}</div>
                    </div>
                    <div class="card-body">
                        <div class="d-flex align-items-center mb-2">
                            ${fotoHtml ? `<div class="mr-3 flex-shrink-0">${fotoHtml}</div>` : ''}
                            <div class="flex-grow-1" style="min-width: 0;">
                                <h6 class="font-weight-bold mb-1 text-dark text-truncate" title="${descricao}">${descricao}</h6>
                                <p class="mb-0 text-muted small"><strong>Marca:</strong> ${marca}</p>
                            </div>
                        </div>
                        <div class="row pt-2 border-top">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Referência:</strong> ${referencia}</p>
                                <p class="mb-1"><strong>EAN:</strong> ${ean}</p>
                                ${situacao ? `<p class="mb-1"><strong>Situação:</strong> ${situacao}</p>` : ''}
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Custo:</strong> <span class="text-success font-weight-bold">${custo}</span></p>
                                <p class="mb-1"><strong>Data Cadastro:</strong> ${dataCadastro}</p>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer bg-light d-flex justify-content-end">
                        ${acoesHtml}
                    </div>
                </div>
            </div>
        `;
        container.append(card);
    });

    renderCardsPagination(total, currentPage, pageLength);
}

// Renderização da paginação mobile
function renderCardsPagination(total, currentPage, pageLength) {
    const totalPages = Math.ceil(total / pageLength);

    if (totalPages <= 1) {
        $('#cards-pagination').html('');
        return;
    }

    let paginationHtml = `
        <div id="mobile-pagination">
            <a href="#" class="paginate_button previous ${currentPage === 0 ? 'disabled' : ''}" data-page="${currentPage - 1}">
                <i class="fas fa-chevron-left"></i>
            </a>
    `;

    if (totalPages > 0) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === 0 ? 'current' : ''}" data-page="0">1</a>
        `;
    }

    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);

    if (endPage - startPage < 4 && totalPages > 5) {
        if (currentPage < 3) {
            endPage = Math.min(4, totalPages - 1);
        } else if (currentPage > totalPages - 4) {
            startPage = Math.max(totalPages - 5, 1);
        }
    }

    if (startPage > 1) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }

    for (let i = startPage; i <= endPage; i++) {
        if (i > 0 && i < totalPages - 1) {
            paginationHtml += `
                <a href="#" class="paginate_button ${i === currentPage ? 'current' : ''}" data-page="${i}">${i + 1}</a>
            `;
        }
    }

    if (endPage < totalPages - 2) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }

    if (totalPages > 1) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === totalPages - 1 ? 'current' : ''}" data-page="${totalPages - 1}">${totalPages}</a>
        `;
    }

    paginationHtml += `
            <a href="#" class="paginate_button next ${currentPage >= totalPages - 1 ? 'disabled' : ''}" data-page="${currentPage + 1}">
                <i class="fas fa-chevron-right"></i>
            </a>
        </div>
    `;

    $('#cards-pagination').html(paginationHtml);
}

// Gerenciamento de cliques na paginação mobile
$(document).on('click', '#mobile-pagination a.paginate_button:not(.disabled)', function(e) {
    e.preventDefault();
    e.stopPropagation();

    const page = parseInt($(this).data('page'));
    if (!isNaN(page) && page >= 0 && dataTable) {
        dataTable.page(page).draw('page');
        $('html, body').animate({
            scrollTop: $('#cards-view').offset().top - 20
        }, 300);
    }
    return false;
});

// Atualizar visualização no resize
$(window).on('resize', function() {
    const isMobileNow = isMobileDevice();
    const currentlyMobile = !$("#cards-view").hasClass('d-none');

    if (isMobileNow !== currentlyMobile) {
        location.reload();
    }
});

$(document).ready(function() {
      // Placeholder com instrução no modal de busca
      $("#modalFiltroList input[name='qtxt']").attr("placeholder", "Código, descrição, cód. barras, marca...");

      $( "body" ).keydown(function(e){
          var keyCode = e.keyCode || e.which;
          if(keyCode == 119)
              $("#modalFiltroList").modal('show');
      });

      toastr.options = {
            "closeButton": false,
            "debug": false,
            "newestOnTop": false,
            "positionClass": "toast-top-right",
            "progressBar": true,
            "preventDuplicates": false,
            "showDuration": "300",
            "hideDuration": "1000",
            "timeOut": "5000",
            "extendedTimeOut": "1000",
            "showEasing": "swing",
            "hideEasing": "linear",
            "showMethod": "fadeIn",
            "hideMethod": "fadeOut"
      };

      if ($.fn.inputmask) {
            $('#data_inicial').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });
            $('#data_final').inputmask('dd/mm/yyyy', { 'placeholder': 'dd/mm/yyyy' });
      }

      const mobileView = isMobileDevice();

      if (mobileView) {
            $("#datatable").addClass('d-none');
            $("#cards-view").removeClass('d-none');

            dataTable = init_datatable();

            dataTable.on('draw', function() {
                  const data = dataTable.rows({search: 'applied'}).data();
                  const info = dataTable.page.info();

                  renderCards(
                        Array.from(data),
                        info.recordsTotal,
                        info.page,
                        info.length
                  );
            });
      } else {
            dataTable = init_datatable();
      }

      $( "#btnBuscar" ).click(function() {
            dataTable.clear().draw();
      });

      $( "#btnLimparBusca" ).click(function() {
            $( "#modalFiltroList" ).find('input:text, input:password, input:file, select, textarea')
              .each(function() {
                  $(this).val('');
              });
            dataTable.clear().draw();
      });

      function init_datatable() {
            const baseUrlApi = (typeof api_url !== 'undefined' ? api_url : (window.api_url || ''));

            return $("#datatable").DataTable({
                  "responsive": true, 
                  "columnDefs": [
                        { "responsivePriority": 1, "targets": 0 },
                        { "responsivePriority": 2, "targets": 3 },
                        { "responsivePriority": 3, "targets": 4 },
                        { "responsivePriority": 4, "targets": 2 },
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
                  "serverSide": true,
                  "aaSorting": [ [0,'desc'] ],
                  "ajax": async (data, callback) => {
                        var column_to_order = "codigo";
                        if (data.order && data.order.length > 0) {
                              var colIdx = data.order[0].column;
                              if (colIdx === 0) column_to_order = "codigo";
                              else if (colIdx === 1) column_to_order = "num_original";
                              else if (colIdx === 2) column_to_order = "num_fabricante";
                              else if (colIdx === 3) column_to_order = "descricao";
                              else if (colIdx === 4) column_to_order = "data_cadastro";
                              else if (colIdx === 5) column_to_order = "custo_medio";
                              else if (colIdx === 6) column_to_order = "ativo";
                        }

                        var params_get = {
                              offset: data.start,
                              limit: data.length,
                              ordem: JSON.stringify([{ campo: column_to_order, ordem: (data.order && data.order.length > 0 ? data.order[0].dir : 'desc') }]),
                              texto: $("input[name=qtxt]").val() || "",
                              ativo: $("select[name=status]").val() || $("select[name=ativo]").val() || "",
                              marca: $("select[name=marca]").val() || "",
                              data_inicial: (window.moment && moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : "",
                              data_final: (window.moment && moment($("input[name=data_final]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_final]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : ""
                        };

                        api_get('/produto/', params_get).then(response => {
                              const objs = [];
                              const produtosList = response.data || [];

                              $.each(produtosList, function(index, value) {
                                    let precoVal = value.tabela?.produto?.preco ?? (value.preco ?? value.ultimo_custo ?? 0);
                                    let precoFormatado = (precoVal && Number(precoVal) > 0)
                                          ? 'R$ ' + parseFloat(precoVal).toFixed(2).replace('.', ',')
                                          : '-';
                                    let marcaNome = value.marca_nome || (value.marca ? value.marca.descricao : '') || '-';
                                    let fotoImg = '<img src="' + baseUrlApi + '/produto/foto/' + value.codigo + '" style="width: 44px; height: 44px; object-fit: contain;" class="img-thumbnail" onerror="this.onerror=null; this.src=\'/dist/img/no-image.png\';">';

                                    let btn = '<div class="btn-group">' +
                                          '<a href="' + base_url + '/general/products/view/' + value.codigo + '" class="btn btn-default btn-sm">Ver</a>' +
                                          '<button type="button" class="btn btn-default btn-sm dropdown-toggle dropdown-icon" data-toggle="dropdown" data-display="static" aria-expanded="false">' +
                                          '<span class="sr-only">Toggle Dropdown</span>' +
                                          '</button>' +
                                          '<div class="dropdown-menu dropdown-menu-right" role="menu">' +
                                          '<a class="dropdown-item" href="' + base_url + '/general/products/edit_simple/' + value.codigo + '"><i class="fas fa-edit mr-1"></i> Editar</a>';
                                    if (value.grade && value.grade != 0) {
                                          btn += '<a class="dropdown-item" href="' + base_url + '/general/products/edit_configurable/' + value.grade + '"><i class="fas fa-layer-group mr-1"></i> Grade</a>';
                                    }
                                    btn += '<a class="dropdown-item" href="' + base_url + '/general/products/integrations/' + value.codigo + '/simple"><i class="fas fa-sync mr-1"></i> Integrações</a>' +
                                          '</div></div>';

                                    let obj = [];
                                    obj.push(value.codigo);
                                    obj.push(value.num_original || value.outro_cod || '-');
                                    obj.push(value.num_fabricante || '-');
                                    obj.push(value.descricao || '-');
                                    obj.push((window.moment && moment(value.data_cadastro).isValid()) ? moment(value.data_cadastro).format('DD/MM/YYYY') : '-');
                                    obj.push(precoFormatado);
                                    obj.push((value.ativo == "S" || value.status == "1") ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>');
                                    obj.push(value.situacao_dropship || 'Disponível');
                                    obj.push(btn);
                                    obj.push(fotoImg);
                                    obj.push(marcaNome);
                                    objs.push(obj);
                              });

                              callback({
                                    draw: data.draw,
                                    recordsTotal: response.total || 0,
                                    recordsFiltered: response.total || 0,
                                    data: objs
                              });
                        }).catch(err => {
                              console.error("Erro ao buscar produtos:", err);
                              callback({
                                    draw: data.draw,
                                    recordsTotal: 0,
                                    recordsFiltered: 0,
                                    data: []
                              });
                        });
                  }
            });
      }
});

function myCallbackFunction(updatedCell, updatedRow, oldValue) {
      $.ajax({
            url: base_url + "/products/api_post_estoques",
            type: 'post',
            data: { produto_id: $("#produto_id").val(), setor_estoque_id: updatedRow.data().DT_RowId, atual: oldValue, novo: updatedCell.data() },
            beforeSend: function( xhr ) {
                  $(".overlay").removeClass('d-none');
            }
      })
      .done(function( data ) {
            let obj = JSON.parse(data);
            if(obj.erro == false) {
                  toastr["success"]("Estoque do produto "+$("#produto_id").val()+" alterado.", "Sucesso");
            } else {
                  toastr["error"](obj.msg, "Erro");
            }
            $( "#modal-estoque" ).modal( "hide" );
            $(".overlay").addClass('d-none');
            return false;
      });
}

function getEstoque(id) {
      $( "#modal-estoque .modal-title" ).html( "Estoque do produto " + id );
      $( "#modal-estoque" ).modal( "show" );
      $( "#produto_id" ).val( id );

      if ( $.fn.DataTable.isDataTable( '#datatable-dt_estoque' ) ) {
            $("#datatable-dt_estoque").DataTable().MakeCellsEditable("destroy");
            $("#datatable-dt_estoque").DataTable().clear().destroy();
      }
       
      var dt_estoque = $("#datatable-dt_estoque").DataTable({
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 3 },
                  { "responsivePriority": 4, "targets": 4 },
                  { "responsivePriority": 5, "targets": 2 },
                  { "responsivePriority": 6, "targets": 5 }
            ],
            "columns": [
                  { data: 'setor' },
                  { data: 'atual' },
                  { data: 'vendido' },
                  { data: 'comprado' },
                  { data: 'real' },
                  { data: 'reservado' },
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
            "ajax": {
                  "url": base_url + "/products/api_get_estoque", 
                  "dataType": "json", 
                  "type":"post", 
                  "data": { product_id: id },
            },
      });

      dt_estoque.MakeCellsEditable({
            "onUpdate": myCallbackFunction,
            "columns": [1],
            "confirmationButton": { 
                  "confirmCss": 'btn-edit-confirm-datatable',
                  "cancelCss": 'btn-edit-cancel-datatable'
            },
            "inputTypes": [
                  {
                      "column": 1,
                      "type": "number",
                      "options": null
                  }
            ]
      });
}

window.getEstoque = getEstoque;
window.myCallbackFunction = myCallbackFunction;