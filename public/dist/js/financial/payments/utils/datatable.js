import { api_get } from "../../../helpers/api/get.js";

// Variável global para controle do modo
let isMobileMode = false;
let currentDataTable = null;

// Função para detectar se é mobile
function detectMobile() {
    return window.innerWidth <= 768;
}

// Função auxiliar para formatar datas
function formatarData(data) {
    if (!data || data === '0000-00-00' || data === '' || data === null || data === '1899-12-30') {
        return '';
    }
    
    const partes = data.split('-');
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    
    return data;
}

// Função auxiliar para formatar valores monetários
function formatarValor(valor) {
    if (!valor && valor !== 0) return '';
    const num = parseFloat(valor);
    if (isNaN(num)) return valor;
    return 'R$ ' + num.toLocaleString('pt-BR', { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
    });
}

// Função alternativa mais simples para determinar situação
function determinarSituacao(vencimento, dataPagamento) {
    // Se tem data de pagamento, está PAGO
    if (dataPagamento && dataPagamento !== '0000-00-00' && dataPagamento !== '' && 
        dataPagamento !== null && dataPagamento !== '1899-12-30') {
        return { 
            html: '<span class="badge badge-success">PAGO</span>',
            text: 'PAGO',
            class: 'success'
        };
    }
    
    // Se não tem vencimento, está SEM VENCIMENTO
    if (!vencimento || vencimento === '0000-00-00' || vencimento === '') {
        return { 
            html: '<span class="badge badge-secondary">SEM VENCIMENTO</span>',
            text: 'SEM VENCIMENTO',
            class: 'secondary'
        };
    }
    
    // Obter data atual no formato YYYY-MM-DD
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0];
    
    // Comparar strings diretamente (YYYY-MM-DD)
    if (vencimento < hojeStr) {
        return { 
            html: '<span class="badge badge-danger">VENCIDO</span>',
            text: 'VENCIDO',
            class: 'danger'
        };
    } else {
        return { 
            html: '<span class="badge badge-warning">À VENCER</span>',
            text: 'À VENCER',
            class: 'warning'
        };
    }
}

