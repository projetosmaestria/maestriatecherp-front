import { api_get } from "../../../helpers/api/get.js";
import { api_put } from "../../../helpers/api/put.js";
import { api_post } from "../../../helpers/api/post.js";

function isMobileDevice() {
  return window.matchMedia("(max-width: 767px)").matches;
}

function get_params_modal() {
  var params = {
    responsive: true,
    lengthChange: true,
    pageLength: 10,
    autoWidth: false,
    ordering: true,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
    },
    searching: true,
    processing: true,
    serverSide: true,
    columnDefs: [
      { responsivePriority: 1, targets: 0 },
      { responsivePriority: 2, targets: 1 },
      { responsivePriority: 3, targets: 2 },
      { responsivePriority: 4, targets: 3 },
      { responsivePriority: 5, targets: 4 },
      { responsivePriority: 6, targets: 5 },
      { responsivePriority: 7, targets: 6 },
      { responsivePriority: 8, targets: 7 },
      { responsivePriority: 9, targets: 8 },
    ],
    lengthMenu: [
      [10, 25, 50],
      [10, 25, 50],
    ],
    aaSorting: [[0, "desc"]],
    ajax: async (data, callback) => {
      var column_to_order = "";
      if (data.order[0].column == 0) column_to_order = "codigo";
      if (data.order[0].column == 1) column_to_order = "data_abertura";
      if (data.order[0].column == 2) column_to_order = "hora_abertura";
      if (data.order[0].column == 3) column_to_order = "data_fechamento";
      if (data.order[0].column == 4) column_to_order = "hora_fechamento";
      if (data.order[0].column == 5) column_to_order = "fatur_entrada";
      if (data.order[0].column == 6) column_to_order = "situacao";
      if (data.order[0].column == 7) column_to_order = "usuario";
      if (data.order[0].column == 8) column_to_order = "origem";

      var params_get = {
        offset: data.start,
        limit: data.length,
        ordem: JSON.stringify([
          { campo: column_to_order, ordem: data.order[0].dir },
        ]),
        texto: data.search.value,
        situacao: "A",
      };

      api_get("/lote_montagem/", params_get).then((response) => {
        const objs = [];

        $.each(response.data, function (index, value) {
          let obj = [];
          obj.push(value.codigo);
          obj.push(
            moment(value.data_abertura).isValid()
              ? moment(value.data_abertura).format("DD/MM/YYYY")
              : ""
          );
          obj.push(value.hora_abertura);
          obj.push(
            moment(value.data_fechamento).isValid()
              ? moment(value.data_fechamento).format("DD/MM/YYYY")
              : ""
          );
          obj.push(value.hora_fechamento);
          obj.push(value.fatur_entrada);
          obj.push(value.situacao);
          obj.push(value.usuario.nome);
          obj.push(value.origem);
          objs.push(obj);
        });
        var json_data = {
          draw: data.draw,
          recordsTotal: response.total,
          recordsFiltered: response.total,
          data: objs,
        };
        callback(json_data);
      });
    },
  };
  return params;
}

