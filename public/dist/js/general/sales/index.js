import { datatable_html_sales, datatable_sales } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_put } from "../../helpers/api/put.js";
import { BoxShow, BoxStart } from "../../helpers/box.js";
import {
  datatable_html_status,
  datatable_status,
} from "../status/utils/datatable.js";

var dataTable;

function Box(id) {
  BoxShow();

  api_get("/pedido/" + id, {})
    .then((response) => {
      // Dados do pedido
      $("#box_codigo_pedido").text(response.codigo);

      let dataPreEntrega = moment(response.previsao_entrega).format(
        "DD/MM/YYYY"
      );
      $("#box_previsao_entrega").text(dataPreEntrega);

      let dataCadFormatada = moment(response.data_cadastro).format(
        "DD/MM/YYYY"
      );
      $("#box_data_cadastro").text(dataCadFormatada);

      $("#box_cliente").text(
        response.cliente
          ? response.cliente.codigo + " - " + response.cliente.nome
          : ""
      );
      $("#box_cliente_telefone").text(
        response.cliente ? response.cliente.telefone : ""
      );
      $("#box_tipo").text(
        response.cliente
          ? response.cliente.tipo === "J"
            ? "CNPJ: "
            : "CPF: "
          : ""
      );
      $("#box_doc").text(response.cliente ? response.cliente.doc : "");
      $("#box_vendedor").text(
        response.vendedor
          ? response.vendedor.codigo + " - " + response.vendedor.nome
          : ""
      );
      $("#box_tipo_receb").text(
        response.parcelas && response.parcelas.length > 0
          ? response.parcelas[0].tipo_receb.nome
          : ""
      );

      // Produtos
      if (response.produtos.length > 0) {
        let html = "";
        response.produtos.map((p) => {
          html += "<tr>";
          html += "   <td>" + p.codigo + "</td>";
          html += "   <td>" + p.produto.descricao + "</td>";
          html += "   <td>" + p.quantidade + "</td>";
          html += "   <td>" + p.unitario + "</td>";
          html += "   <td>" + p.total_liq + "</td>";
          html += "</tr>";
        });
        $("#box_itens_pedido").html(html);
      }

      // Parcelas
      if (response.parcelas.length > 0) {
        let html = "";
        response.parcelas.map((par) => {
          let vencimentoFormatado = par.vencimento
            .split("-")
            .reverse()
            .join("/");
          let faturadoFormatado = par.faturado === "S" ? "SIM" : "NÃO";
          let valorFormatado = new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(par.valor);

          html += "<tr>";
          html += "   <td>" + par.parcela + "</td>";
          html += "   <td>" + par.codigo + "</td>";
          html += "   <td>" + vencimentoFormatado + "</td>";
          html += "   <td>" + valorFormatado + "</td>";
          html += "   <td>" + faturadoFormatado + "</td>";
          html += "</tr>";
        });
        $("#box_parcelas").html(html);
      }

      $(".overlay").hide();
    })
    .catch((error) => {
      console.error(error);
      $(".overlay").hide();
    });
}

$(document).on("click", "[data-target='#modalStatus']", function () {
  let pedidoId = $(this).data("id");
  $("#modalStatus").data("pedido-id", pedidoId);

  api_get("/pedido/" + pedidoId, {})
    .then((response) => {
      $("#status_pedido").val(response.status ? response.status.codigo + " - " + response.status.descricao : "" );
    })
    .catch(() => {
      Swal.fire({
        title: "Atenção",
        text: "Erro ao buscar status do pedido.",
        icon: "warning",
      });
    });
});

$("#AlterarStatus").click(function () {
  let pedidoId = obterPedidoId();
  let novoStatusCodigo = obterCodigoStatus();

  if (!pedidoId || !novoStatusCodigo) {
    return;
  }

  AlteracaoStatus(pedidoId, novoStatusCodigo);
});

function obterPedidoId() {
  let pedidoId = $("#modalStatus").data("pedido-id");

  if (!pedidoId) {
    Swal.fire({
      title: "Atenção",
      text: "Pedido não encontrado! Atualize a página e verifique se o pedido ainda existe!",
      icon: "warning",
    });
    return null;
  }

  return pedidoId;
}