// Função para criar cards
function criarCardsRecebimentos(data) {
    const container = document.getElementById('payments-cards');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!data || data.length === 0) {
        container.innerHTML = `
            <div class="text-center py-4">
                <p class="text-muted">Nenhum registro encontrado</p>
            </div>
        `;
        return;
    }
    
    data.forEach(item => {
        const situacao = determinarSituacao(item.vencimento, item.data_pagamento);
        const fornecedorTexto = item.fornecedor ? `${item.fornecedor.codigo || ''} ${item.fornecedor.nome_fantasia ? '/ ' + item.fornecedor.nome_fantasia : ''}`.trim() : '-';
        
        const card = document.createElement('div');
        card.className = 'payment-card';
        card.innerHTML = `
            <div class="payment-card-header bg-primary">
                <div>
                    <strong>Código: ${item.codigo}</strong>
                    <div class="" style="font-size: 0.85rem;">Documento: ${item.documento || '-'}</div>
                </div>
                <div>
                    <span class="payment-card-badge payment-card-badge-${situacao.class}">
                        ${situacao.text}
                    </span>
                </div>
            </div>
            <div class="payment-card-body">
                <div class="payment-card-row">
                    <div class="payment-card-label">Filial:</div>
                    <div class="payment-card-value">${item.filial.codigo} / ${item.filial.nome_reduz || '-'}</div>
                </div>
                <div class="payment-card-row">
                    <div class="payment-card-label">fornecedor:</div>
                    <div class="payment-card-value">${fornecedorTexto}</div>
                </div>
                <div class="payment-card-row">
                    <div class="payment-card-label">Valor:</div>
                    <div class="payment-card-value">${formatarValor(item.valor)}</div>
                </div>
                <div class="payment-card-row">
                    <div class="payment-card-label">Vencimento:</div>
                    <div class="payment-card-value">${formatarData(item.vencimento)}</div>
                </div>
                <div class="payment-card-row">
                    <div class="payment-card-label">Lançamento:</div>
                    <div class="payment-card-value">${formatarData(item.data_lancamento)}</div>
                </div>
                <div class="payment-card-row">
                    <div class="payment-card-label">Pagamento:</div>
                    <div class="payment-card-value">${formatarData(item.data_pagamento)}</div>
                </div>
                <div class="payment-card-actions">
                    <a href="${base_url}/financial/payments/edit/${item.codigo}" class="btn btn-sm btn-default">Editar</a>
                    <a href="${base_url}/financial/payments/baixar${item.codigo}" class="btn btn-sm btn-default">Baixar</a>
                    <a href="${base_url}/financial/payments/boleto${item.codigo}" class="btn btn-sm btn-default">Boleto</a>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// Função para carregar dados (usada tanto para tabela quanto para cards)
async function carregarDados(params_get, isForCards = false) {
    try {
        const response = await api_get("/contas_pagar/", params_get);
        console.log(response);
        
        if (isForCards) {
            return response.data;
        }
        
        return {
            objs: response.data.map(value => {
                const situacao = determinarSituacao(value.vencimento, value.data_pagamento);
                const fornecedorTexto = value.fornecedor ? `${value.fornecedor.codigo || ''} ${value.fornecedor.nome_fantasia ? '/ ' + value.fornecedor.nome_fantasia : ''}`.trim() : '-';
                
                return [
                    value.codigo,
                    value.codigo,
                    `${value.filial.codigo} / ${value.filial.nome_reduz || '-'}`, 
                    value.documento,
                    fornecedorTexto,
                    formatarValor(value.valor),
                    formatarData(value.vencimento),
                    formatarData(value.data_lancamento),
                    formatarData(value.data_pagamento),
                    situacao.html,
                    `<div class="btn-group">
                        <a href="${base_url}/financial/payments/edit/${value.codigo}" class="btn btn-default">Editar</a>
                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                            <span class="sr-only">Toggle Dropdown</span>
                        </button>
                        <div class="dropdown-menu">
                            <a class="dropdown-item" href="${base_url}/financial/payment/baixar${value.codigo}">Baixar</a>
                            <a class="dropdown-item" href="${base_url}/financial/payment/estornar${value.codigo}">Estornar</a>
                            <a class="dropdown-item" href="${base_url}/financial/payment/boleto${value.codigo}">Boleto</a>
                        </div>
                    </div>`
                ];
            }),
            total: response.total
        };
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        return isForCards ? [] : { objs: [], total: 0 };
    }
}

// Função auxiliar para obter parâmetros do filtro
function obterParametrosFiltro() {
    var situacao = $("#situacao").val();
    var data_inicial = $("#data_inicial").val();
    var data_final = $("#data_final").val();
    var filtrar_pendentes = !situacao || situacao === "pendentes";

    return {
        offset: 0,
        limit: 10,
        ordem: JSON.stringify([{ campo: "codigo", ordem: "desc" }]),
        texto: $("input[name=qtxt]").val(),
        situacao: situacao,
        data_inicial: data_inicial,
        data_final: data_final,
        filtrar_pendentes: filtrar_pendentes,
        filtrar_vencimento_inicial: !!data_inicial,
        filtrar_vencimento_final: !!data_final
    };
}

// Função para recarregar cards
async function recarregarCards() {
    const params_get = obterParametrosFiltro();
    const dados = await carregarDados(params_get, true);
    criarCardsRecebimentos(dados);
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
      { 
        responsivePriority: 7, 
        targets: 6,
        className: "text-right"
      },
      { responsivePriority: 8, targets: 7 },
      { responsivePriority: 9, targets: 8 },
      { responsivePriority: 10, targets: 9 },
    ],
    lengthMenu: [
      [10, 25, 50],
      [10, 25, 50],
    ],
    aaSorting: [[0, "desc"]],
    ajax: async (data, callback) => {
      var column_to_order = "";
      if (data.order[0].column == 0) column_to_order = "codigo";
      if (data.order[0].column == 1) column_to_order = "filial";
      if (data.order[0].column == 2) column_to_order = "documento";
      if (data.order[0].column == 4) column_to_order = "fornecedor";
      if (data.order[0].column == 5) column_to_order = "valor";
      if (data.order[0].column == 6) column_to_order = "vencimento";
      if (data.order[0].column == 7) column_to_order = "data_lancamento";
      if (data.order[0].column == 8) column_to_order = "data_pagamento";
      if (data.order[0].column == 3) column_to_order = "situacao";

      var params_get = {
        offset: data.start,
        limit: data.length,
        ordem: JSON.stringify([
          { campo: column_to_order, ordem: data.order[0].dir },
        ]),
        texto: data.search.value,
      };

      api_get("/contas_pagar/", params_get).then((response) => {
        const objs = [];

        $.each(response.data, function (index, value) {
          let obj = [];
          obj.push(value.codigo);
          obj.push(`${value.filial.codigo} / ${value.filial.nome_reduz || '-'}`);
          obj.push(value.documento);
          const fornecedorTexto = value.fornecedor ? `${value.fornecedor.codigo || ''} ${value.fornecedor.nome_fantasia ? '/ ' + value.fornecedor.nome_fantasia : ''}`.trim() : '-';
          obj.push(fornecedorTexto);
          obj.push(formatarValor(value.valor));
          obj.push(formatarData(value.vencimento));
          obj.push(formatarData(value.data_lancamento));
          obj.push(formatarData(value.data_pagamento));
          const situacao = determinarSituacao(value.vencimento, value.data_pagamento);
          obj.push(situacao.html);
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
      {responsivePriority: 1, targets: 0, checkboxes: { selectRow: true }, orderable: false},
      { responsivePriority: 2, targets: 1 },
      { responsivePriority: 3, targets: 2 },
      { responsivePriority: 4, targets: 3 },
      { responsivePriority: 5, targets: 4 },
      { responsivePriority: 6, targets: 5 },
      { responsivePriority: 7, targets: 6 },
      { responsivePriority: 8, targets: 7, className: "text-right"},
      { responsivePriority: 9, targets: 8 },
      { responsivePriority: 10, targets: 9 },
      { responsivePriority: 11, targets: 10 },
      { responsivePriority: 12, targets: -1 },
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
      if (data.order[0].column == 2) column_to_order = "filial";
      if (data.order[0].column == 3) column_to_order = "documento";
      if (data.order[0].column == 4) column_to_order = "fornecedor";
      if (data.order[0].column == 5) column_to_order = "valor";
      if (data.order[0].column == 6) column_to_order = "vencimento";
      if (data.order[0].column == 7) column_to_order = "data_lancamento";
      if (data.order[0].column == 8) column_to_order = "data_pagamento";
      if (data.order[0].column == 9) column_to_order = "situacao";

      // Obter valores dos filtros
      var situacao = $("#situacao").val();
      var data_inicial = $("#data_inicial").val();
      var data_final = $("#data_final").val();
      var filtrar_pendentes = !situacao || situacao === "pendentes";

      var params_get = {
        offset: data.start,
        limit: data.length,
        ordem: JSON.stringify([
          { campo: column_to_order, ordem: data.order[0].dir },
        ]),
        texto: $("input[name=qtxt]").val(),
        situacao: situacao,
        data_inicial: data_inicial,
        data_final: data_final,
        filtrar_pendentes: filtrar_pendentes,
        filtrar_vencimento_inicial: !!data_inicial,
        filtrar_vencimento_final: !!data_final
      };

      // Verificar se é mobile e carregar cards
      if (detectMobile()) {
        isMobileMode = true;
        const dados = await carregarDados(params_get, true);
        criarCardsRecebimentos(dados);
        
        // Retornar dados vazios para a tabela (ela será escondida pelo CSS)
        callback({
          draw: data.draw,
          recordsTotal: dados.length,
          recordsFiltered: dados.length,
          data: []
        });
      } else {
        isMobileMode = false;
        const resultado = await carregarDados(params_get, false);
        
        callback({
          draw: data.draw,
          recordsTotal: resultado.total,
          recordsFiltered: resultado.total,
          data: resultado.objs
        });
      }
    },
    initComplete: function(settings, json) {
      currentDataTable = this.api();
      
      // Adicionar evento ao botão Buscar
      $('#btnBuscar').on('click', function() {
        if (detectMobile()) {
          // Recarregar cards para mobile
          recarregarCards();
        } else {
          // Recarregar tabela para desktop
          currentDataTable.ajax.reload();
        }
      });
      
      // Adicionar evento ao botão Limpar
      $('#btnLimparBusca').on('click', function() {
        $("input[name=qtxt]").val('');
        $("#data_inicial").val('');
        $("#data_final").val('');
        $("#situacao").val('pendentes');
        
        if (detectMobile()) {
          recarregarCards();
        } else {
          currentDataTable.ajax.reload();
        }
      });
      
      // Detectar redimensionamento da tela
      let resizeTimer;
      $(window).on('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
          const agoraMobile = detectMobile();
          
          if (agoraMobile && !isMobileMode) {
            // Se mudou para mobile, carregar cards
            isMobileMode = true;
            recarregarCards();
          } else if (!agoraMobile && isMobileMode) {
            // Se mudou para desktop, recarregar tabela
            isMobileMode = false;
            currentDataTable.ajax.reload();
          }
        }, 250);
      });
      
      // Verificar inicialmente se é mobile
      if (detectMobile()) {
        isMobileMode = true;
        recarregarCards();
      }
    },
    drawCallback: function(settings) {
      // Se for mobile, garantir que a tabela esteja escondida
      if (detectMobile()) {
        $('#datatable').hide();
        $('#payments-cards').show();
      } else {
        $('#datatable').show();
        $('#payments-cards').hide();
      }
    }
  };
  return params;
}

function get_html_list() {
  return (
    '<div class="payments-cards-container" id="payments-cards">' +
    '    <!-- Cards serão carregados aqui para dispositivos móveis -->' +
    '</div>' +
    '<table id="datatable" class="table table-striped">' +
    "<thead>" +
    "<tr>" +
    "<th></th>" +
    "<th>Cód.</th>" +
    "<th>Filial</th>" +
    "<th>Documento</th>" +
    "<th>Fornecedor</th>" +
    "<th>Valor</th>" +
    "<th>Vencimento</th>" +
    "<th>Lançamento</th>" +
    "<th>Pagamento</th>" +
    "<th>Situação</th>" +
    "<th>Ações</th>" +
    "</tr>" +
    "</thead>" +
    "<tbody></tbody>" +
    "</table>"
  );
}

function get_html_modal() {
  return (
    '<div class="modal fade" id="modal-dt-payment_type" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">' +
    '<div class="modal-dialog modal-xl" role="document">' +
    '<div class="modal-content">' +
    '<div class="modal-header">' +
    '<h5 class="modal-title">Tipo de Recebimento</h5>' +
    '<button type="button" class="close" data-dismiss="modal" aria-label="Close">' +
    '<span aria-hidden="true">&times;</span>' +
    "</button>" +
    "</div>" +
    '<div class="modal-body">' +
    '<table id="datatable" class="table table-striped" style="cursor:pointer">' +
    "<thead>" +
    "<tr>" +
    "<th>Cód.</th>" +
    "<th>Filial</th>" +
    "<th>Documento</th>" +
    "<th>Situação</th>" +
    "<th>Fornecedor</th>" +
    "<th>Valor</th>" +
    "<th>Vencimento</th>" +
    "<th>Lançamento</th>" +
    "<th>Pagamento</th>" +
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
  /* gerando parâmetros para listagem em tela */
  if (is_modal == false) {
    var params = get_params_list();
  } else {
  /* gerando parâmetros para listagem em modal */
    var params = get_params_modal();
  }

  return $("#datatable").DataTable(params);
}

export { datatable_html, datatable, recarregarCards };