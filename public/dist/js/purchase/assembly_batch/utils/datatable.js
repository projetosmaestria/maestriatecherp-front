import { api_get } from "../../../helpers/api/get.js";
import { api_put } from "../../../helpers/api/put.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_delete } from "../../../helpers/api/delete.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { informarLotesPendentes } from "../../../helpers/buscas/lote_serie.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";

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
    language: IDIOMA_DATATABLE,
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
    language: IDIOMA_DATATABLE,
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
              '<div class="dropdown-menu dropdown-menu-right" role="menu">' +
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
    // No celular a lista é de cartões: imita o que helpers/filters.js usa do DataTable
    // (Buscar/Limpar chamam clear().draw()), recarregando da primeira página
    const lista = {
      clear: () => lista,
      draw: () => {
        mobileDataCache = {};
        loadMobileData(getCurrentMobileParams(), 1);
        return lista;
      },
      destroy: () => $("#mobile-cards-container").empty(),
      ajax: {
        reload: () => {
          mobileDataCache = {};
          loadMobileData(getCurrentMobileParams(), currentMobilePage);
        },
      },
    };
    return lista;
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

/**
 * POST /lote_montagem/:id/efetivar com os lotes/séries: quando a API pede os lotes (422 com lotes_necessarios: produto
 * montado e componentes que controlam lote sem separação no lote), abre a distribuição compartilhada de cada item e
 * repete com eles. Devolve a resposta, ou null quando o usuário cancela (o lote continua aberto).
 */
async function efetivarComLotes(codigoLote, corpo) {
  let lotes = [];
  let r = null;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    r = await api_requisicao("POST", `/lote_montagem/${codigoLote}/efetivar`, { ...corpo, lotes });
    const pedidos = r && !r.ok && r.status === 422 && r.dados && Array.isArray(r.dados.lotes_necessarios) ? r.dados.lotes_necessarios : [];
    if (!pedidos.length) return r;
    if (typeof hideGlobalOverlay === "function") hideGlobalOverlay();
    const escolhidos = await informarLotesPendentes(pedidos);
    if (!escolhidos) {
      toastr["warning"]("Os lotes/séries não foram informados: o lote de montagem continua aberto.", "Lote não finalizado");
      return null;
    }
    lotes = [...lotes, ...escolhidos.map((p) => ({ tipo: p.tipo === "acabado" ? "P" : "PU", item: p.item, seq: p.seq, lotes: p.lotes }))];
  }
  return r;
}

/**
 * Finaliza o lote na API (POST /lote_montagem/:id/efetivar): entrada dos produtos e baixa dos componentes numa
 * única transação, pela rotina de estoque. `composicao` (opcional) substitui a composição de um item do lote.
 * Em erro (estoque insuficiente, permissão...), nada é gravado e o lote continua aberto.
 */
async function efetivarLote(codigoLote, composicao = null, itemLote = null) {
  const corpo = composicao ? { composicao, itens_composicao: itemLote ? [itemLote] : [] } : {};
  const r = await efetivarComLotes(codigoLote, corpo);
  if (r === null) return false;
  if (!r.ok) {
    await avisarErroApi(r, "Lote não finalizado");
    return false;
  }
  await Swal.fire({ icon: "success", title: "Lote finalizado", text: r.mensagem || "Lote finalizado com sucesso!", timer: 2500, showConfirmButton: false });
  return true;
}

function recarregarListagem() {
  if (isMobileDevice()) {
    loadMobileData(getCurrentMobileParams());
  } else if ($.fn.DataTable.isDataTable("#datatable")) {
    $("#datatable").DataTable().ajax.reload();
  }
}

async function confirmarComposicaoEFinalizar() {
  const modal = $("#modal-edicao-composicao");
  const codigoLote = modal.data("codigoLote");
  const itemLote = modal.data("itemLote");

  // Composição do item como está no modal (linhas restantes e quantidades digitadas; quantidade total do lote,
  // a mesma unidade da composição gravada que o modal mostra)
  const composicao = $("#tabela-composicao tbody tr").map(function () {
    const subproduto = $(this).data("id");
    const quantidade = parseFloat(String($(this).find(".quantidade-composicao").val() || "").replace(",", "."));
    return { item: itemLote, subproduto, quantidade: isNaN(quantidade) ? 0 : quantidade };
  }).get().filter((c) => c.subproduto);

  try {
    modal.find(".overlay").removeClass("d-none");
    const ok = await efetivarLote(codigoLote, composicao, itemLote);
    if (ok) {
      modal.modal("hide");
      recarregarListagem();
    }
  } finally {
    modal.find(".overlay").addClass("d-none");
  }
}

window.finalizarLoteDiretamente = finalizarLoteDiretamente;

async function finalizarLoteDiretamente(codigoLote) {
  if (await efetivarLote(codigoLote)) recarregarListagem();
}

$("#btn-confirmar-composicao")
  .off("click")
  .on("click", function () {
    confirmarComposicaoEFinalizar();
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
        language: IDIOMA_DATATABLE,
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