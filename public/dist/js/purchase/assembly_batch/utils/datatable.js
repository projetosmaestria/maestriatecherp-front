import { api_get } from "../../../helpers/api/get.js";
import { api_put } from "../../../helpers/api/put.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_delete } from "../../../helpers/api/delete.js";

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
        reload: function () {
          // Lógica para recarregar dados em dispositivos móveis
          loadMobileData(getCurrentMobileParams());
        },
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
      ajax: { url: "" }, // Dummy para compatibilidade
      destroy: () => $("#mobile-cards-container").empty(),
      ajax: {
        url: "",
        data: getCurrentMobileParams,
      },
      // Adicionar métodos para compatibilidade
      ajax: {
        reload: () => {
          const params = getCurrentMobileParams();
          loadMobileData(params, currentMobilePage);
        },
      },
    };
  } else {
    return $("#datatable").DataTable(get_params_list());
  }
}

async function handleFinalizarLoteMobile(codigoLote) {
  try {
    const { value: alterarComposicao } = await Swal.fire({
      title: "Finalizar Lote",
      html: `Deseja alterar a composição antes de finalizar o lote <strong>#${codigoLote}</strong>?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sim, alterar composição",
      cancelButtonText: "Não, finalizar agora",
      reverseButtons: true,
    });

    if (alterarComposicao === undefined) return;

    if (alterarComposicao) {
      // Buscar produtos do lote para selecionar qual editar
      const response = await api_get(`/prod_lote/find/${codigoLote}`);

      if (!response.data || response.data.length === 0) {
        throw new Error("Nenhum produto encontrado neste lote");
      }

      // Criar opções para o select
      const options = response.data
        .map(
          (prod) =>
            `<option value="${prod.produto.codigo}">${prod.produto.codigo} - ${prod.produto.descricao}</option>`
        )
        .join("");

      const { value: produtoId } = await Swal.fire({
        title: "Selecione o Produto",
        html: `
          <select id="swal-select-produto" class="form-control">
            <option value="">Selecione um produto</option>
            ${options}
          </select>
        `,
        showCancelButton: true,
        confirmButtonText: "Editar Composição",
        cancelButtonText: "Cancelar",
        preConfirm: () => {
          const select = document.getElementById("swal-select-produto");
          return (
            select.value || Swal.showValidationMessage("Selecione um produto")
          );
        },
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
    console.error("Erro ao finalizar lote:", error);
    Swal.fire(
      "Erro",
      error.message || "Ocorreu um erro ao finalizar o lote",
      "error"
    );
  }
}

window.handleFinalizarLoteMobile = handleFinalizarLoteMobile;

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
      renderMobileCards(
        mobileDataCache[cacheKey].data,
        mobileDataCache[cacheKey].total,
        page
      );
      return;
    }

    // Ajustar offset baseado na página
    params.offset = (page - 1) * params.limit;

    // Mostrar loading
    $("#mobile-cards-container").html(`
      <div class="col-12 text-center my-5">
        <div class="spinner-border text-primary" role="status">
          <span class="sr-only">Carregando...</span>
        </div>
        <p class="mt-2">Carregando dados...</p>
      </div>
    `);

    const response = await api_get("/lote_montagem/", params);

    // Processar os dados
    const objs = response.data.map((value) => [
      value.codigo,
      value.codigo,
      moment(value.data_abertura).isValid()
        ? moment(value.data_abertura).format("DD/MM/YYYY")
        : "",
      value.hora_abertura,
      moment(value.data_fechamento).isValid()
        ? moment(value.data_fechamento).format("DD/MM/YYYY")
        : "",
      value.hora_fechamento,
      value.situacao,
      value.usuario.nome,
      value.setor_estoque.nome,
    ]);

    // Calcular total de páginas
    totalMobilePages = Math.ceil(response.total / params.limit);

    // Armazenar em cache
    mobileDataCache[cacheKey] = {
      data: objs,
      total: response.total,
    };

    // Renderizar os cards
    renderMobileCards(objs, response.total, page);
  } catch (error) {
    console.error("Erro ao carregar dados:", error);
    $("#mobile-cards-container").html(`
      <div class="col-12">
        <div class="alert alert-danger text-center">
          Erro ao carregar os dados. <button class="btn btn-sm btn-link" onclick="reloadMobileData()">Tentar novamente</button>
        </div>
      </div>
    `);
  }
}

// Função para recarregar dados em caso de erro
window.reloadMobileData = function () {
  const params = getCurrentMobileParams();
  loadMobileData(params, currentMobilePage);
};

// Função para renderizar os cards no mobile
function renderMobileCards(data, total, currentPage) {
  const container = $("#mobile-cards-container");
  container.empty();

  if (data.length === 0) {
    container.html(`
      <div class="col-12">
        <div class="alert alert-info text-center">
          Nenhum lote encontrado com os filtros atuais
        </div>
      </div>
    `);
    $("#mobile-pagination").empty();
    return;
  }

  data.forEach((item) => {
    const card = `
      <div class="col-12 mb-3">
        <div class="card">
          <div class="card-header d-flex justify-content-between align-items-center bg-primary">
            <h5 class="mb-0">Lote #${item[1]}</h5>
            <span class="badge ${
              item[6] === "A" ? "badge-success" : "badge-info"
            }">
              ${item[6] === "A" ? "Aberto" : "Fechado"}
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
                <p>${item[4] || "-"}</p>
              </div>
              <div class="col-6">
                <p class="mb-1"><small>Hora Fechamento:</small></p>
                <p>${item[5] || "-"}</p>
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
              ${
                item[6] === "A"
                  ? `
                <button class="btn btn-sm btn-success finalizar-lote-btn" 
                        data-lote-id="${item[1]}">
                  <i class="fas fa-check"></i> Finalizar
                </button>
              `
                  : ""
              }
            </div>
          </div>
        </div>
      </div>
    `;
    container.append(card);
  });

  // Adiciona event listeners para os botões de finalizar
  $(".finalizar-lote-btn").on("click", function () {
    const loteId = $(this).data("lote-id");
    handleFinalizarLoteMobile(loteId);
  });

  // Atualizar paginação
  updateMobilePagination(total, currentPage);
}

// Função para atualizar a paginação mobile
function updateMobilePagination(totalRecords, currentPage) {
  const pagination = $("#mobile-pagination");
  pagination.empty();

  if (totalRecords <= 10) {
    return; // Não mostra paginação se tiver apenas uma página
  }

  // Botão Anterior
  const prevDisabled = currentPage <= 1 ? "disabled" : "";
  pagination.append(`
    <a class="paginate_button previous ${prevDisabled}" 
       onclick="handleMobilePageClick(${currentPage - 1})" ${
    prevDisabled ? 'tabindex="-1"' : ""
  }>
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
      ${startPage > 2 ? '<span class="paginate_ellipsis">...</span>' : ""}
    `);
  }

  // Botões numéricos
  for (let i = startPage; i <= endPage; i++) {
    const activeClass = i === currentPage ? "current" : "";
    pagination.append(`
      <a class="paginate_button ${activeClass}" onclick="handleMobilePageClick(${i})">${i}</a>
    `);
  }

  // Botão última página
  if (endPage < totalMobilePages) {
    pagination.append(`
      ${
        endPage < totalMobilePages - 1
          ? '<span class="paginate_ellipsis">...</span>'
          : ""
      }
      <a class="paginate_button" onclick="handleMobilePageClick(${totalMobilePages})">${totalMobilePages}</a>
    `);
  }

  // Botão Próximo
  const nextDisabled = currentPage >= totalMobilePages ? "disabled" : "";
  pagination.append(`
    <a class="paginate_button next ${nextDisabled}" 
       onclick="handleMobilePageClick(${currentPage + 1})" ${
    nextDisabled ? 'tabindex="-1"' : ""
  }>
      <i class="fas fa-chevron-right"></i>
    </a>
  `);
}

// Função para lidar com cliques na paginação mobile
window.handleMobilePageClick = function (page) {
  if (page < 1 || page > totalMobilePages) return;

  const params = getCurrentMobileParams();
  loadMobileData(params, page);

  // Rolagem suave para o topo dos cards
  $("html, body").animate(
    {
      scrollTop: $("#mobile-cards-container").offset().top - 20,
    },
    200
  );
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
    data_fechamento_inicial:
      $("input[name=data_fechamento_inicial]").val() || "",
    data_fechamento_final: $("input[name=data_fechamento_final]").val() || "",
    limit: 10, // Itens por página
    ordem: JSON.stringify([{ campo: "codigo", ordem: "desc" }]),
    texto: $("#datatable_filter input").val() || "", // Pesquisa global
  };
}

// Função para inicializar o DataTable no mobile
function initializeMobileDataTable() {
  // Limpar cache ao aplicar novos filtros
  $("#btn-aplicar-filtros")
    .off("click")
    .on("click", function () {
      mobileDataCache = {};
      const params = getCurrentMobileParams();
      loadMobileData(params, 1);
    });

  // Limpar cache ao limpar filtros
  $("#btn-limpar-filtros")
    .off("click")
    .on("click", function () {
      mobileDataCache = {};
      const params = getCurrentMobileParams();
      loadMobileData(params, 1);
    });

  // Carregar dados iniciais
  const params = getCurrentMobileParams();
  loadMobileData(params, 1);
}

let dtProdutos = null;

async function FinalizarLote() {
  const row = $(this).closest("tr");
  const codigoLote = row.find("td:eq(1)").text();

  const { value: alterarComposicao } = await Swal.fire({
    title: "Alterar Composição?",
    html: `Deseja alterar a composição de algum produto antes de finalizar o lote <strong>#${codigoLote}</strong>?`,
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Sim, alterar composição",
    cancelButtonText: "Não, finalizar sem alterar",
    reverseButtons: true,
  });

  if (alterarComposicao) {
    await selecionarProdutoParaEdicao(codigoLote);
  } else {
    // Teste se a função existe
    if (typeof finalizarLoteDiretamente === "function") {
      await finalizarLoteDiretamente(codigoLote);
    } else {
      console.error("Função finalizarLoteDiretamente não encontrada");
      Swal.fire("Erro", "Função não disponível", "error");
    }
  }
}