function obterCodigoStatus() {
  let novoStatusCompleto = $("input[name='status']").val();

  if (!novoStatusCompleto) {
    toastr["warning"]("Erro: Status não selecionado!", "Aviso");
    return null;
  }

  let novoStatusCodigo = novoStatusCompleto.split(" - ")[0];

  if (isNaN(novoStatusCodigo)) {
    toastr["danger"]("Código do status inválido!", "Erro");
    return null;
  }

  return parseInt(novoStatusCodigo);
}

function AlteracaoStatus(pedidoId, novoStatusCodigo) {
  const corpoRequisicao = JSON.stringify({
    codigo: pedidoId,
    status: novoStatusCodigo,
  });

  api_put(`/pedido/`, pedidoId, corpoRequisicao)
    .then(() => {
      toastr["success"](
        "Status do pedido #" + pedidoId + " atualizado.",
        "Sucesso"
      );
      $("#modalStatus").modal("hide");
      location.reload();
    })
    .catch((error) => {
      console.error("Erro ao alterar o status:", error);
      Swal.fire({
        title: "Erro ao alterar o status",
        text: "Entre em contato com o suporte!",
        icon: "warning",
      });
    });
}

$("#buscarStatus").click(function () {
  getStatus();
});

function getStatus() {
  $("#modal-dt-status").modal("show");

  if (!$.fn.DataTable.isDataTable("#datatable-status")) {
    var dt_status = datatable_status(true);
  } else {
    $("#datatable-status").DataTable().clear().destroy();
    var dt_status = datatable_status(true);
  }

  $("#modal-dt-status")
  .find("#datatable-status tbody")
  .on("click", "tr", function () {
    var rowData = dt_status.row(this).data();
    if (rowData && rowData.length > 0) {
      $("input[name='status_id']").val(rowData[0]);
      $("input[name='status']").val(rowData[0] + " - " + rowData[1]);
      $("#modal-dt-status").modal("hide");
    } else {
      console.error("No data available for selected row");
    }
  });
}

// Função para detectar dispositivos móveis
function isMobileDevice() {
    return (typeof window.orientation !== "undefined") || 
           (navigator.userAgent.indexOf('IEMobile') !== -1) ||
           (window.innerWidth <= 768);
}

// Função para renderizar cards
function renderCards(data, total, currentPage, pageLength) {
    const container = $('#cards-container');
    container.empty();
    
    data.forEach(item => {
        const card = `
            <div class="col-12 mb-3">
                <div class="card">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center" 
                         style="cursor: pointer;" 
                         data-id="${item[1]}">
                        <span>Pedido: ${item[1]}</span>
                        <span class="badge ${getBadgeClass(item[10])}">
                            ${item[10].replace(/<[^>]*>/g, '')}
                        </span>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Data:</strong> ${item[3]}</p>
                                <p class="mb-1"><strong>Cliente:</strong> ${item[4]}</p>
                                <p class="mb-1"><strong>Vendedor:</strong> ${item[5]}</p>
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Total:</strong> ${item[9]}</p>
                                <p class="mb-1"><strong>Status:</strong> ${item[11] ? item[11] : 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer">
                            <div class="col-12 d-flex justify-content-between">
                                <a href="${base_url}/sales/details_view/${item[1]}" class="btn btn-primary btn-sm">
                                    <i class="fas fa-eye"></i> Ver
                                </a>
                                <div class="btn-group">
                                    <button type="button" class="btn btn-default btn-sm dropdown-toggle" data-toggle="dropdown">
                                        <i class="fas fa-cog"></i> Opções
                                    </button>
                                    <div class="dropdown-menu dropdown-menu-right">
                                        ${item[13] == 1 ? `<a class="dropdown-item" href="${base_url}/sales/details/${item[1]}"><i class="fas fa-edit"></i> Editar</a>` : ''}
                                        <a class="dropdown-item" href="/sales/tag/${item[1]}" target="_blank">
                                            <i class="fas fa-tag"></i> Etiqueta
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-target="#printModal" data-id="${item[1]}">
                                            <i class="fas fa-print"></i> Imprimir
                                        </a>
                                        <a class="dropdown-item" href="javascript:void(0);" data-toggle="modal" data-id="${item[1]}" data-target="#modalStatus">
                                            <i class="fas fa-exchange-alt"></i> Status
                                        </a>
                                    </div>
                                </div>
                            </div>
                    </div>
                </div>
            </div>
        `;
        container.append(card);
    });
    
    // Adicionar evento de clique para abrir o box
    container.find('.card-header').on('click', function() {
        const pedidoId = $(this).data('id');
        Box(pedidoId);
    });
    
    // Renderizar paginação
    renderCardsPagination(total, currentPage, pageLength);
}

