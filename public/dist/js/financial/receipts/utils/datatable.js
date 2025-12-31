import { api_get } from "../../../helpers/api/get.js";

// Função auxiliar para formatar datas
function formatarData(data) {
  if (!data || data === '0000-00-00' || data === '' || data === null || data === '1899-12-30') {
    return '';
  }
  
  // Converte de YYYY-MM-DD para DD/MM/YYYY
  const partes = data.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  
  return data;
}

// Função auxiliar para formatar valores monetários
function formatarValor(valor) {
  if (!valor && valor !== 0) return '';
  // Converte para número e formata com 2 casas decimais
  const num = parseFloat(valor);
  if (isNaN(num)) return valor;
  // Formata com R$ na frente
  return 'R$ ' + num.toLocaleString('pt-BR', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });
}

// Função para determinar a situação com base nas datas
function determinarSituacao(vencimento, dataPagamento) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0); // Remove horas para comparar apenas datas
  
  // Se tem data de pagamento válida, está PAGO
  if (dataPagamento && dataPagamento !== '0000-00-00' && dataPagamento !== '' && 
      dataPagamento !== null && dataPagamento !== '1899-12-30') {
    return '<span class="badge badge-success">PAGO</span>';
  }
  
  // Se não tem data de pagamento, verifica o vencimento
  if (vencimento && vencimento !== '0000-00-00' && vencimento !== '') {
    const dataVencimento = new Date(vencimento);
    dataVencimento.setHours(0, 0, 0, 0);
    
    // Compara as datas
    if (dataVencimento < hoje) {
      return '<span class="badge badge-danger">VENCIDO</span>';
    } else {
      return '<span class="badge badge-warning">À VENCER</span>';
    }
  }
  
  // Se não tem vencimento definido
  return '<span class="badge badge-secondary">SEM VENCIMENTO</span>';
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
      if (data.order[0].column == 3) column_to_order = "num_bloqueto";
      if (data.order[0].column == 4) column_to_order = "situacao";
      if (data.order[0].column == 5) column_to_order = "cliente";
      if (data.order[0].column == 6) column_to_order = "valor";
      if (data.order[0].column == 7) column_to_order = "vencimento";
      if (data.order[0].column == 8) column_to_order = "data_lancamento";
      if (data.order[0].column == 9) column_to_order = "data_pagamento";

      var params_get = {
        offset: data.start,
        limit: data.length,
        ordem: JSON.stringify([
          { campo: column_to_order, ordem: data.order[0].dir },
        ]),
        texto: data.search.value,
      };

      api_get("/contas_receber/", params_get).then((response) => {
        const objs = [];

        $.each(response.data, function (index, value) {
          let obj = [];
          obj.push(value.codigo);
          obj.push(value.filial);
          obj.push(value.documento);
          obj.push(value.num_bloqueto);
          obj.push(value.situacao || determinarSituacao(value.vencimento, value.data_pagamento)); 
          obj.push(`${value.cliente_codigo} / ${value.cliente_nome}`);
          obj.push(formatarValor(value.valor));
          obj.push(formatarData(value.vencimento));
          obj.push(formatarData(value.data_lancamento));
          obj.push(formatarData(value.data_pagamento));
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
      {responsivePriority: 1, targets: 0, checkboxes: { selectRow: true }, orderable: false,},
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
      if (data.order[0].column == 4) column_to_order = "num_bloqueto";
      if (data.order[0].column == 5) column_to_order = "situacao";
      if (data.order[0].column == 6) column_to_order = "cliente";
      if (data.order[0].column == 7) column_to_order = "valor";
      if (data.order[0].column == 8) column_to_order = "vencimento";
      if (data.order[0].column == 9) column_to_order = "data_lancamento";
      if (data.order[0].column == 10) column_to_order = "data_pagamento";

      // Obter valores dos filtros
      var situacao = $("#situacao").val();
      var data_inicial = $("#data_inicial").val();
      var data_final = $("#data_final").val();
      
      // Aplicar filtro padrão (apenas pendentes) se não houver filtro de situação selecionado
      // ou se estiver selecionado "pendentes"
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
        // Adicionar parâmetros específicos para cada filtro
        filtrar_pendentes: filtrar_pendentes,
        filtrar_vencimento_inicial: data_inicial ? true : false,
        filtrar_vencimento_final: data_final ? true : false
      };

      api_get("/contas_receber/", params_get).then((response) => {
        const objs = [];
        $.each(response.data, function (index, value) {
          let obj = [];
          obj.push(value.codigo);
          obj.push(value.codigo);
          obj.push(value.filial);
          obj.push(value.documento);
          obj.push(value.num_bloqueto);
          obj.push(determinarSituacao(value.vencimento, value.data_pagamento));
          obj.push(`${value.cliente.codigo} / ${value.cliente.nome}`);
          obj.push(formatarValor(value.valor));
          obj.push(formatarData(value.vencimento));
          obj.push(formatarData(value.data_lancamento));
          obj.push(formatarData(value.data_pagamento));
          obj.push('<div class="btn-group">'+
              '<a href="'+base_url+'/financial/receipts/edit/'+value.codigo+'" class="btn btn-default">Editar</a>'+
              '<button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">'+
                '<span class="sr-only">Toggle Dropdown</span>'+
              '</button>'+
              '<div class="dropdown-menu" role="menu" style="">'+
                '<a class="dropdown-item" href="'+base_url+'/financial/receipt/baixar'+value.codigo+'">Baixar</a>'+
                '<a class="dropdown-item" href="'+base_url+'/financial/receipt/estornar'+value.codigo+'">Estornar</a>'+
                '<a class="dropdown-item" href="'+base_url+'/financial/receipt/boleto'+value.codigo+'">Boleto</a>'+
              '</div>'+
            '</div>');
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
    initComplete: function() {
      // Adicionar evento ao botão Buscar
      $('#btnBuscar').on('click', function() {
        var table = $('#datatable').DataTable();
        table.ajax.reload();
      });
      
      // Adicionar evento ao botão Limpar
      $('#btnLimparBusca').on('click', function() {
        // Limpar os campos do filtro
        $("input[name=qtxt]").val('');
        $("#data_inicial").val('');
        $("#data_final").val('');
        $("#situacao").val('pendentes');
        
        // Recarregar a tabela com filtros limpos
        var table = $('#datatable').DataTable();
        table.ajax.reload();
      });
    }
  };
  return params;
}

function get_html_list() {
  return (
    '<table id="datatable" class="table table-striped">' +
    "<thead>" +
    "<tr>" +
    "<th></th>" +
    "<th>Cód.</th>" +
    "<th>Filial</th>" +
    "<th>Documento</th>" +
    "<th>Num. Bloqueto</th>" +
    "<th>Situação</th>" +
    "<th>Cliente</th>" +
    "<th>Valor</th>" +
    "<th>Vencimento</th>" +
    "<th>Lançamento</th>" +
    "<th>Pagamento</th>" +
    "<th>Ações</th>" +
    "</tr>" +
    "</thead>" +
    "<tbody></tbody>" +
    "</table>"
  );
}

function get_html_modal() {
  return (
    '<div class="modal fade" id="modal-dt-receipt_type" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">' +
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
    "<th>Num. Bloqueto</th>" +
    "<th>Situação</th>" +
    "<th>Cliente</th>" +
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

export { datatable_html, datatable };