window.FinalizarLote = FinalizarLote;

async function selecionarProdutoParaEdicao(codigoLote) {
  try {
    // Buscar produtos do lote
    const response = await api_get(`/prod_lote/find/${codigoLote}`);

    if (!response.data || response.data.length === 0) {
      Swal.fire("Atenção", "Nenhum produto encontrado neste lote.", "warning");
      return;
    }

    // Criar opções para o select
    const produtosOptions = response.data
      .map(
        (prod) =>
          `<option value="${prod.produto.codigo}">${prod.produto.codigo} - ${prod.produto.descricao}</option>`
      )
      .join("");

    // Mostrar Swal com select de produtos
    const { value: produtoId } = await Swal.fire({
      title: "Selecione o Produto",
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
      confirmButtonText: "Editar Composição",
      cancelButtonText: "Cancelar",
      width: "600px",
      preConfirm: () => {
        const select = document.getElementById("swal-select-produto");
        if (!select.value) {
          Swal.showValidationMessage("Por favor, selecione um produto");
          return false;
        }
        return select.value;
      },
    });

    if (produtoId) {
      await abrirModalEdicaoComposicao(produtoId, codigoLote);
    }
  } catch (error) {
    console.error("Erro ao buscar produtos do lote:", error);
    Swal.fire(
      "Erro",
      "Não foi possível carregar os produtos do lote.",
      "error"
    );
  }
}