// Função para extrair classes CSS do badge da versão desktop
function getBadgeClass(desktopBadgeHtml) {
    // Extrair classes do HTML do badge desktop
    const classMatch = desktopBadgeHtml.match(/class="([^"]*)"/);
    if (classMatch && classMatch[1]) {
        const classes = classMatch[1].split(' ');
        // Encontrar a classe badge-* (badge-primary, badge-success, etc)
        const badgeClass = classes.find(cls => cls.startsWith('badge-'));
        return badgeClass ? badgeClass : 'badge-light';
    }
    return 'badge-light';
}

// Função para renderizar a paginação dos cards
function renderCardsPagination(total, currentPage, pageLength) {
    const totalPages = Math.ceil(total / pageLength);
    
    // Se não houver páginas, não renderizar paginação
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
    
    // Sempre mostrar a primeira página
    if (totalPages > 0) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === 0 ? 'current' : ''}" data-page="0">1</a>
        `;
    }
    
    // Calcular o range de páginas para mostrar
    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);
    
    // Ajustar para garantir que mostramos 5 páginas quando possível
    if (endPage - startPage < 4 && totalPages > 5) {
        if (currentPage < 3) {
            endPage = Math.min(4, totalPages - 1);
        } else if (currentPage > totalPages - 4) {
            startPage = Math.max(totalPages - 5, 1);
        }
    }
    
    // Mostrar reticências após a primeira página se necessário
    if (startPage > 1) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Mostrar páginas do meio
    for (let i = startPage; i <= endPage; i++) {
        if (i > 0 && i < totalPages - 1) {
            paginationHtml += `
                <a href="#" class="paginate_button ${i === currentPage ? 'current' : ''}" data-page="${i}">${i + 1}</a>
            `;
        }
    }
    
    // Mostrar reticências antes da última página se necessário
    if (endPage < totalPages - 2) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }
    
    // Sempre mostrar a última página se houver mais de uma página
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


// Gerenciar eventos de paginação dos cards
$(document).on('click', '#mobile-pagination a.paginate_button:not(.disabled)', function(e) {
    e.preventDefault();
    e.stopPropagation(); // Impedir propagação do evento
    
    const page = parseInt($(this).data('page'));
    if (!isNaN(page) && page >= 0) {
        // Mudar para a página selecionada no DataTable
        dataTable.page(page).draw('page');
        
        // Scroll suave para o topo dos cards
        $('html, body').animate({
            scrollTop: $('#cards-view').offset().top - 20
        }, 300);
    }
    
    return false;
});

$(document).ready(function () {
  // Verificar se é dispositivo móvel
    const mobileView = isMobileDevice();
    
    if (mobileView) {
        // Esconder a visualização de tabela e mostrar cards
        $("#datatable-list-sales").addClass('d-none');
        $("#cards-view").removeClass('d-none');
        
        // Inicializar DataTable mas não mostrar
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
        
        // Customizar o callback para também renderizar cards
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
        // Visualização normal para desktop
        $("#datatable-list-sales").html(datatable_html_sales());
        dataTable = datatable_sales();
    }
  filters(dataTable, "/pedido/");

  $("#datatable-sales tbody").on("click", "tr td:nth-child(5)", function () {
    let codigo = $(this).closest("tr").find("td:nth-child(2)").text();
    Box(codigo);
  });

  BoxStart();
  $("#box_tabela").on("change", () => {
    BoxTabelas();
  });

  $(".content-wrapper").append(datatable_html_status(true));

});

// Gerenciar eventos de paginação dos cards
$(document).on('click', '#cards-pagination .page-link', function(e) {
    e.preventDefault();
    const page = $(this).data('page');
    dataTable.page(page).draw('page');
});

// Atualizar a visualização quando a janela for redimensionada
$(window).on('resize', function() {
    const isMobileNow = isMobileDevice();
    const currentlyMobile = !$("#cards-view").hasClass('d-none');
    
    if (isMobileNow !== currentlyMobile) {
        location.reload();
    }
});