function get_params_list() {
  var params = {
    responsive: true,
    lengthChange: true,
    pageLength: 10,
    autoWidth: false,
    ordering: true,
    language: {
      url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
    },
    searching: true,
    processing: true,
    serverSide: true,
    columnDefs: [
      {
        responsivePriority: 1,
        targets: 0,
        checkboxes: { selectRow: true },
        orderable: false,
      },
      { responsivePriority: 2, targets: 1 },
      { responsivePriority: 3, targets: 2 },
      { responsivePriority: 4, targets: 3 },
      { responsivePriority: 5, targets: 4 },
      { responsivePriority: 6, targets: 5 },
      { responsivePriority: 7, targets: 6 },
      { responsivePriority: 8, targets: 7 },
      { responsivePriority: 9, targets: 8 },
      { orderable: false, targets: [-1] },
    ],
    select: { style: "multi" },
    sDom: "Brtipl",
    buttons: [
      {
        extend: "excelHtml5",
        exportOptions: {
          columns: [":visible:not(:eq(0), :eq(-1))"],
        },
      },
      {
        extend: "csvHtml5",
        exportOptions: {
          columns: [":visible:not(:eq(0), :eq(-1))"],
        },
      },
      {
        extend: "pdfHtml5",
        exportOptions: {
          columns: [":visible:not(:eq(0), :eq(-1))"],
        },
      },
    ],
    lengthMenu: [
      [10, 25, 50, -1],
      [10, 25, 50, "Todos"],
    ],
    aaSorting: [[1, "desc"]],
    ajax: async (data, callback) => {
      var column_to_order = "";
      if (data.order[0].column == 0) column_to_order = "codigo";
      if (data.order[0].column == 1) column_to_order = "codigo";
      if (data.order[0].column == 2) column_to_order = "data_abertura";
      if (data.order[0].column == 3) column_to_order = "hora_abertura";
      if (data.order[0].column == 4) column_to_order = "data_fechamento";
      if (data.order[0].column == 5) column_to_order = "hora_fechamento";
      if (data.order[0].column == 6) column_to_order = "situacao";
      if (data.order[0].column == 7) column_to_order = "usuario";
      if (data.order[0].column == 8) column_to_order = "origem";

      // Obter valores dos filtros
      const situacao = $("select[name=situacao]").val() || "";
      const setorId = $("#setor_id").val() || "";
      const colaboradorId = $("#colaborador_id").val() || "";
      const produtoId = $("#produto_id").val() || "";
      const dataAberturaInicial =
        $("input[name=data_abertura_inicial]").val() || "";
      const dataAberturaFinal =
        $("input[name=data_abertura_final]").val() || "";
      const dataFechamentoInicial =
        $("input[name=data_fechamento_inicial]").val() || "";
      const dataFechamentoFinal =
        $("input[name=data_fechamento_final]").val() || "";

      var params_get = {
        offset: data.start,
        limit: data.length,
        ordem: JSON.stringify([
          { campo: column_to_order, ordem: data.order[0].dir },
        ]),
        texto: data.search.value,
        situacao: situacao,
        setor_id: setorId,
        colaborador_id: colaboradorId,
        produto_id: produtoId,
        data_abertura_inicial: dataAberturaInicial,
        data_abertura_final: dataAberturaFinal,
        data_fechamento_inicial: dataFechamentoInicial,
        data_fechamento_final: dataFechamentoFinal,
      };

      if (colaboradorId) {
        try {
          const response = await api_get(
            `/resp_lote/responsavel/${colaboradorId}`
          );
          if (response.data && response.data.length > 0) {
            params_get.lotes_ids = JSON.stringify(response.data);
          } else {
            callback({
              draw: data.draw,
              recordsTotal: 0,
              recordsFiltered: 0,
              data: [],
            });
            Swal.fire({
              icon: "info",
              title: "Nenhum lote encontrado",
              text: "Não foi encontrado nenhum lote de montagem para o colaborador selecionado. Por favor, tente outro filtro.",
              confirmButtonText: "OK",
            });
            return;
          }
        } catch (error) {
          console.error("Erro ao buscar lotes por responsável:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
          if (error.response && error.response.status === 404) {
            Swal.fire({
              icon: "info",
              title: "Nenhum lote encontrado",
              text: "Não foi encontrado nenhum lote de montagem para o colaborador selecionado. Por favor, tente outro filtro.",
              confirmButtonText: "OK",
            });
          }
          return;
        }
      }

      if (produtoId) {
        try {
          const response = await api_get(`/prod_lote/find/${produtoId}`);
          if (response.data && response.data.length > 0) {
            params_get.lotes_ids = JSON.stringify(response.data);
          } else {
            callback({
              draw: data.draw,
              recordsTotal: 0,
              recordsFiltered: 0,
              data: [],
            });
            Swal.fire({
              icon: "info",
              title: "Nenhum lote encontrado",
              text: "Não foi encontrado nenhum lote de montagem para o produto selecionado. Por favor, tente outro filtro.",
              confirmButtonText: "OK",
            });
            return;
          }
        } catch (error) {
          console.error("Erro ao buscar lotes por produto:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
          if (error.response && error.response.status === 404) {
            Swal.fire({
              icon: "info",
              title: "Nenhum lote encontrado",
              text: "Não foi encontrado nenhum lote de montagem para o produto selecionado. Por favor, tente outro filtro.",
              confirmButtonText: "OK",
            });
          }
          return;
        }
      }

      try {
        const response = await api_get("/lote_montagem/", params_get);
        const objs = [];

        $.each(response.data, function (index, value) {
          let obj = [];
          obj.push(value.codigo);
          obj.push(value.codigo);
          obj.push(
            moment(value.data_abertura).isValid()
              ? moment(value.data_abertura).format("DD/MM/YYYY")
              : "00/00/0000"
          );
          obj.push(value.hora_abertura);
          obj.push(
            moment(value.data_fechamento).isValid()
              ? moment(value.data_fechamento).format("DD/MM/YYYY")
              : "00/00/0000"
          );
          obj.push(value.hora_fechamento);
          obj.push(
            value.situacao == "A"
              ? '<span class="badge badge-success">Aberto</span>'
              : '<span class="badge badge-info">Fechado</span>'
          );
          obj.push(value.usuario.nome);
          obj.push(value.setor_estoque.nome);
          obj.push(
            '<div class="btn-group">' +
              '<a href="' +
              base_url +
              "/purchase/assembly_batch/view/" +
              value.codigo +
              '" class="btn btn-default">Ver</a>' +
              '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">' +
              '<span class="sr-only">Toggle Dropdown</span>' +
              "</button>" +
              '<div class="dropdown-menu" role="menu" style="">' +
              '<a class="dropdown-item" href="' +
              base_url +
              "/purchase/assembly_batch/edit/" +
              value.codigo +
              '">Editar</a>' +
              (value.situacao === "A"
                ? '<a class="dropdown-item" style="cursor: pointer;" onclick="FinalizarLote.call(this)">Finalizar Lote</a>'
                : "") +
              "</div>" +
              "</div>"
          );
          objs.push(obj);
        });
        var json_data = {
          draw: data.draw,
          recordsTotal: response.total,
          recordsFiltered: response.total,
          data: objs,
        };
        callback(json_data);
      } catch (error) {
        console.error("Erro ao buscar lotes de montagem:", error);
        callback({
          draw: data.draw,
          recordsTotal: 0,
          recordsFiltered: 0,
          data: [],
        });
        if (error.response && error.response.status === 404) {
          Swal.fire({
            icon: "info",
            title: "Nenhum lote encontrado",
            text: "Não foi encontrado nenhum lote de montagem com os filtros selecionados. Por favor, tente outros filtros.",
            confirmButtonText: "OK",
          });
        }
      }
    },
  };
  return params;
}

$(document).ready(function () {
  var dataTable;

  function initializeDataTable() {
    if (isMobileDevice()) {
      // Inicialização para dispositivos móveis
      dataTable = {
        // Implementação específica para mobile
        reload: function() {
          // Lógica para recarregar dados em dispositivos móveis
          loadMobileData(getCurrentMobileParams());
        }
      };
    } else {
      // Inicialização para desktop
      dataTable = $("#datatable").DataTable(get_params_list());
    }
  }

  function reloadDataTable() {
    if (isMobileDevice()) {
      dataTable.reload();
    } else {
      dataTable.ajax.reload();
    }
  }

  $("#modalFiltroList").on("hidden.bs.modal", function () {
    reloadDataTable();
  });

  $("#btn-limpar-filtros").on("click", function () {
    // Limpar campos de filtro
    $("select[name=situacao]").val("A");
    $("#setor_id").val("");
    $("#setor").val("");
    $("#colaborador_id").val("");
    $("#colaborador_codigo").val("");
    $("#colaborador_nome").val("");
    $("#produto_id").val("");
    $("#produto_codigo").val("");
    $("#produto_descricao").val("");
    $("input[name=data_abertura_inicial]").val("");
    $("input[name=data_abertura_final]").val("");
    $("input[name=data_fechamento_inicial]").val("");
    $("input[name=data_fechamento_final]").val("");

    // Recarregar a tabela DataTable
    reloadDataTable();
  });

  // Inicializar o DataTable
  initializeDataTable();
});

function get_html_list() {
  const mobileView = isMobileDevice();
  
  if (mobileView) {
    return `
      <div id="mobile-cards-container" class="row"></div>
      <div class="d-flex justify-content-center mt-3">
        <div id="mobile-pagination" class="dataTables_paginate paging_simple_numbers"></div>
      </div>
    `;
  } else {
    return `
      <table id="datatable" class="table table-striped">
        <thead>
          <tr>
            <th></th>
            <th>Cód.</th>
            <th>Data Abertura</th>
            <th>Hora Abertura</th>
            <th>Data Fechamento</th>
            <th>Hora Fechamento</th>
            <th>Situação</th>
            <th>Usuário</th>
            <th>Setor</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    `;
  }
}

function get_html_modal() {
  return (
    '<div class="modal fade" id="modal-dt-groups" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">' +
    '<div class="modal-dialog modal-xl" role="document">' +
    '<div class="modal-content">' +
    '<div class="modal-header">' +
    '<h5 class="modal-title">Departamentos</h5>' +
    '<button type="button" class="close" data-dismiss="modal" aria-label="Close">' +
    '<span aria-hidden="true">&times;</span>' +
    "</button>" +
    "</div>" +
    '<div class="modal-body">' +
    '<table id="datatable" class="table table-striped" style="cursor:pointer">' +
    "<thead>" +
    "<tr>" +
    "<th>Cód.</th>" +
    "<th>Descricação</th>" +
    "<th>Data de Cadastro</th>" +
    "<th>Ativo</th>" +
    "<th>Cor</th>" +
    "</tr>" +
    "</thead>" +
    "<tbody></tbody>" +
    "</table>" +
    "</div>" +
    '<div class="modal-footer">' +
    '<button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>' +
    "</div>" +
    "</div>" +
    "</div>" +
    "</div>"
  );
}

function datatable_html(is_modal = false) {
  /* gerando html para listagem em tela */
  if (is_modal == false) {
    var html = get_html_list();
  } else {
    /* gerando html para listagem em modal */
    var html = get_html_modal();
  }
  return html;
}

function datatable(is_modal = false) {
  if (is_modal) {
    return $("#datatable").DataTable(get_params_modal());
  }

  if (isMobileDevice()) {
    initializeMobileDataTable();
    return {
      ajax: { url: '' }, // Dummy para compatibilidade
      destroy: () => $('#mobile-cards-container').empty(),
      ajax: {
        url: '',
        data: getCurrentMobileParams
      },
      // Adicionar métodos para compatibilidade
      ajax: {
        reload: () => {
          const params = getCurrentMobileParams();
          loadMobileData(params, currentMobilePage);
        }
      }
    };
  } else {
    return $("#datatable").DataTable(get_params_list());
  }
}

async function handleFinalizarLoteMobile(codigoLote) {
  try {
    const { value: alterarComposicao } = await Swal.fire({
      title: 'Finalizar Lote',
      html: `Deseja alterar a composição antes de finalizar o lote <strong>#${codigoLote}</strong>?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sim, alterar composição',
      cancelButtonText: 'Não, finalizar agora',
      reverseButtons: true
    });

    if (alterarComposicao === undefined) return;

    if (alterarComposicao) {
      // Buscar produtos do lote para selecionar qual editar
      const response = await api_get(`/prod_lote/find/${codigoLote}`);
      
      if (!response.data || response.data.length === 0) {
        throw new Error('Nenhum produto encontrado neste lote');
      }

      // Criar opções para o select
      const options = response.data.map(prod => 
        `<option value="${prod.produto.codigo}">${prod.produto.codigo} - ${prod.produto.descricao}</option>`
      ).join('');

      const { value: produtoId } = await Swal.fire({
        title: 'Selecione o Produto',
        html: `
          <select id="swal-select-produto" class="form-control">
            <option value="">Selecione um produto</option>
            ${options}
          </select>
        `,
        showCancelButton: true,
        confirmButtonText: 'Editar Composição',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
          const select = document.getElementById('swal-select-produto');
          return select.value || Swal.showValidationMessage('Selecione um produto');
        }
      });

      if (produtoId) {
        await abrirModalEdicaoComposicao(produtoId, codigoLote);
      }
    } else {
      // Finalizar sem alterar composição
      await finalizarLoteDiretamente(codigoLote);
      // Recarregar os dados
      if (isMobileDevice()) {
        loadMobileData(getCurrentMobileParams());
      } else if ($.fn.DataTable.isDataTable("#datatable")) {
        $("#datatable").DataTable().ajax.reload();
      }
    }
  } catch (error) {
    console.error('Erro ao finalizar lote:', error);
    Swal.fire('Erro', error.message || 'Ocorreu um erro ao finalizar o lote', 'error');
  }
}

window.handleFinalizarLoteMobile = handleFinalizarLoteMobile;

// Variável para controlar a página atual no mobile
let currentMobilePage = 1;
let totalMobilePages = 1;
let mobileDataCache = {};

// Função para carregar dados no mobile
async function loadMobileData(params, page = 1) {
  try {
    currentMobilePage = page;
    
    // Verificar se os dados já estão em cache
    const cacheKey = JSON.stringify(params) + page;
    if (mobileDataCache[cacheKey]) {
      renderMobileCards(mobileDataCache[cacheKey].data, mobileDataCache[cacheKey].total, page);
      return;
    }

    // Ajustar offset baseado na página
    params.offset = (page - 1) * params.limit;
    
    // Mostrar loading
    $('#mobile-cards-container').html(`
      <div class="col-12 text-center my-5">
        <div class="spinner-border text-primary" role="status">
          <span class="sr-only">Carregando...</span>
        </div>
        <p class="mt-2">Carregando dados...</p>
      </div>
    `);

    const response = await api_get("/lote_montagem/", params);
    
    // Processar os dados
    const objs = response.data.map(value => [
      value.codigo,
      value.codigo,
      moment(value.data_abertura).isValid() ? moment(value.data_abertura).format("DD/MM/YYYY") : "",
      value.hora_abertura,
      moment(value.data_fechamento).isValid() ? moment(value.data_fechamento).format("DD/MM/YYYY") : "",
      value.hora_fechamento,
      value.situacao,
      value.usuario.nome,
      value.setor_estoque.nome
    ]);

    // Calcular total de páginas
    totalMobilePages = Math.ceil(response.total / params.limit);
    
    // Armazenar em cache
    mobileDataCache[cacheKey] = {
      data: objs,
      total: response.total
    };
    
    // Renderizar os cards
    renderMobileCards(objs, response.total, page);
    
  } catch (error) {
    console.error("Erro ao carregar dados:", error);
    $('#mobile-cards-container').html(`
      <div class="col-12">
        <div class="alert alert-danger text-center">
          Erro ao carregar os dados. <button class="btn btn-sm btn-link" onclick="reloadMobileData()">Tentar novamente</button>
        </div>
      </div>
    `);
  }
}

// Função para recarregar dados em caso de erro
window.reloadMobileData = function() {
  const params = getCurrentMobileParams();
  loadMobileData(params, currentMobilePage);
};

// Função para renderizar os cards no mobile
function renderMobileCards(data, total, currentPage) {
  const container = $('#mobile-cards-container');
  container.empty();

  if (data.length === 0) {
    container.html(`
      <div class="col-12">
        <div class="alert alert-info text-center">
          Nenhum lote encontrado com os filtros atuais
        </div>
      </div>
    `);
    $('#mobile-pagination').empty();
    return;
  }

  data.forEach(item => {
    const card = `
      <div class="col-12 mb-3">
        <div class="card">
          <div class="card-header d-flex justify-content-between align-items-center bg-primary">
            <h5 class="mb-0">Lote #${item[1]}</h5>
            <span class="badge ${item[6] === 'A' ? 'badge-success' : 'badge-info'}">
              ${item[6] === 'A' ? 'Aberto' : 'Fechado'}
            </span>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-6">
                <p class="mb-1"><small>Data Abertura:</small></p>
                <p>${item[2]}</p>
              </div>
              <div class="col-6">
                <p class="mb-1"><small>Hora Abertura:</small></p>
                <p>${item[3]}</p>
              </div>
              <div class="col-6">
                <p class="mb-1"><small>Data Fechamento:</small></p>
                <p>${item[4] || '-'}</p>
              </div>
              <div class="col-6">
                <p class="mb-1"><small>Hora Fechamento:</small></p>
                <p>${item[5] || '-'}</p>
              </div>
              <div class="col-12">
                <p class="mb-1"><small>Setor:</small></p>
                <p>${item[8]}</p>
              </div>
              <div class="col-12">
                <p class="mb-1"><small>Responsável:</small></p>
                <p>${item[7]}</p>
              </div>
            </div>
          </div>
          <div class="card-footer">
            <div class="d-flex justify-content-between">
              <a href="${base_url}/purchase/assembly_batch/view/${item[1]}" 
                 class="btn btn-sm btn-primary">
                <i class="fas fa-eye"></i> Ver
              </a>
              <a href="${base_url}/purchase/assembly_batch/edit/${item[1]}" 
                 class="btn btn-sm btn-secondary">
                <i class="fas fa-edit"></i> Editar
              </a>
              ${item[6] === 'A' ? `
                <button class="btn btn-sm btn-success finalizar-lote-btn" 
                        data-lote-id="${item[1]}">
                  <i class="fas fa-check"></i> Finalizar
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
    container.append(card);
  });

  // Adiciona event listeners para os botões de finalizar
  $('.finalizar-lote-btn').on('click', function() {
    const loteId = $(this).data('lote-id');
    handleFinalizarLoteMobile(loteId);
  });

  // Atualizar paginação
  updateMobilePagination(total, currentPage);
}

// Função para atualizar a paginação mobile
function updateMobilePagination(totalRecords, currentPage) {
  const pagination = $('#mobile-pagination');
  pagination.empty();

  if (totalRecords <= 10) {
    return; // Não mostra paginação se tiver apenas uma página
  }

  // Botão Anterior
  const prevDisabled = currentPage <= 1 ? 'disabled' : '';
  pagination.append(`
    <a class="paginate_button previous ${prevDisabled}" 
       onclick="handleMobilePageClick(${currentPage - 1})" ${prevDisabled ? 'tabindex="-1"' : ''}>
      <i class="fas fa-chevron-left"></i>
    </a>
  `);

  // Botões de página
  const maxVisiblePages = 5;
  let startPage, endPage;

  if (totalMobilePages <= maxVisiblePages) {
    startPage = 1;
    endPage = totalMobilePages;
  } else {
    const maxPagesBeforeCurrent = Math.floor(maxVisiblePages / 2);
    const maxPagesAfterCurrent = Math.ceil(maxVisiblePages / 2) - 1;
    
    if (currentPage <= maxPagesBeforeCurrent) {
      startPage = 1;
      endPage = maxVisiblePages;
    } else if (currentPage + maxPagesAfterCurrent >= totalMobilePages) {
      startPage = totalMobilePages - maxVisiblePages + 1;
      endPage = totalMobilePages;
    } else {
      startPage = currentPage - maxPagesBeforeCurrent;
      endPage = currentPage + maxPagesAfterCurrent;
    }
  }

  // Botão primeira página
  if (startPage > 1) {
    pagination.append(`
      <a class="paginate_button" onclick="handleMobilePageClick(1)">1</a>
      ${startPage > 2 ? '<span class="paginate_ellipsis">...</span>' : ''}
    `);
  }

  // Botões numéricos
  for (let i = startPage; i <= endPage; i++) {
    const activeClass = i === currentPage ? 'current' : '';
    pagination.append(`
      <a class="paginate_button ${activeClass}" onclick="handleMobilePageClick(${i})">${i}</a>
    `);
  }

  // Botão última página
  if (endPage < totalMobilePages) {
    pagination.append(`
      ${endPage < totalMobilePages - 1 ? '<span class="paginate_ellipsis">...</span>' : ''}
      <a class="paginate_button" onclick="handleMobilePageClick(${totalMobilePages})">${totalMobilePages}</a>
    `);
  }

  // Botão Próximo
  const nextDisabled = currentPage >= totalMobilePages ? 'disabled' : '';
  pagination.append(`
    <a class="paginate_button next ${nextDisabled}" 
       onclick="handleMobilePageClick(${currentPage + 1})" ${nextDisabled ? 'tabindex="-1"' : ''}>
      <i class="fas fa-chevron-right"></i>
    </a>
  `);
}

// Função para lidar com cliques na paginação mobile
window.handleMobilePageClick = function(page) {
  if (page < 1 || page > totalMobilePages) return;
  
  const params = getCurrentMobileParams();
  loadMobileData(params, page);
  
  // Rolagem suave para o topo dos cards
  $('html, body').animate({
    scrollTop: $('#mobile-cards-container').offset().top - 20
  }, 200);
};

// Função para obter os parâmetros atuais dos filtros
function getCurrentMobileParams() {
  return {
    situacao: $("select[name=situacao]").val() || "",
    setor_id: $("#setor_id").val() || "",
    colaborador_id: $("#colaborador_id").val() || "",
    produto_id: $("#produto_id").val() || "",
    data_abertura_inicial: $("input[name=data_abertura_inicial]").val() || "",
    data_abertura_final: $("input[name=data_abertura_final]").val() || "",
    data_fechamento_inicial: $("input[name=data_fechamento_inicial]").val() || "",
    data_fechamento_final: $("input[name=data_fechamento_final]").val() || "",
    limit: 10, // Itens por página
    ordem: JSON.stringify([{ campo: "codigo", ordem: "desc" }]),
    texto: $("#datatable_filter input").val() || "" // Pesquisa global
  };
}

// Função para inicializar o DataTable no mobile
function initializeMobileDataTable() {
  // Limpar cache ao aplicar novos filtros
  $('#btn-aplicar-filtros').off('click').on('click', function() {
    mobileDataCache = {};
    const params = getCurrentMobileParams();
    loadMobileData(params, 1);
  });

  // Limpar cache ao limpar filtros
  $('#btn-limpar-filtros').off('click').on('click', function() {
    mobileDataCache = {};
    const params = getCurrentMobileParams();
    loadMobileData(params, 1);
  });

  // Carregar dados iniciais
  const params = getCurrentMobileParams();
  loadMobileData(params, 1);
}

let empresas = [];

async function carregarEmpresas() {
  try {
    const response = await api_get("/empresa/", {
      situacao: "A",
      ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
    });
    empresas = response.data || [];

    const select = $("#empresa_select");
    select.empty();

    if (empresas.length > 0) {
      select.append('<option value="">Selecione uma empresa</option>');

      // Ordena as empresas por código (ascendente)
      empresas
        .sort((a, b) => a.codigo - b.codigo)
        .forEach((empresa) => {
          select.append(
            `<option value="${empresa.codigo}">${empresa.codigo} / ${empresa.nome_fantasia}</option>`
          );
        });
    } else {
      select.append('<option value="">Nenhuma empresa encontrada</option>');
    }
  } catch (error) {
    console.error("Erro ao carregar empresas:", error);
    $("#empresa_select").html(
      '<option value="">Erro ao carregar empresas</option>'
    );
  }
}

function getEstoque() {
  const modal = $("#modal-setEstoque");
  const table = $("#datatable-sector");
  const modalDialog = modal.find(".modal-dialog");

  if (window.matchMedia("(max-width: 767px)").matches) {
    modalDialog.removeClass("modal-xl").addClass("modal-sm");
    m;
  } else {
    modalDialog.removeClass("modal-sm").addClass("modal-lg");
  }

  $("#modalFiltroList").modal("hide");

  modal.modal({
    show: true,
    backdrop: "static",
  });
  carregarEmpresas();

  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  table.empty();

  $("#empresa_select")
    .off("change")
    .on("change", function () {
      const empresaId = $(this).val();
      $("#filial_id").val(empresaId);
      loadSetores(isMobile);
    });

  if (!isMobile) {
    table.DataTable({
      responsive: true,
      destroy: true,
      lengthChange: true,
      pageLength: 10,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      processing: true,
      serverSide: true,
      order: [[0, "asc"]],
      columns: [
        { data: "codigo" },
        { data: "filial" },
        { data: "nome" },
        { data: "data_cadastro" },
        {
          data: "ativo",
          render: function (data) {
            return data === "S" ? "Sim" : "Não";
          },
        },
      ],
      ajax: async (data, callback) => {
        try {
          const empresaId = $("#empresa_select").val();
          const params = {
            offset: data.start,
            limit: data.length,
            texto: data.search.value,
            ativo: "S",
            ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]),
            ...(empresaId && { filial: empresaId }),
          };

          const response = await api_get("/setor/", params);

          const dadosFormatados = response.data.map((item) => ({
            codigo: item.codigo,
            filial: item.filial?.nome_fantasia || "",
            nome: item.nome,
            data_cadastro: item.data_cadastro,
            ativo: item.ativo,
          }));

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    table.off("click").on("click", "tbody tr", function () {
      const rowData = table.DataTable().row(this).data();
      if (rowData) {
        $("#setor_id").val(rowData.codigo);
        $("#setor").val(`${rowData.codigo} / ${rowData.nome}`);
        modal.modal("hide");
        $("#modalFiltroList").modal("show");
      }
    });
  } else {
    table.html('<ul class="list-group" id="mobile-sector-list"></ul>');
    const list = $("#mobile-sector-list");

    const loadMobileSetores = async () => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const empresaId = $("#empresa_select").val();
        const params = {
          limit: 20,
          ativo: "S",
          ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]),
          ...(empresaId && { filial: empresaId }),
        };

        const response = await api_get("/setor/", params);

        list.empty();

        if (response.data && response.data.length > 0) {
          const sortedData = response.data.sort((a, b) => a.codigo - b.codigo);

          sortedData.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" data-codigo="${
                item.codigo
              }">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Filial:</b> <span>${item.filial?.codigo || ""}</span><br>
                <b>Setor:</b> <span>${item.nome}</span><br>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum setor encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar setores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar setores</li>'
          );
      }
    };

    list.off("click").on("click", "li", function () {
      const codigo = $(this).data("codigo");
      const nome = $(this).find("span").eq(2).text();
      $("#setor_id").val(codigo);
      $("#setor").text(`${codigo} / ${nome}`);
      modal.modal("hide");
    });

    $("#modalFiltroList").modal("show");

    loadMobileSetores();
  }
}

function loadSetores(isMobile) {
  if (isMobile) {
    const list = $("#mobile-sector-list");
    list
      .empty()
      .append('<li class="list-group-item text-center">Carregando...</li>');

    const empresaId = $("#empresa_select").val();
    const params = {
      limit: 20,
      ativo: "S",
      ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]), // Ordem crescente
      ...(empresaId && { filial: empresaId }),
    };

    api_get("/setor/", params)
      .then((response) => {
        list.empty();

        if (response.data && response.data.length > 0) {
          // Ordena os resultados por código (ascendente)
          const sortedData = response.data.sort((a, b) => a.codigo - b.codigo);

          sortedData.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" data-codigo="${
                item.codigo
              }">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Filial:</b> <span>${
                  item.filial?.nome_fantasia || ""
                }</span><br>
                <b>Setor:</b> <span>${item.nome}</span><br>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum setor encontrado</li>'
          );
        }
      })
      .catch((error) => {
        console.error("Erro ao carregar setores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar setores</li>'
          );
      });
  } else {
    $("#datatable-sector").DataTable().ajax.reload();
  }
}

let dtProdutos = null;

function buscarProduto() {
  $("#modalFiltroList").modal("hide");

  const modal = $("#modal-busca-produto");
  const table = $("#datatable-produtos");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  modal.off("shown.bs.modal hidden.bs.modal");
  table.find("tbody").off("click");

  modal.on("hidden.bs.modal", function () {
    // Reabre o modal de filtro
    $("#modalFiltroList").modal("show");
  });

  if ($.fn.DataTable.isDataTable(table)) {
    table.DataTable().destroy();
  }

  table.empty();

  if (isMobile) {
    table.html(`
      <div class="input-group mb-3" id="mobile-produto-search-container">
        <input type="text" id="mobile-produto-search" class="form-control" placeholder="Buscar produto...">
        <div class="input-group-append">
          <button class="btn btn-outline-secondary" type="button" id="mobile-produto-search-btn">
            <i class="fas fa-search"></i>
          </button>
        </div>
      </div>
      <ul class="list-group" id="mobile-produtos-list"></ul>
    `);

    const list = $("#mobile-produtos-list");
    const searchContainer = $("#mobile-produto-search-container");

    modal.modal({
      show: true,
      backdrop: "static",
    });

    $("#mobile-produto-search-btn").off("click");
    $("#mobile-produto-search").off("keypress");

    $("#mobile-produto-search-btn").on("click", function () {
      loadMobileProdutos($("#mobile-produto-search").val());
    });

    $("#mobile-produto-search").on("keypress", function (e) {
      if (e.which === 13) {
        loadMobileProdutos($(this).val());
      }
    });

    const loadMobileProdutos = async (searchText = "") => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const response = await api_get("/produto/", {
          limit: 20,
          texto: searchText,
          tipos_prod: 7,
          ativo: "S",
        });

        list.empty();

        if (response.data && response.data.length > 0) {
          response.data.forEach((item) => {
            const estoque = item.produto_setor?.estoque || 0;
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" 
                  data-id="${item.codigo}"
                  data-descricao="${item.descricao}"
                  data-num_original="${item.num_original || ""}"
                  data-num_fabricante="${item.num_fabricante || ""}">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Descrição:</b> <span>${item.descricao}</span><br>
                <b>Unidade:</b> <span>${item.unid_prod?.sigla || ""}</span><br>
                <b>Estoque:</b> <span>${parseInt(estoque)}</span>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum produto encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar produtos:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar produtos</li>'
          );
      }
    };

    list.off("click").on("click", "li", function () {
      const produtoId = $(this).data("id");
      const produtoDescricao = $(this).data("descricao");

      $("#produto_codigo").val(produtoId);
      $("#produto_descricao").val(`${produtoId} / ${produtoDescricao}`);
      $("#produto_id").val(produtoId);

      modal.modal("hide");
      $("#modalFiltroList").modal("show");
    });

    loadMobileProdutos();
  } else {
    table.html(`
      <thead>
        <tr>
          <th>Código</th>
          <th>Descrição</th>
          <th>Unidade</th>
          <th>Estoque</th>
        </tr>
      </thead>
      <tbody></tbody>
    `);

    modal.modal({
      show: true,
      backdrop: "static",
    });

    modal.on("hidden.bs.modal", function () {
      if ($.fn.DataTable.isDataTable(table)) {
        table.DataTable().destroy();
      }
      table.find("tbody").off("click");
    });

    dtProdutos = table.DataTable({
      responsive: true,
      destroy: true,
      lengthChange: true,
      pageLength: 10,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      processing: true,
      serverSide: true,
      columns: [
        { data: "codigo" },
        {
          data: "descricao",
          render: function (data, type, row) {
            return type === "display"
              ? `<span style="cursor: pointer">${data}</span>`
              : data;
          },
        },
        {
          data: null,
          render: function (data) {
            return data?.unid_prod?.sigla || "";
          },
        },
        {
          data: null,
          render: function (data) {
            const estoque = data?.produto_setor?.estoque;
            return estoque ? parseInt(estoque) : "0";
          },
        },
      ],
      ajax: async (data, callback) => {
        try {
          const response = await api_get("/produto/", {
            offset: data.start,
            limit: data.length,
            texto: data.search.value,
            tipos_prod: 7,
            ativo: "S",
          });

          const dadosFormatados = response.data.map((item) => ({
            codigo: item.codigo,
            descricao: item.descricao,
            unid_prod: item.unid_prod,
            identificao1: item.num_original,
            codigo_barras: item.num_fabricante,
            produto_setor: item.produto_setor,
          }));

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    table.on("click", "tbody tr", function () {
      const rowData = dtProdutos.row(this).data();
      if (rowData) {
        $("#produto_codigo").val(rowData.codigo);
        $("#produto_descricao").val(`${rowData.codigo} / ${rowData.descricao}`);
        $("#produto_id").val(rowData.codigo);
        modal.modal("hide");
        $("#modalFiltroList").modal("show");
      }
    });
  }
}

let dtColaboradores = null;

function buscarColaborador() {
  const modal = $("#modal-busca-colaborador");
  const table = $("#datatable-colaboradores");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  $("#modalFiltroList").modal("hide");

  modal.modal({
    show: true,
    backdrop: "static",
  });

  modal.on("shown.bs.modal", function () {
    modal.removeAttr("aria-hidden");
  });

  modal.on("hidden.bs.modal", function () {
    modal.attr("aria-hidden", "true");
  });

  if (dtColaboradores !== null) {
    dtColaboradores.destroy();
  }

  table.empty();

  if (isMobile) {
    table.html(`
      <div class="input-group mb-3" id="mobile-colaborador-search-container">
        <input type="text" id="mobile-colaborador-search" class="form-control" placeholder="Buscar colaborador...">
        <div class="input-group-append">
          <button class="btn btn-outline-secondary" type="button" id="mobile-colaborador-search-btn">
            <i class="fas fa-search"></i>
          </button>
        </div>
      </div>
      <ul class="list-group" id="mobile-colaboradores-list"></ul>
    `);

    const list = $("#mobile-colaboradores-list");

    $("#mobile-colaborador-search-btn").off("click");
    $("#mobile-colaborador-search").off("keypress");

    $("#mobile-colaborador-search-btn").on("click", function () {
      loadMobileColaboradores($("#mobile-colaborador-search").val());
    });

    $("#mobile-colaborador-search").on("keypress", function (e) {
      if (e.which === 13) {
        loadMobileColaboradores($(this).val());
      }
    });

    const loadMobileColaboradores = async (searchText = "") => {
      list
        .empty()
        .append('<li class="list-group-item text-center">Carregando...</li>');

      try {
        const response = await api_get("/colaborador/", {
          limit: 20,
          texto: searchText,
        });

        list.empty();

        if (response.data && response.data.length > 0) {
          response.data.forEach((item) => {
            const li = $(`
              <li class="list-group-item" style="cursor: pointer" 
                  data-id="${item.codigo}"
                  data-nome="${item.nome}"
                  data-funcao="${item.funcao?.nome || ""}">
                <b>Código:</b> <span>${item.codigo}</span><br>
                <b>Nome:</b> <span>${item.nome}</span><br>
                <b>Função:</b> <span>${item.funcao?.nome || "-"}</span><br>
                <b>Ativo:</b> <span>${item.ativo === "S" ? "Sim" : "Não"}</span>
              </li>
            `);
            list.append(li);
          });
        } else {
          list.append(
            '<li class="list-group-item text-center">Nenhum colaborador encontrado</li>'
          );
        }
      } catch (error) {
        console.error("Erro ao carregar colaboradores:", error);
        list
          .empty()
          .append(
            '<li class="list-group-item text-center">Erro ao carregar colaboradores</li>'
          );
      }
    };

    list.off("click").on("click", "li", function () {
      const colaboradorId = $(this).data("id");
      const colaboradorNome = $(this).data("nome");

      $("#colaborador_codigo").val(colaboradorId);
      $("#colaborador_nome").val(`${colaboradorId} / ${colaboradorNome}`);
      $("#colaborador_id").val(colaboradorId);

      modal.modal("hide");
      $("#modalFiltroList").modal("show");
    });

    loadMobileColaboradores();
  } else {
    dtColaboradores = table.DataTable({
      responsive: true,
      lengthChange: true,
      pageLength: 10,
      autoWidth: false,
      ordering: true,
      language: {
        url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json",
      },
      searching: true,
      processing: true,
      serverSide: true,
      columns: [
        { data: "codigo", title: "Código" },
        { data: "nome", title: "Nome" },
        {
          data: null,
          title: "Função",
          render: function (data) {
            return data?.funcao?.nome || "";
          },
        },
        {
          data: "ativo",
          title: "Ativo",
          render: function (data) {
            return data === "S" ? "Sim" : "Não";
          },
        },
      ],
      columnDefs: [
        { responsivePriority: 1, targets: 0 },
        { responsivePriority: 2, targets: 1 },
        { responsivePriority: 3, targets: 2 },
        { responsivePriority: 4, targets: 3 },
      ],
      lengthMenu: [
        [10, 25, 50],
        [10, 25, 50],
      ],
      aaSorting: [[0, "desc"]],
      ajax: async (data, callback) => {
        var column_to_order = "";
        if (data.order[0].column == 0) column_to_order = "codigo";
        if (data.order[0].column == 1) column_to_order = "nome";
        if (data.order[0].column == 2) column_to_order = "funcao";
        if (data.order[0].column == 3) column_to_order = "ativo";

        var params_get = {
          offset: data.start,
          limit: data.length,
          ordem: JSON.stringify([
            { campo: column_to_order, ordem: data.order[0].dir },
          ]),
          texto: data.search.value,
        };

        try {
          const response = await api_get("/colaborador/", params_get);

          const dadosFormatados = response.data.map((item) => {
            return {
              codigo: item.codigo || "",
              nome: item.nome || "",
              funcao: item.funcao || null,
              ativo: item.ativo || "N",
            };
          });

          callback({
            draw: data.draw,
            recordsTotal: response.total,
            recordsFiltered: response.total,
            data: dadosFormatados,
          });
        } catch (error) {
          console.error("Erro ao carregar colaboradores:", error);
          callback({
            draw: data.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
          });
        }
      },
    });

    table.on("click", "tbody tr", function () {
      const rowData = dtColaboradores.row(this).data();
      if (rowData) {
        $("#colaborador_codigo").val(rowData.codigo);
        $("#colaborador_nome").val(`${rowData.codigo} / ${rowData.nome}`);
        $("#colaborador_id").val(rowData.codigo);

        modal.modal("hide");
        $("#modalFiltroList").modal("show");
      }
    });
  }
}

// Função para enviar movimentações para prod_notas
async function enviarMovimentacoesProdNotas(loteCodigo, setorId) {
  try {
    const movimentacoes = [];
    
    // Buscar produtos do lote
    const responseProdutos = await api_get(`/prod_lote/find/${loteCodigo}`);
    
    if (!responseProdutos.data || responseProdutos.data.length === 0) {
      console.log('Nenhum produto encontrado no lote');
      return true;
    }

    // Processa cada produto do lote
    for (const [index, produtoLote] of responseProdutos.data.entries()) {
      const produtoId = produtoLote.produto?.codigo || produtoLote.produto_id;
      const quantidade = parseFloat(produtoLote.qtde || produtoLote.quantidade);
      
      if (isNaN(quantidade) || !produtoId) continue;

      // Buscar informações do produto principal
      const produtoInfo = await api_get(`/produto/${produtoId}`);
      
      // Movimentação de ENTRADA para o produto principal
      const movimentacaoPrincipal = {
        CHAVE_MVTO: loteCodigo,
        ITEM: index + 1,
        TIPO: 'P',
        ENT_SAI: 'E',
        MOV_SALDO: 'N',
        PRODUTO: produtoId,
        UNIDADE: produtoInfo.unid_prod?.sigla || 'UN',
        FATOR_VAL: produtoInfo.unid_prod?.fator_val || 1,
        FATOR_QTDE: produtoInfo.unid_prod?.fator_qtde || 1,
        quantidade: quantidade,
        data_movimento: new Date().toISOString().split('T')[0],
        hora_movimento: new Date().toTimeString().split(' ')[0],
        usuario: '1', // Você pode ajustar para pegar o usuário logado
        setor: setorId,
        
        // Campos obrigatórios adicionais
        valor_unitario: '0.00',
        valor_desconto: '0.00',
        total: '0.00',
        produto_id: produtoId,
        chave_mvto: loteCodigo,
        item: index + 1,
        tipo: 'P',
        ent_sai: 'E'
      };
      
      movimentacoes.push(movimentacaoPrincipal);

      // Buscar engenharia do produto para movimentações de SAÍDA
      const responseEngenharia = await api_get('/prod_engenharia/', {
        produto: produtoId,
        limit: 1000
      });

      if (responseEngenharia.data && responseEngenharia.data.length > 0) {
        for (const [engIndex, itemEngenharia] of responseEngenharia.data.entries()) {
          const subprodutoInfo = await api_get(`/produto/${itemEngenharia.subproduto}`);
          
          const movimentacaoEngenharia = {
            CHAVE_MVTO: loteCodigo,
            ITEM: engIndex + 1,
            TIPO: 'E',
            ENT_SAI: 'S',
            MOV_SALDO: 'N',
            PRODUTO: itemEngenharia.subproduto,
            UNIDADE: subprodutoInfo.unid_prod?.sigla || 'UN',
            FATOR_VAL: subprodutoInfo.unid_prod?.fator_val || 1,
            FATOR_QTDE: subprodutoInfo.unid_prod?.fator_qtde || 1,
            quantidade: itemEngenharia.quantidade * quantidade,
            data_movimento: new Date().toISOString().split('T')[0],
            hora_movimento: new Date().toTimeString().split(' ')[0],
            usuario: '1',
            setor: setorId,
            
            // Campos obrigatórios adicionais
            valor_unitario: '0.00',
            valor_desconto: '0.00',
            total: '0.00',
            produto_id: itemEngenharia.subproduto,
            chave_mvto: loteCodigo,
            item: engIndex + 1,
            tipo: 'E',
            ent_sai: 'S'
          };
          
          movimentacoes.push(movimentacaoEngenharia);
        }
      }
    }

    // Enviar todas as movimentações
    if (movimentacoes.length > 0) {
      const resultados = [];
      
      for (const movimentacao of movimentacoes) {
        try {
          const response = await api_post('/prod_notas/', JSON.stringify(movimentacao));
          resultados.push(response);
        } catch (error) {
          console.error('Erro ao enviar movimentação:', error);
          resultados.push({ error: error.message });
        }
      }
      
      return resultados.every(result => !result.error);
    }
    
    return true;
    
  } catch (error) {
    console.error("Erro ao enviar movimentações:", error);
    throw error;
  }
}

// Função para atualizar estoques
async function atualizarEstoquesLote(codigoLote, setorId) {
  try {
    const updates = [];
    const dataAtual = new Date().toISOString();

    // Buscar produtos do lote
    const responseProdutos = await api_get(`/prod_lote/find/${codigoLote}`);
    
    if (!responseProdutos.data || responseProdutos.data.length === 0) {
      return { success: true, message: 'Nenhum produto no lote' };
    }

    for (const produtoLote of responseProdutos.data) {
      const produtoId = produtoLote.produto?.codigo || produtoLote.produto_id;
      const quantidade = parseFloat(produtoLote.qtde || produtoLote.quantidade);
      
      if (isNaN(quantidade) || !produtoId) continue;

      // Buscar engenharia do produto
      const responseEngenharia = await api_get('/prod_engenharia/', {
        produto: produtoId,
        limit: 1000
      });

      if (responseEngenharia.data && responseEngenharia.data.length > 0) {
        // Processar componentes (subtrair do estoque)
        for (const itemEngenharia of responseEngenharia.data) {
          const subprodutoId = itemEngenharia.subproduto;
          const quantidadeParaSubtrair = itemEngenharia.quantidade * quantidade;

          const estoqueResponse = await api_get(`/prod_setor/find/${subprodutoId}/${setorId}`);

          if (estoqueResponse && estoqueResponse.success && estoqueResponse.data) {
            const estoqueAtual = parseFloat(estoqueResponse.data.estoque) || 0;
            const novoEstoque = estoqueAtual - quantidadeParaSubtrair;

            updates.push({
              codigo: estoqueResponse.data.codigo,
              produto: subprodutoId,
              setor: setorId,
              estoque: novoEstoque.toFixed(7),
              data_ultima_atualizacao: dataAtual
            });
          }
        }
      }

      // Processar produto principal (adicionar ao estoque)
      const estoquePrincipalResponse = await api_get(`/prod_setor/find/${produtoId}/${setorId}`);
      
      if (estoquePrincipalResponse && estoquePrincipalResponse.success && estoquePrincipalResponse.data) {
        const estoqueAtual = parseFloat(estoquePrincipalResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual + quantidade;

        updates.push({
          codigo: estoquePrincipalResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual
        });
      }
    }

    // Executar atualizações
    if (updates.length > 0) {
      const updateResponse = await api_put('/prod_setor/', null, JSON.stringify(updates));
      return updateResponse;
    }

    return { success: true, message: 'Nenhum estoque atualizado' };
    
  } catch (error) {
    console.error("Erro ao atualizar estoques:", error);
    throw error;
  }
}

async function FinalizarLote() {
  const row = $(this).closest("tr");
  const codigoLote = row.find("td:eq(1)").text();

  // Perguntar se deseja alterar a composição
  const { value: alterarComposicao } = await Swal.fire({
    title: 'Alterar Composição?',
    html: `Deseja alterar a composição de algum produto antes de finalizar o lote <strong>#${codigoLote}</strong>?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Sim, alterar composição',
    cancelButtonText: 'Não, finalizar sem alterar',
    reverseButtons: true
  });

  if (alterarComposicao === undefined) return;

  if (alterarComposicao) {
    // Usuário quer alterar a composição
    await selecionarProdutoParaEdicao(codigoLote);
  } else {
    // Finalizar diretamente sem alterações
    await finalizarLoteDiretamente(codigoLote);
  }
}

window.FinalizarLote = FinalizarLote;

async function selecionarProdutoParaEdicao(codigoLote) {
  try {
    // Buscar produtos do lote
    const response = await api_get(`/prod_lote/find/${codigoLote}`);
    
    if (!response.data || response.data.length === 0) {
      Swal.fire('Atenção', 'Nenhum produto encontrado neste lote.', 'warning');
      return;
    }

    // Criar opções para o select
    const produtosOptions = response.data.map(prod => 
      `<option value="${prod.produto.codigo}">${prod.produto.codigo} - ${prod.produto.descricao}</option>`
    ).join('');

    // Mostrar Swal com select de produtos
    const { value: produtoId } = await Swal.fire({
      title: 'Selecione o Produto',
      html: `
        <div class="form-group">
          <label>Selecione o produto para editar a composição:</label>
          <select id="swal-select-produto" class="form-control">
            <option value="">-- Selecione um produto --</option>
            ${produtosOptions}
          </select>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Editar Composição',
      cancelButtonText: 'Cancelar',
      width: '600px',
      preConfirm: () => {
        const select = document.getElementById('swal-select-produto');
        if (!select.value) {
          Swal.showValidationMessage('Por favor, selecione um produto');
          return false;
        }
        return select.value;
      }
    });

    if (produtoId) {
      await abrirModalEdicaoComposicao(produtoId, codigoLote);
    }
  } catch (error) {
    console.error('Erro ao buscar produtos do lote:', error);
    Swal.fire('Erro', 'Não foi possível carregar os produtos do lote.', 'error');
  }
}

async function abrirModalEdicaoComposicao(produtoId, codigoLote) {
  try {
    $('#modal-edicao-composicao .overlay').removeClass('d-none');
    
    // Buscar informações do produto
    const produtoInfo = await api_get(`/produto/${produtoId}`);
    
    // Buscar composição do produto
    const response = await api_get('/prod_engenharia/', { 
      produto: produtoId,
      limit: 1000 
    });
    
    if (!response.data || response.data.length === 0) {
      throw new Error('Este produto não possui composição cadastrada');
    }

    // Preencher o modal
    $('#produto-atual-nome').text(`${produtoInfo.codigo} - ${produtoInfo.descricao}`);
    const tbody = $('#tabela-composicao tbody');
    tbody.empty();

    const composicaoEditada = response.data.map(item => ({
      ...item,
      nova_quantidade: item.quantidade
    }));

    composicaoEditada.forEach(item => {
      const row = `
        <tr data-id="${item.subproduto}">
          <td>${item.subproduto}</td>
          <td>${item.produto_info?.descricao || '-'}</td>
          <td>${item.quantidade}</td>
          <td>
            <input type="number" class="form-control quantidade-composicao" 
                   value="${item.quantidade}" min="0" step="0.0001"
                   data-id="${item.subproduto}">
          </td>
        </tr>
      `;
      tbody.append(row);
    });

    // Configurar eventos dos campos de quantidade
    $('.quantidade-composicao').on('change', function() {
      const subprodutoId = $(this).data('id');
      const novaQuantidade = parseFloat($(this).val());
      
      const item = composicaoEditada.find(i => i.subproduto == subprodutoId);
      if (item) {
        item.nova_quantidade = novaQuantidade;
      }
    });

    // Armazenar informações para uso posterior
    $('#modal-edicao-composicao').data({
      'produtoId': produtoId,
      'codigoLote': codigoLote,
      'composicaoEditada': composicaoEditada
    });

    // Configurar eventos dos botões do modal
    $('#btn-confirmar-composicao').off('click').on('click', function() {
      confirmarComposicaoEFinalizar();
    });

    $('#btn-editar-outro-produto').off('click').on('click', function() {
      $('#modal-edicao-composicao').modal('hide');
      selecionarProdutoParaEdicao(codigoLote);
    });

    $('#modal-edicao-composicao').modal('show');
    
  } catch (error) {
    console.error('Erro:', error);
    Swal.fire('Erro', error.message || 'Erro ao carregar composição', 'error');
  } finally {
    $('#modal-edicao-composicao .overlay').addClass('d-none');
  }
}

async function confirmarComposicaoEFinalizar() {
  const modal = $('#modal-edicao-composicao');
  const codigoLote = modal.data('codigoLote');
  const produtoId = modal.data('produtoId');
  const composicaoEditada = modal.data('composicaoEditada');
  
  try {
    modal.find('.overlay').removeClass('d-none');
    
    // 1. Finalizar o lote
    const dadosAtualizacao = {
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    };
    
    await api_put(`/lote_montagem/${codigoLote}`, JSON.stringify(dadosAtualizacao));

    // 2. Obter informações do lote para o setor
    const responseLote = await api_get(`/lote_montagem/${codigoLote}`);
    const setorId = responseLote.setor_estoque?.codigo;

    if (!setorId) {
      throw new Error('Setor de origem não encontrado');
    }

    // 3. Realizar movimentações em prod_notas
    await enviarMovimentacoesProdNotas(codigoLote, setorId);

    // 4. Atualizar estoques com a composição editada
    await atualizarEstoquesComComposicaoEditada(codigoLote, setorId, produtoId, composicaoEditada);

    modal.modal('hide');

    Swal.fire({
      icon: "success",
      title: "Sucesso",
      text: "Lote finalizado com composição alterada!",
      timer: 2000,
      showConfirmButton: false,
    });

    // Recarregar a tabela
    if (isMobileDevice()) {
      loadMobileData(getCurrentMobileParams());
    } else if ($.fn.DataTable.isDataTable("#datatable")) {
      $("#datatable").DataTable().ajax.reload();
    }
    
  } catch (error) {
    console.error('Erro ao finalizar com composição alterada:', error);
    Swal.fire('Erro', 'Ocorreu um erro ao finalizar o lote com a composição alterada.', 'error');
  } finally {
    modal.find('.overlay').addClass('d-none');
  }
}

async function atualizarEstoquesComComposicaoEditada(codigoLote, setorId, produtoId, composicaoEditada) {
  try {
    const updates = [];
    const dataAtual = new Date().toISOString();

    // Buscar quantidade do produto no lote
    const responseProdutosLote = await api_get(`/prod_lote/find/${codigoLote}`);
    const produtoLote = responseProdutosLote.data.find(p => 
      p.produto?.codigo == produtoId || p.produto_id == produtoId
    );
    
    if (!produtoLote) {
      throw new Error('Produto não encontrado no lote');
    }

    const quantidadeProduto = parseFloat(produtoLote.qtde || produtoLote.quantidade);

    // Processar componentes com quantidades editadas
    for (const item of composicaoEditada) {
      const subprodutoId = item.subproduto;
      const quantidadeEditada = parseFloat(item.nova_quantidade);
      
      if (isNaN(quantidadeEditada)) continue;

      const quantidadeTotal = quantidadeEditada * quantidadeProduto;

      const estoqueResponse = await api_get(`/prod_setor/find/${subprodutoId}/${setorId}`);

      if (estoqueResponse && estoqueResponse.success && estoqueResponse.data?.codigo) {
        const estoqueAtual = parseFloat(estoqueResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual - quantidadeTotal;
        
        updates.push({
          codigo: estoqueResponse.data.codigo,
          produto: subprodutoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual
        });
      }
    }

    // Processar produto principal (adicionar ao estoque)
    const estoquePrincipalResponse = await api_get(`/prod_setor/find/${produtoId}/${setorId}`);
    
    if (estoquePrincipalResponse && estoquePrincipalResponse.success && estoquePrincipalResponse.data?.codigo) {
      const estoqueAtual = parseFloat(estoquePrincipalResponse.data.estoque) || 0;
      const novoEstoque = estoqueAtual + quantidadeProduto;
      
      updates.push({
        codigo: estoquePrincipalResponse.data.codigo,
        produto: produtoId,
        setor: setorId,
        estoque: novoEstoque.toFixed(7),
        data_ultima_atualizacao: dataAtual
      });
    }

    // Executar atualizações
    if (updates.length > 0) {
      const updateResponse = await api_put('/prod_setor/', null, JSON.stringify(updates));
      return updateResponse;
    }

    return { success: true, message: 'Nenhum estoque atualizado' };
    
  } catch (error) {
    console.error('Erro ao atualizar estoques com composição editada:', error);
    throw error;
  }
}

async function finalizarLoteDiretamente(codigoLote) {
  try {
    // 1. Primeiro buscar informações do lote para obter o setor
    const responseLote = await api_get(`/lote_montagem/${codigoLote}`);
    
    if (!responseLote || !responseLote.setor_estoque?.codigo) {
      throw new Error('Não foi possível obter informações do lote');
    }
    
    const setorId = responseLote.setor_estoque.codigo;
    const dadosAtualizacao = {
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    };

    // 2. Finalizar o lote
    await api_put(`/lote_montagem/${codigoLote}`, JSON.stringify(dadosAtualizacao));
    
    // 3. Realizar movimentações em prod_notas
    await enviarMovimentacoesProdNotas(codigoLote, setorId);
    
    // 4. Atualizar estoques
    await atualizarEstoquesLote(codigoLote, setorId);

    Swal.fire({
      icon: "success",
      title: "Sucesso",
      text: "Lote finalizado com sucesso!",
      timer: 2000,
      showConfirmButton: false,
    });

    // Recarregar a tabela
    if (isMobileDevice()) {
      loadMobileData(getCurrentMobileParams());
    } else if ($.fn.DataTable.isDataTable("#datatable")) {
      $("#datatable").DataTable().ajax.reload();
    }
  } catch (error) {
    console.error("Erro ao finalizar lote:", error);
    Swal.fire({
      icon: "error",
      title: "Erro",
      text: "Ocorreu um erro ao finalizar o lote: " + (error.message || 'Erro desconhecido'),
      timer: 3000,
      showConfirmButton: false,
    });
  }
}

async function realizarMovimentacoesEstoque(codigoLote, composicaoAtualizada) {
  try {
    // 1. Obter informações do lote e produtos
    const [responseLote, responseProdutosLote] = await Promise.all([
      api_get(`/lote_montagem/${codigoLote}`),
      api_get(`/prod_lote/find/${codigoLote}`)
    ]);
    
    if (!responseLote?.setor_estoque?.codigo) {
      throw new Error('Setor de estoque não encontrado');
    }
    
    const setorId = responseLote.setor_estoque.codigo;
    const updates = [];
    const dataAtual = new Date().toISOString();

    // 2. Processar movimentações em prod_notas
    await enviarMovimentacoesProdNotas(codigoLote, setorId);

    // 3. Processar componentes (subtrair do estoque)
    for (const item of composicaoAtualizada) {
      const produtoId = item.componente_codigo;
      const quantidadeEditada = parseFloat(item.nova_quantidade);
      
      if (isNaN(quantidadeEditada)) continue;

      const estoqueResponse = await api_get(`/prod_setor/find/${produtoId}/${setorId}`);

      if (estoqueResponse && estoqueResponse.success && estoqueResponse.data?.codigo) {
        const estoqueAtual = parseFloat(estoqueResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual - quantidadeEditada;
        
        updates.push({
          codigo: estoqueResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual
        });
      }
    }

    // 4. Processar produtos principais (adicionar ao estoque)
    for (const produtoLote of responseProdutosLote.data) {
      const produtoId = produtoLote.produto?.codigo || produtoLote.produto_id;
      const quantidade = parseFloat(produtoLote.qtde || produtoLote.quantidade);
      
      if (isNaN(quantidade) || !produtoId) continue;

      const estoquePrincipalResponse = await api_get(`/prod_setor/find/${produtoId}/${setorId}`);

      if (estoquePrincipalResponse && estoquePrincipalResponse.success && estoquePrincipalResponse.data?.codigo) {
        const estoqueAtual = parseFloat(estoquePrincipalResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual + quantidade;
        
        updates.push({
          codigo: estoquePrincipalResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual
        });
      }
    }

    // 5. Executar atualizações de estoque
    if (updates.length > 0) {
      const updateResponse = await api_put('/prod_setor/', null, JSON.stringify(updates));
      return updateResponse;
    }

    return { success: true, message: 'Nenhum estoque atualizado' };
    
  } catch (error) {
    console.error('Erro nas movimentações de estoque:', error);
    throw error;
  }
}

$('#btn-confirmar-composicao').off('click').on('click', async function() {
  const modal = $('#modal-edicao-composicao');
  const codigoLote = modal.data('codigoLote');
  const composicaoOriginal = modal.data('composicaoOriginal');
  
  // Coletar as novas quantidades
  const composicaoAtualizada = [];
  $('#tabela-composicao tbody tr').each(function() {
    const codigo = $(this).find('td:eq(0)').text();
    const novaQuantidade = parseFloat($(this).find('.nova-quantidade').val());
    composicaoAtualizada.push({
      componente_codigo: codigo,
      nova_quantidade: novaQuantidade
    });
  });

  try {
    // 1. Finalizar o lote
    const dadosAtualizacao = {
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    };
    
    await api_put(`/lote_montagem/${codigoLote}`, JSON.stringify(dadosAtualizacao));

    // 2. Realizar movimentações de estoque com as quantidades atualizadas
    await realizarMovimentacoesEstoque(codigoLote, composicaoAtualizada);

    // Fechar o modal
    modal.modal('hide');

    Swal.fire({
      icon: "success",
      title: "Sucesso",
      text: "Lote finalizado com composição alterada!",
      timer: 2000,
      showConfirmButton: false,
    });

    // Recarregar a tabela
    $("#datatable").DataTable().ajax.reload();
  } catch (error) {
    console.error('Erro ao finalizar com composição alterada:', error);
    Swal.fire('Erro', 'Ocorreu um erro ao finalizar o lote com a composição alterada.', 'error');
  }
});

$('#btn-editar-outro-produto').off('click').on('click', function() {
  const modal = $('#modal-edicao-composicao');
  const codigoLote = modal.data('codigoLote');

  modal.modal('hide');
  
  // Abrir novamente a seleção de produtos
  selecionarProdutoParaEdicao(codigoLote);
});

async function realizarMovimentacoesEstoquePadrao(codigoLote) {
  try {
    // 1. Obter produtos do lote e setor de origem
    const [responseProdutos, responseLote] = await Promise.all([
      api_get(`/prod_lote/find/${codigoLote}`),
      api_get(`/lote_montagem/${codigoLote}`)
    ]);
    
    const setorId = responseLote.data.origem;
    
    // 2. Para cada produto, obter sua composição e atualizar estoque
    for (const produto of responseProdutos.data) {
      const responseEngenharia = await api_get('/prod_engenharia/', {
        produto: produto.produto_id
      });
      
      for (const componente of responseEngenharia.data) {
        const responseEstoque = await api_get(`/prod_setor/`, {
          produto: componente.componente_codigo,
          setor: setorId
        });
        
        if (responseEstoque.data && responseEstoque.data.length > 0) {
          const estoqueAtual = responseEstoque.data[0].estoque;
          const novoEstoque = estoqueAtual - componente.quantidade;
          
          await api_put(`/prod_setor/${responseEstoque.data[0].codigo}`, {
            estoque: novoEstoque
          });
        }
      }
    }
  } catch (error) {
    console.error('Erro nas movimentações padrão de estoque:', error);
    throw error;
  }
}

$(document).ready(function () {
  $("#setor_btn").on("click", () => {
    getEstoque();
  });

  $("#btn_busca_produto").on("click", buscarProduto);

  $("#btn_busca_colaborador").on("click", buscarColaborador);
});

// No final do arquivo, adicione o event listener para os botões de finalizar no mobile
// Modifique o event listener para mobile
$(document).on('click', '.finalizar-lote-btn', function() {
  const loteId = $(this).data('lote-id');
  
  Swal.fire({
    title: 'Finalizar Lote',
    html: `Deseja alterar a composição antes de finalizar o lote <strong>#${loteId}</strong>?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Sim, alterar composição',
    cancelButtonText: 'Não, finalizar sem alterar',
    reverseButtons: true
  }).then(async (result) => {
    if (result.isConfirmed) {
      await selecionarProdutoParaEdicao(loteId);
    } else if (result.dismiss !== Swal.DismissReason.cancel) {
      await finalizarLoteDiretamente(loteId);
    }
  });
});



export { datatable_html, datatable };