async function abrirModalEdicaoComposicao(produtoId, codigoLote) {
  try {
    $("#modal-edicao-composicao .overlay").removeClass("d-none");

    // 1. Buscar informações do produto
    const produtoInfo = await api_get(`/produto/${produtoId}`);

    // 2. Buscar o ITEM do produto no lote (prod_lote)
    const responseProdLote = await api_get(`/prod_lote/find/${codigoLote}`);

    // Encontrar o item do lote que corresponde ao produtoId
    const itemLote = responseProdLote.data.find(
      (item) => item.produto?.codigo == produtoId
    );

    if (!itemLote) {
      throw new Error("Produto não encontrado no lote");
    }

    // 3. Buscar a composição do lote (comp_lote) para o ITEM e LOTE
    const responseCompLote = await api_get("/comp_lote/", {
      lote: codigoLote,
      item: itemLote.item,
      limit: 1000,
    });

    if (!responseCompLote.data || responseCompLote.data.length === 0) {
      throw new Error("Nenhuma composição encontrada para este item no lote");
    }

    // 4. Remover duplicatas (caso existam)
    const composicaoUnica = responseCompLote.data.reduce((acc, item) => {
      const existe = acc.some((i) => i.subproduto === item.subproduto);
      if (!existe) {
        acc.push(item);
      }
      return acc;
    }, []);

    // 5. Preencher o modal
    $("#produto-atual-nome").text(
      `${produtoInfo.codigo} - ${produtoInfo.descricao}`
    );
    const tbody = $("#tabela-composicao tbody");
    tbody.empty();

    const composicaoEditada = composicaoUnica.map((item) => ({
      ...item,
      nova_quantidade: item.quantidade,
    }));

    composicaoEditada.forEach((item) => {
      const row = `
        <tr data-id="${item.subproduto}">
          <td>${item.subproduto}</td>
          <td>${
            item.descricaoSubproduto || "-"
          }</td> <!-- Aqui usamos a descrição do subproduto -->
          <td>${item.quantidade}</td>
          <td>
            <input type="number" class="form-control quantidade-composicao"
                  value="${item.quantidade}" min="0" step="0.0001"
                  data-id="${item.subproduto}">
          </td>
          <td>
            <button class="btn btn-danger btn-sm remover-item" data-id="${item.subproduto}">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
      tbody.append(row);
    });

    // 6. Configurar eventos dos campos de quantidade
    $(".quantidade-composicao").on("change", function () {
      const subprodutoId = $(this).data("id");
      const novaQuantidade = parseFloat($(this).val());

      const item = composicaoEditada.find((i) => i.subproduto == subprodutoId);
      if (item) {
        item.nova_quantidade = novaQuantidade;
      }
    });

    // 7. Armazenar informações para uso posterior
    $("#modal-edicao-composicao").data({
      produtoId: produtoId,
      codigoLote: codigoLote,
      itemLote: itemLote.item,
      composicaoEditada: composicaoEditada,
      itensParaExcluir: [],
      itensParaAdicionar: [],
    });

    // 8. Configurar eventos dos botões do modal
    $("#btn-confirmar-composicao")
      .off("click")
      .on("click", function () {
        confirmarComposicaoEFinalizar();
      });

    $("#btn-editar-outro-produto")
      .off("click")
      .on("click", function () {
        $("#modal-edicao-composicao").modal("hide");
        selecionarProdutoParaEdicao(codigoLote);
    });
    
    $(".remover-item").on("click", function() {
      const subprodutoId = $(this).data("id");
      const index = composicaoEditada.findIndex(item => item.subproduto == subprodutoId);
      if (index !== -1) {
        composicaoEditada.splice(index, 1);
        $(this).closest("tr").remove();
        // Adiciona à lista de exclusões
        const modalData = $("#modal-edicao-composicao").data();
        modalData.itensParaExcluir.push({
          subproduto: subprodutoId,
          lote: modalData.codigoLote,
        });
      }
    });

    $("#modal-edicao-composicao").modal("show");
  } catch (error) {
    console.error("Erro:", error);
    Swal.fire("Erro", error.message || "Erro ao carregar composição", "error");
  } finally {
    $("#modal-edicao-composicao .overlay").addClass("d-none");
  }
}

async function confirmarComposicaoEFinalizar() {
  const modal = $("#modal-edicao-composicao");
  const codigoLote = modal.data("codigoLote");
  const produtoId = modal.data("produtoId");
  const composicaoEditada = modal.data("composicaoEditada");
  const itensParaExcluir = modal.data("itensParaExcluir");
  const itensParaAdicionar = modal.data("itensParaAdicionar");

  try {
    modal.find(".overlay").removeClass("d-none");

    // 1. Excluir itens marcados
    for (const item of itensParaExcluir) {
      await api_delete(`/comp_lote?subproduto=${item.subproduto}&lote=${item.lote}`);
    }

    // 2. Adicionar novos itens
    for (const item of itensParaAdicionar) {
      const itensAdicionar = {
        subproduto: item.subproduto,
        lote: item.lote,
        item: item.item,
        quantidade: item.quantidade,
        qtde_separada: 0,
        qtde_montada: item.quantidade,
        sequencia: item.sequencia,
        sincronizado: 0
      };
      await api_post(`/comp_lote/`, JSON.stringify(itensAdicionar));
    }

    // 3. Finalizar o lote (lógica existente)
    const dadosAtualizacao = {
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    };
    await api_put(
      `/lote_montagem/${codigoLote}`,
      JSON.stringify(dadosAtualizacao)
    );

    // 4. Atualizar produtos do lote (lógica existente)
    await atualizarProdutosLote(codigoLote);

    // 5. Obter informações do lote para o setor (lógica existente)
    const responseLote = await api_get(`/lote_montagem/${codigoLote}`);
    const setorId = responseLote.setor_estoque?.codigo;
    if (!setorId) {
      throw new Error("Setor de origem não encontrado");
    }

    // 6. Realizar movimentações em prod_notas (lógica existente)
    await enviarMovimentacoesProdNotasComposicaoEditada(
      codigoLote,
      setorId,
      produtoId,
      composicaoEditada
    );

    // 7. Atualizar estoques (lógica existente)
    await atualizarEstoquesComComposicaoEditada(
      codigoLote,
      setorId,
      produtoId,
      composicaoEditada
    );

    modal.modal("hide");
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
    console.error("Erro ao finalizar com composição alterada:", error);
    Swal.fire(
      "Erro",
      "Ocorreu um erro ao finalizar o lote com a composição alterada.",
      "error"
    );
  } finally {
    modal.find(".overlay").addClass("d-none");
  }
}

async function atualizarEstoquesComComposicaoEditada(
  codigoLote,
  setorId,
  produtoId,
  composicaoEditada
) {
  try {
    const updates = [];
    const dataAtual = new Date().toISOString();

    // Buscar quantidade do produto no lote
    const responseProdutosLote = await api_get(`/prod_lote/find/${codigoLote}`);
    const produtoLote = responseProdutosLote.data.find(
      (p) => p.produto?.codigo == produtoId || p.produto_id == produtoId
    );
    if (!produtoLote) {
      throw new Error("Produto não encontrado no lote");
    }
    const quantidadeProduto = parseFloat(produtoLote.qtde || produtoLote.quantidade);

    // Processar apenas itens não removidos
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
          produto: subprodutoId, // Usar subgrupo como produto
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual,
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
        data_ultima_atualizacao: dataAtual,
      });
    }

    // Executar atualizações
    if (updates.length > 0) {
      await api_put("/prod_setor/", null, JSON.stringify(updates));
    }
  } catch (error) {
    console.error("Erro ao atualizar estoques com composição editada:", error);
    throw error;
  }
}


window.finalizarLoteDiretamente = finalizarLoteDiretamente;

async function finalizarLoteDiretamente(codigoLote) {
  try {
    // 1. Primeiro buscar informações do lote para obter o setor
    const responseLote = await api_get(`/lote_montagem/${codigoLote}`);

    if (!responseLote || !responseLote.setor_estoque?.codigo) {
      throw new Error("Não foi possível obter informações do lote");
    }

    const setorId = responseLote.setor_estoque.codigo;
    const dadosAtualizacao = {
      data_fechamento: new Date().toISOString().split("T")[0],
      hora_fechamento: new Date().toTimeString().split(" ")[0],
      situacao: "F",
    };

    // 2. Finalizar o lote
    await api_put(
      `/lote_montagem/${codigoLote}`,
      JSON.stringify(dadosAtualizacao)
    );

    // 3. Atualizar produtos do lote (campo produzido)
    await atualizarProdutosLote(codigoLote);

    // 4. Realizar movimentações em prod_notas
    await enviarMovimentacoesProdNotas(codigoLote, setorId);

    // 5. Atualizar estoques
    await atualizarEstoquesLote(codigoLote, setorId);

    Swal.fire({
      icon: "success",
      title: "Sucesso",
      text: "Lote finalizado com sucesso!",
      timer: 2000,
      showConfirmButton: false,
    }).then(() => {
      window.location.reload();
    });
  } catch (error) {
    console.error("Erro ao finalizar lote:", error);
    Swal.fire({
      icon: "error",
      title: "Erro",
      text:
        "Ocorreu um erro ao finalizar o lote: " +
        (error.message || "Erro desconhecido"),
      timer: 3000,
      showConfirmButton: false,
    });
  }
}

window.enviarMovimentacoesProdNotas = enviarMovimentacoesProdNotas;
window.atualizarEstoquesLote = atualizarEstoquesLote;

async function realizarMovimentacoesEstoque(codigoLote, composicaoAtualizada) {
  try {
    // 1. Obter informações do lote e produtos
    // 1. Obter informações do lote e produtos
    const [responseLote, responseProdutosLote] = await Promise.all([
      api_get(`/lote_montagem/${codigoLote}`),
      api_get(`/prod_lote/find/${codigoLote}`),
    ]);

    if (!responseLote?.setor_estoque?.codigo) {
      throw new Error("Setor de estoque não encontrado");
    }

    const setorId = responseLote.setor_estoque.codigo;
    const updates = [];
    const dataAtual = new Date().toISOString();

    // 2. Atualizar produtos do lote (campo produzido)
    await atualizarProdutosLote(codigoLote);

    // 3. Processar movimentações em prod_notas
    await enviarMovimentacoesProdNotas(codigoLote, setorId);

    for (const item of composicaoAtualizada) {
      const produtoId = item.componente_codigo;
      const quantidadeEditada = parseFloat(item.nova_quantidade);

      if (isNaN(quantidadeEditada)) continue;

      const estoqueResponse = await api_get(
        `/prod_setor/find/${produtoId}/${setorId}`
      );

      if (
        estoqueResponse &&
        estoqueResponse.success &&
        estoqueResponse.data?.codigo
      ) {
        const estoqueAtual = parseFloat(estoqueResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual - quantidadeEditada;

        updates.push({
          codigo: estoqueResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual,
        });
      }
    }

    // 4. Processar produtos principais (adicionar ao estoque)
    for (const produtoLote of responseProdutosLote.data) {
      const produtoId = produtoLote.produto?.codigo || produtoLote.produto_id;
      const quantidade = parseFloat(produtoLote.qtde || produtoLote.quantidade);

      if (isNaN(quantidade) || !produtoId) continue;

      const estoquePrincipalResponse = await api_get(
        `/prod_setor/find/${produtoId}/${setorId}`
      );

      if (
        estoquePrincipalResponse &&
        estoquePrincipalResponse.success &&
        estoquePrincipalResponse.data?.codigo
      ) {
        const estoqueAtual =
          parseFloat(estoquePrincipalResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual + quantidade;

        updates.push({
          codigo: estoquePrincipalResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual,
        });
      }
    }

    // 5. Executar atualizações de estoque
    if (updates.length > 0) {
      const updateResponse = await api_put(
        "/prod_setor/",
        null,
        JSON.stringify(updates)
      );
      return updateResponse;
    }

    return { success: true, message: "Nenhum estoque atualizado" };
  } catch (error) {
    console.error("Erro nas movimentações de estoque:", error);
    throw error;
  }
}

$("#btn-confirmar-composicao")
  .off("click")
  .on("click", async function () {
    const modal = $("#modal-edicao-composicao");
    const codigoLote = modal.data("codigoLote");
    const composicaoOriginal = modal.data("composicaoOriginal");

    // Coletar as novas quantidades
    const composicaoAtualizada = [];
    $("#tabela-composicao tbody tr").each(function () {
      const codigo = $(this).find("td:eq(0)").text();
      const novaQuantidade = parseFloat($(this).find(".nova-quantidade").val());
      composicaoAtualizada.push({
        componente_codigo: codigo,
        nova_quantidade: novaQuantidade,
      });
    });

    try {
      // 1. Finalizar o lote
      const dadosAtualizacao = {
        data_fechamento: new Date().toISOString().split("T")[0],
        hora_fechamento: new Date().toTimeString().split(" ")[0],
        situacao: "F",
      };

      await api_put(
        `/lote_montagem/${codigoLote}`,
        JSON.stringify(dadosAtualizacao)
      );

      // 2. Realizar movimentações de estoque com as quantidades atualizadas
      await realizarMovimentacoesEstoque(codigoLote, composicaoAtualizada);

      // Fechar o modal
      modal.modal("hide");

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
      console.error("Erro ao finalizar com composição alterada:", error);
      Swal.fire(
        "Erro",
        "Ocorreu um erro ao finalizar o lote com a composição alterada.",
        "error"
      );
    }
  });

$("#btn-editar-outro-produto")
  .off("click")
  .on("click", function () {
    const modal = $("#modal-edicao-composicao");
    const codigoLote = modal.data("codigoLote");

    modal.modal("hide");

    // Abrir novamente a seleção de produtos
    selecionarProdutoParaEdicao(codigoLote);
  });

window.atualizarProdutosLote = atualizarProdutosLote;

// Função para atualizar o campo produzido dos produtos do lote
async function atualizarProdutosLote(codigoLote) {
  try {
    // Buscar produtos do lote
    const response = await api_get(`/prod_lote/find/${codigoLote}`);

    if (!response.data || response.data.length === 0) {
      console.log("Nenhum produto encontrado no lote");
      return { success: true, message: "Nenhum produto no lote" };
    }

    const updates = [];

    // Para cada produto do lote, atualizar o campo produzido
    for (const produtoLote of response.data) {
      const produtoLoteId = produtoLote.codigo;
      const qtde = parseFloat(produtoLote.qtde);

      if (isNaN(qtde)) continue;

      updates.push({
        codigo: produtoLoteId,
        produzido: qtde,
      });
    }

    // Executar atualizações em lote
    if (updates.length > 0) {
      const updateResponse = await api_put(
        "/prod_lote/",
        null,
        JSON.stringify(updates)
      );
      return updateResponse;
    }
    console.log(updateResponse);

    return { success: true, message: "Nenhum produto atualizado" };
  } catch (error) {
    console.error("Erro ao atualizar produtos do lote:", error);
    throw error;
  }
}

// Função para enviar movimentações para prod_notas
async function enviarMovimentacoesProdNotas(loteCodigo, setorId) {
  try {
    const movimentacoes = [];

    // Buscar produtos do lote
    const responseProdutos = await api_get(`/prod_lote/find/${loteCodigo}`);

    if (!responseProdutos.data || responseProdutos.data.length === 0) {
      console.log("Nenhum produto encontrado no lote");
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
        TIPO: "P",
        ENT_SAI: "E",
        MOV_SALDO: "N",
        PRODUTO: produtoId,
        UNIDADE: produtoInfo.unid_prod?.sigla || "UN",
        FATOR_VAL: produtoInfo.unid_prod?.fator_val || 1,
        FATOR_QTDE: produtoInfo.unid_prod?.fator_qtde || 1,
        quantidade: quantidade,
        data_movimento: new Date().toISOString().split("T")[0],
        hora_movimento: new Date().toTimeString().split(" ")[0],
        usuario: "1", // Você pode ajustar para pegar o usuário logado
        setor: setorId,

        // Campos obrigatórios adicionais
        valor_unitario: "0.00",
        valor_desconto: "0.00",
        total: "0.00",
        produto_id: produtoId,
        chave_mvto: loteCodigo,
        item: index + 1,
        tipo: "P",
        ent_sai: "E",
      };

      movimentacoes.push(movimentacaoPrincipal);

      // Buscar engenharia do produto para movimentações de SAÍDA
      const responseEngenharia = await api_get("/prod_engenharia/", {
        produto: produtoId,
        limit: 1000,
      });

      if (responseEngenharia.data && responseEngenharia.data.length > 0) {
        for (const [
          engIndex,
          itemEngenharia,
        ] of responseEngenharia.data.entries()) {
          const subprodutoInfo = await api_get(
            `/produto/${itemEngenharia.subproduto}`
          );

          const movimentacaoEngenharia = {
            CHAVE_MVTO: loteCodigo,
            ITEM: engIndex + 1,
            TIPO: "E",
            ENT_SAI: "S",
            MOV_SALDO: "N",
            PRODUTO: itemEngenharia.subproduto,
            UNIDADE: subprodutoInfo.unid_prod?.sigla || "UN",
            FATOR_VAL: subprodutoInfo.unid_prod?.fator_val || 1,
            FATOR_QTDE: subprodutoInfo.unid_prod?.fator_qtde || 1,
            quantidade: itemEngenharia.quantidade * quantidade,
            data_movimento: new Date().toISOString().split("T")[0],
            hora_movimento: new Date().toTimeString().split(" ")[0],
            usuario: "1",
            setor: setorId,

            // Campos obrigatórios adicionais
            valor_unitario: "0.00",
            valor_desconto: "0.00",
            total: "0.00",
            produto_id: itemEngenharia.subproduto,
            chave_mvto: loteCodigo,
            item: engIndex + 1,
            tipo: "E",
            ent_sai: "S",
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
          const response = await api_post(
            "/prod_notas/",
            JSON.stringify(movimentacao)
          );
          resultados.push(response);
        } catch (error) {
          console.error("Erro ao enviar movimentação:", error);
          resultados.push({ error: error.message });
        }
      }

      return resultados.every((result) => !result.error);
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
      return { success: true, message: "Nenhum produto no lote" };
    }
    console.log(responseProdutos);

    for (const produtoLote of responseProdutos.data) {
      const produtoId = produtoLote.produto?.codigo || produtoLote.produto_id;
      const quantidade = parseFloat(produtoLote.qtde || produtoLote.quantidade);

      if (isNaN(quantidade) || !produtoId) continue;

      // Buscar engenharia do produto
      const responseEngenharia = await api_get("/prod_engenharia/", {
        produto: produtoId,
        limit: 1000,
      });

      if (responseEngenharia.data && responseEngenharia.data.length > 0) {
        // Processar componentes (subtrair do estoque)
        for (const itemEngenharia of responseEngenharia.data) {
          const subprodutoId = itemEngenharia.subproduto;
          const quantidadeParaSubtrair = itemEngenharia.quantidade * quantidade;

          const estoqueResponse = await api_get(
            `/prod_setor/find/${subprodutoId}/${setorId}`
          );

          if (
            estoqueResponse &&
            estoqueResponse.success &&
            estoqueResponse.data
          ) {
            const estoqueAtual = parseFloat(estoqueResponse.data.estoque) || 0;
            const novoEstoque = estoqueAtual - quantidadeParaSubtrair;

            updates.push({
              codigo: estoqueResponse.data.codigo,
              produto: subprodutoId,
              setor: setorId,
              estoque: novoEstoque.toFixed(7),
              data_ultima_atualizacao: dataAtual,
            });
          }
        }
      }

      // Processar produto principal (adicionar ao estoque)
      const estoquePrincipalResponse = await api_get(
        `/prod_setor/find/${produtoId}/${setorId}`
      );

      if (
        estoquePrincipalResponse &&
        estoquePrincipalResponse.success &&
        estoquePrincipalResponse.data
      ) {
        const estoqueAtual =
          parseFloat(estoquePrincipalResponse.data.estoque) || 0;
        const novoEstoque = estoqueAtual + quantidade;

        updates.push({
          codigo: estoquePrincipalResponse.data.codigo,
          produto: produtoId,
          setor: setorId,
          estoque: novoEstoque.toFixed(7),
          data_ultima_atualizacao: dataAtual,
        });
      }
    }

    // Executar atualizações
    if (updates.length > 0) {
      const updateResponse = await api_put(
        "/prod_setor/",
        null,
        JSON.stringify(updates)
      );
      return updateResponse;
    }

    return { success: true, message: "Nenhum estoque atualizado" };
  } catch (error) {
    console.error("Erro ao atualizar estoques:", error);
    throw error;
  }
}

async function enviarMovimentacoesProdNotasComposicaoEditada(
  loteCodigo,
  setorId,
  produtoId,
  composicaoEditada
) {
  try {
    const movimentacoes = [];

    // Processar apenas itens não removidos
    for (const item of composicaoEditada) {
      const subprodutoId = item.subproduto;
      const quantidadeEditada = parseFloat(item.nova_quantidade);
      if (isNaN(quantidadeEditada)) continue;

      // Usar subgrupo como produto
      const movimentacao = {
        CHAVE_MVTO: loteCodigo,
        ITEM: 1,
        TIPO: "E",
        ENT_SAI: "S",
        MOV_SALDO: "N",
        PRODUTO: subprodutoId, // Usar subgrupo como produto
        UNIDADE: "UN",
        FATOR_VAL: 1,
        FATOR_QTDE: 1,
        quantidade: quantidadeEditada,
        data_movimento: new Date().toISOString().split("T")[0],
        hora_movimento: new Date().toTimeString().split(" ")[0],
        usuario: "1",
        setor: setorId,
        valor_unitario: "0.00",
        valor_desconto: "0.00",
        total: "0.00",
        produto_id: subprodutoId,
        chave_mvto: loteCodigo,
        item: 1,
        tipo: "E",
        ent_sai: "S",
      };
      movimentacoes.push(movimentacao);
    }

    // Enviar movimentações
    if (movimentacoes.length > 0) {
      for (const movimentacao of movimentacoes) {
        await api_post("/prod_notas/", JSON.stringify(movimentacao));
      }
    }
  } catch (error) {
    console.error("Erro ao enviar movimentações:", error);
    throw error;
  }
}

async function buscarProdutoComp() {
  const codigoLote = $("#modal-edicao-composicao").data("codigoLote");
  if (!codigoLote) {
    toastr["error"]("Código do lote não encontrado.", "Erro");
    return;
  }

  try {
    // 1. Buscar o campo 'origem' do lote
    const responseLote = await api_get(`/lote_montagem/${codigoLote}`);
    const origem = responseLote.origem;
    if (!origem) {
      toastr["error"]("Setor de origem não encontrado para este lote.", "Erro");
      return;
    }

    // 2. Fechar o modal de composição
    $("#modal-edicao-composicao").modal("hide");

    // 3. Abrir o modal de busca de produtos
    const modal = $("#modal-busca-produto");
    const table = $("#datatable-produtos");
    const isMobile = window.matchMedia("(max-width: 767px)").matches;

    // Limpar e destruir a tabela DataTable, se existir
    if ($.fn.DataTable.isDataTable(table)) {
      table.DataTable().destroy();
    }
    table.empty();

    if (isMobile) {
      // Código para mobile (mantido igual)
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
      modal.modal({ show: true, backdrop: "static" });

      // Função para carregar produtos no formato mobile
      const loadMobileProdutos = async (searchText = "") => {
        list.empty().append('<li class="list-group-item text-center">Carregando...</li>');
        try {
          const response = await api_get("/produto/", {
            limit: 20,
            texto: searchText,
            setor: origem, // Filtrar pelo setor de origem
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
                    data-descricao="${item.descricao}">
                  <b>Código:</b> <span>${item.codigo}</span><br>
                  <b>Descrição:</b> <span>${item.descricao}</span><br>
                  <b>Unidade:</b> <span>${item.unid_prod?.sigla || ""}</span><br>
                  <b>Estoque:</b> <span>${parseInt(estoque)}</span>
                </li>
              `);
              list.append(li);
            });
          } else {
            list.append('<li class="list-group-item text-center">Nenhum produto encontrado</li>');
          }
        } catch (error) {
          console.error("Erro ao carregar produtos:", error);
          list.empty().append('<li class="list-group-item text-center">Erro ao carregar produtos</li>');
        }
      };

      // Configura eventos de busca
      $("#mobile-produto-search-btn").off("click").on("click", function () {
        loadMobileProdutos($("#mobile-produto-search").val());
      });
      $("#mobile-produto-search").off("keypress").on("keypress", function (e) {
        if (e.which === 13) {
          loadMobileProdutos($(this).val());
        }
      });

      // Configura clique para selecionar produto no mobile
      list.off("click").on("click", "li", function () {
        const produtoId = $(this).data("id");
        const produtoDescricao = $(this).data("descricao");

        // Preenche os campos no modal de composição
        $("#produto_codigo_comp").val(produtoId);
        $("#produto_descricao_comp").val(produtoDescricao);
        $("#produto_id_comp").val(produtoId);

        // Fecha o modal de busca
        modal.modal("hide");
      });

      loadMobileProdutos();
    } else {
      // Configuração para desktop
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
      modal.modal({ show: true, backdrop: "static" });

      // Inicializa o DataTable para desktop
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
          { data: "descricao" },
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
              setor: origem, // Filtrar pelo setor de origem
              tipos_prod: 7,
              ativo: "S",
            });
            const dadosFormatados = response.data.map((item) => ({
              codigo: item.codigo,
              descricao: item.descricao,
              unid_prod: item.unid_prod,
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

      // Configura evento de clique na linha para desktop
      table.on("click", "tbody tr", function () {
        const rowData = dtProdutos.row(this).data();
        if (rowData) {
          // Preenche os campos no modal de composição
          $("#produto_codigo_comp").val(rowData.codigo);
          $("#produto_descricao_comp").val(rowData.descricao);
          $("#produto_id_comp").val(rowData.codigo);

          // Fecha o modal de busca
          modal.modal("hide");
          $("#modal-edicao-composicao").modal("show");
        }
      });
    }
  } catch (error) {
    console.error("Erro ao buscar produtos:", error);
    toastr["error"](error.message || "Erro ao buscar produtos.", "Erro");
  }
}

$("#btn_adicionar_comp_produto").on("click", function () {
  const produtoId = $("#produto_id_comp").val();
  const produtoCodigo = $("#produto_codigo_comp").val();
  const produtoDescricao = $("#produto_descricao_comp").val();
  const quantidade = parseFloat($("#produto_comp_quantidade").val());

  if (!produtoId || !produtoCodigo || !produtoDescricao || isNaN(quantidade) || quantidade <= 0) {
    toastr["error"]("Preencha todos os campos corretamente.", "Erro");
    return;
  }

  // Adiciona à tabela
  const tbody = $("#tabela-composicao tbody");
  const newRow = `
    <tr data-id="${produtoId}">
      <td>${produtoCodigo}</td>
      <td>${produtoDescricao}</td>
      <td>0</td>
      <td>
        <input type="number" class="form-control quantidade-composicao"
              value="${quantidade}" min="0" step="0.0001"
              data-id="${produtoId}">
      </td>
      <td>
        <button class="btn btn-danger btn-sm remover-item" data-id="${produtoId}">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  `;
  tbody.append(newRow);

  // Adiciona à lista de composição editada
  const composicaoEditada = $("#modal-edicao-composicao").data("composicaoEditada") || [];
  composicaoEditada.push({
    subproduto: produtoId,
    nova_quantidade: quantidade,
  });

  // Adiciona à lista de adições, incluindo o item do produto no lote
  const modalData = $("#modal-edicao-composicao").data();
  modalData.itensParaAdicionar.push({
    subproduto: produtoId,
    lote: modalData.codigoLote,
    item: modalData.itemLote, // Inclua o item do produto no lote
    quantidade: quantidade,
    sequencia: composicaoEditada.length,
  });

  // Limpa os campos
  $("#produto_codigo_comp").val("");
  $("#produto_descricao_comp").val("");
  $("#produto_id_comp").val("");
  $("#produto_comp_quantidade").val("1");
});

$(document).ready(function () {
  
  $("#btn_busca_produto_comp").on("click", buscarProdutoComp);

});

export { datatable_html, datatable };