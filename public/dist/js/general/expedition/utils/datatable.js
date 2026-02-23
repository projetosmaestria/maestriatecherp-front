import { api_get } from "../../../helpers/api/get.js";

// Variável global para controle do modo
let isMobileMode = false;
let currentDataTable = null;

// Função para detectar se é mobile
function detectMobile() {
    return window.innerWidth <= 768;
}

// Função para formatar data/hora
function formatarDataHora(dataHora) {
    if (!dataHora || dataHora === '0000-00-00 00:00:00' || dataHora === '' || dataHora === null) {
        return '';
    }
    
    try {
        const data = new Date(dataHora);
        if (isNaN(data.getTime())) return dataHora;
        
        const dia = data.getDate().toString().padStart(2, '0');
        const mes = (data.getMonth() + 1).toString().padStart(2, '0');
        const ano = data.getFullYear();
        const horas = data.getHours().toString().padStart(2, '0');
        const minutos = data.getMinutes().toString().padStart(2, '0');
        
        return `${dia}/${mes}/${ano} ${horas}:${minutos}`;
    } catch (error) {
        return dataHora;
    }
}

// Função para formatar valores monetários
function formatarValor(valor) {
    if (!valor && valor !== 0) return 'R$ 0,00';
    const num = parseFloat(valor);
    if (isNaN(num)) return 'R$ 0,00';
    return 'R$ ' + num.toLocaleString('pt-BR', { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
    });
}

// Função para determinar situação da expedição
function determinarSituacao(situacao) {
    if (situacao === 'A') {
        return { 
            html: '<span class="badge badge-warning">AGUARDANDO</span>',
            text: 'AGUARDANDO',
            class: 'warning'
        };
    } else if (situacao === 'E') {
        return { 
            html: '<span class="badge badge-success">ENTREGUE</span>',
            text: 'ENTREGUE',
            class: 'success'
        };
    } else {
        return { 
            html: '<span class="badge badge-secondary">DESCONHECIDA</span>',
            text: 'DESCONHECIDA',
            class: 'secondary'
        };
    }
}

async function carregarDados(params_get, isForCards = false) {
    try {
        const response = await api_get("/expedicao/", params_get);
        console.log(response);
        
        if (isForCards) {
            return response.data;
        }
        
        // Para cada expedição, buscar a contagem de fotos das notas
        const objs = await Promise.all(response.data.map(async (value) => {
            const situacao = determinarSituacao(value.situacao);
            
            // Formatar data_hora_cadastro
            const dataFormatada = formatarDataHora(value.data_hora_cadastro);

            // Calcular soma total das notas
            let totalNotas = 0;
            if (value.notas && Array.isArray(value.notas)) {
                totalNotas = value.notas.reduce((soma, nota) => {
                    return soma + parseFloat(nota.total_nf || 0);
                }, 0);
            }

            const totalFormatado = formatarValor(totalNotas);

            const veiculoFormatado = (!value.veiculo || value.veiculo === 0) ? '-' : value.veiculo.placa || '-';

            // Contar notas com fotos
            let notasComFotos = 0;
            let totalNotasExpedicao = 0;
            
            if (value.notas && Array.isArray(value.notas)) {
                totalNotasExpedicao = value.notas.length;
                
                // Para cada nota, verificar se tem fotos
                for (const nota of value.notas) {
                    try {
                        // Buscar fotos da nota - filtrando por numero_nf E expedicao_id
                        const fotosResponse = await api_get(`/fotos_exped?numero_nf=${nota.codigo}&expedicao_id=${value.codigo}`);
                        
                        // Verificar se a resposta tem dados e se as fotos realmente pertencem a esta nota
                        if (fotosResponse && fotosResponse.data && Array.isArray(fotosResponse.data)) {
                            // Filtrar apenas as fotos que têm o numero_nf exato desta nota
                            const fotosDaNota = fotosResponse.data.filter(foto => 
                                foto.numero_nf == nota.codigo && foto.expedicao_id == value.codigo
                            );
                            
                            if (fotosDaNota.length > 0) {
                                notasComFotos++;
                            }
                        }
                    } catch (error) {
                        console.error(`Erro ao buscar fotos da nota ${nota.codigo}:`, error);
                    }
                }
            }
            
            // Gerar HTML para a coluna de progresso de fotos
            let progressoFotosHtml = '';
            if (totalNotasExpedicao === 0) {
                progressoFotosHtml = '<span class="badge badge-secondary">Sem notas</span>';
            } else if (notasComFotos === totalNotasExpedicao) {
                progressoFotosHtml = '<span class="badge badge-success">Completo</span>';
            } else {
                progressoFotosHtml = `<span class="badge badge-warning">${notasComFotos}/${totalNotasExpedicao} Notas</span>`;
            }

            return [
                value.codigo,
                value.codigo,
                dataFormatada,
                value.responsavel?.apelido || '-',
                value.transportadora?.codigo + ' / ' + value.transportadora?.nome_fantasia || '-',
                veiculoFormatado,
                totalFormatado,
                progressoFotosHtml,
                situacao.html,
                `<div class="btn-group">
                    <a href="${base_url}/general/expedition/exp_invoices/${value.codigo}" class="btn btn-default">Ver</a>
                </div>`
            ];
        }));
        
        return {
            objs: objs,
            total: response.total
        };
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        return isForCards ? [] : { objs: [], total: 0 };
    }
}

function criarCardsExpedicao(data) {
    const container = document.getElementById('expedition-cards');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!data || data.length === 0) {
        container.innerHTML = `
            <div class="text-center py-5">
                <i class="fas fa-box-open fa-3x text-muted mb-3"></i>
                <p class="text-muted">Nenhuma expedição encontrada</p>
            </div>
        `;
        return;
    }
    
    // Usar Promise.all para processar todas as expedições em paralelo
    Promise.all(data.map(async (item) => {
        const situacao = determinarSituacao(item.situacao);
        
        // Calcular total das notas
        let totalNotas = 0;
        if (item.notas && Array.isArray(item.notas)) {
            totalNotas = item.notas.reduce((soma, nota) => {
                return soma + parseFloat(nota.total_nf || 0);
            }, 0);
        }
        
        // Contar notas com fotos
        let notasComFotos = 0;
        let totalNotasExpedicao = 0;
        
        if (item.notas && Array.isArray(item.notas)) {
            totalNotasExpedicao = item.notas.length;
            
            // Para cada nota, verificar se tem fotos
            for (const nota of item.notas) {
                try {
                    const fotosResponse = await api_get(`/fotos_exped?numero_nf=${nota.codigo}&expedicao_id=${item.codigo}`);
                    
                    // Filtrar apenas as fotos que pertencem exatamente a esta nota
                    if (fotosResponse && fotosResponse.data && Array.isArray(fotosResponse.data)) {
                        const fotosDaNota = fotosResponse.data.filter(foto => 
                            foto.numero_nf == nota.codigo && foto.expedicao_id == item.codigo
                        );
                        
                        if (fotosDaNota.length > 0) {
                            notasComFotos++;
                        }
                    }
                } catch (error) {
                    console.error(`Erro ao buscar fotos da nota ${nota.codigo}:`, error);
                }
            }
        }
        
        // Gerar HTML para o progresso de fotos
        let progressoFotosHtml = '';
        if (totalNotasExpedicao === 0) {
            progressoFotosHtml = '<span class="badge badge-secondary">Sem notas</span>';
        } else if (notasComFotos === totalNotasExpedicao) {
            progressoFotosHtml = '<span class="badge badge-success">Completo</span>';
        } else {
            progressoFotosHtml = `<span class="badge badge-warning">${notasComFotos}/${totalNotasExpedicao}</span>`;
        }
        
        const veiculoFormatado = (!item.veiculo || item.veiculo === 0) ? '-' : item.veiculo.placa || '-';
        const dataFormatada = formatarDataHora(item.data_hora_cadastro);
        const totalFormatado = formatarValor(totalNotas);
        
        return {
            item,
            situacao,
            veiculoFormatado,
            dataFormatada,
            totalFormatado,
            progressoFotosHtml,
            notasComFotos,
            totalNotasExpedicao
        };
    })).then(resultados => {
        resultados.forEach(({item, situacao, veiculoFormatado, dataFormatada, totalFormatado, progressoFotosHtml}) => {
            const card = document.createElement('div');
            card.className = 'expedition-card';
            card.innerHTML = `
                <div class="expedition-card-header bg-primary">
                    <div class="expedition-card-code">
                        Código: ${item.codigo}
                    </div>
                    <div>
                        <span class="expedition-card-badge badge-${situacao.class}">
                            ${situacao.text}
                        </span>
                    </div>
                </div>
                
                <div class="expedition-card-body">
                    <div class="expedition-card-info-group">
                        <div class="expedition-card-label">Cadastro</div>
                        <div class="expedition-card-value">${dataFormatada}</div>
                    </div>
                    
                    <div class="expedition-card-info-group">
                        <div class="expedition-card-label">Responsável</div>
                        <div class="expedition-card-value">${item.responsavel?.apelido || '-'}</div>
                    </div>
                    
                    <div class="expedition-card-row">
                        <div class="expedition-card-col">
                            <div class="expedition-card-info-group">
                                <div class="expedition-card-label">Transportadora</div>
                                <div class="expedition-card-value">${item.transportadora?.codigo + ' / ' + item.transportadora?.nome_fantasia || '-'}</div>
                            </div>
                        </div>
                    </div>

                    <div class="expedition-card-row">
                        <div class="expedition-card-col">
                            <div class="expedition-card-info-group">
                                <div class="expedition-card-label">Veículo</div>
                                <div class="expedition-card-value">${veiculoFormatado || '-'}</div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="expedition-card-info-group">
                        <div class="expedition-card-label">Progresso Fotos</div>
                        <div class="expedition-card-value">${progressoFotosHtml}</div>
                    </div>
                    
                    <div class="expedition-card-total">
                        <div class="expedition-card-total-label">Valor Total</div>
                        <div class="expedition-card-total-value">${totalFormatado}</div>
                    </div>
                    
                    <div class="expedition-card-actions">
                        <a href="${base_url}/general/expedition/exp_invoices/${item.codigo}" class="btn btn-sm btn-default">
                            Ver
                        </a>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    });
}

// Função auxiliar para obter parâmetros do filtro
function obterParametrosFiltro() {
    const situacaoFiltro = $("select[name=situacao]").val();
    
    // Determinar situação para filtro
    let situacaoApi = '';
    if (situacaoFiltro === 'A') {
        situacaoApi = 'A';
    } else if (situacaoFiltro === 'E') {
        situacaoApi = 'E';
    }
    // Se for vazio ou null, busca todas
    
    const dataInicial = $("input[name=data_inicial]").val();
    const dataFinal = $("input[name=data_final]").val();
    
    return {
        offset: 0,
        limit: 10,
        ordem: JSON.stringify([{ campo: "codigo", ordem: "desc" }]),
        texto: $("input[name=qtxt]").val(),
        situacao: situacaoApi,
        data_inicial: dataInicial && dataInicial !== '' ? 
            moment(dataInicial, 'DD/MM/YYYY').format('YYYY-MM-DD') : "",
        data_final: dataFinal && dataFinal !== '' ? 
            moment(dataFinal, 'DD/MM/YYYY').format('YYYY-MM-DD') : ""
    };
}

// Função para recarregar cards
async function recarregarCards() {
    const params_get = obterParametrosFiltro();
    const dados = await carregarDados(params_get, true);
    criarCardsExpedicao(dados);
}

function get_params_modal() {
      var params = {
            "responsive": true, 
            "lengthChange": true, 
            "pageLength" : 10,
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "processing": true,
            "serverSide": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0 },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },
            ],
            "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
            "aaSorting": [ [0,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                  if(data.order[0].column == 1)
                        column_to_order = "data_hora_cadastro";
                  if(data.order[0].column == 2)
                        column_to_order = "responsavel";
                  if(data.order[0].column == 3)
                        column_to_order = "transportadora";
                  if(data.order[0].column == 4)
                        column_to_order = "veiculo";    
                  if(data.order[0].column == 5)
                        column_to_order = "total";
                  if(data.order[0].column == 6)
                        column_to_order = "situacao";

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : data.search.value,
                        situacao: 'A' // Modal sempre busca apenas Aguardando
                  };

                  api_get('/expedicao/', params_get).then(response => {
                        
                    const objs = [];

                    $.each(response.data, function (index, value) {
                        const situacao = determinarSituacao(value.situacao);
                        
                        // Formatar data_hora_cadastro
                        const dataFormatada = formatarDataHora(value.data_hora_cadastro);

                        // Calcular soma total das notas
                        let totalNotas = 0;
                        if (value.notas && Array.isArray(value.notas)) {
                            totalNotas = value.notas.reduce((soma, nota) => {
                                return soma + parseFloat(nota.total_nf || 0);
                            }, 0);
                        }

                        // Formatar o valor monetário
                        const totalFormatado = formatarValor(totalNotas);

                        // Verificar se veiculo é 0, undefined ou null e substituir por "-"
                        const veiculoFormatado = (!value.veiculo || value.veiculo === 0) ? '-' : value.veiculo;

                        let obj = [];
                        obj.push(value.codigo);
                        obj.push(dataFormatada)
                        obj.push(value.responsavel || '-');
                        obj.push(value.transportadora || '-');
                        obj.push(veiculoFormatado);
                        obj.push(totalFormatado);
                        obj.push(situacao.html);
                        objs.push(obj);
                    });

                    var json_data = {
                        "draw"            : data.draw,
                        "recordsTotal"    : response.total,
                        "recordsFiltered" : response.total,
                        "data"            : objs
                    };
                    callback(json_data);
                });

            }
      };
      return params;
}

function get_params_list() {
      var params = {
            "responsive": true, 
            "lengthChange": true, 
            "pageLength" : 10,
            "autoWidth": false,
            "ordering": true,
            "language": {
                  "url": "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json"
            },
            "searching": true,
            "processing": true,
            "serverSide": true,
            "columnDefs": [
                  { "responsivePriority": 1, "targets": 0, 'checkboxes': {'selectRow': true}, 'orderable': false },
                  { "responsivePriority": 2, "targets": 1 },
                  { "responsivePriority": 3, "targets": 2 },
                  { "responsivePriority": 4, "targets": 3 },
                  { "responsivePriority": 5, "targets": 4 },
                  { "responsivePriority": 6, "targets": 5 },
                  { "responsivePriority": 7, "targets": 6 },
                  { "responsivePriority": 8, "targets": 7 },  // Progresso Fotos
                  { "responsivePriority": 9, "targets": 8 },  // Situação
                  { "responsivePriority": 10, "targets": 9 }, // Ações
                  { 'orderable': false, 'targets': [ -1 ] }
            ],
            "select": {'style': 'multi'},
            "sDom": 'Brtipl',
            "buttons": [
                  {
                        extend: 'excelHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  },
                  {
                        extend: 'csvHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  },
                  {
                        extend: 'pdfHtml5',
                        exportOptions: {
                          columns: [':visible:not(:eq(0), :eq(-1))']
                        }
                  }
            ],
            "lengthMenu": [ [10, 25, 50, -1], [10, 25, 50, "Todos"] ],
            "aaSorting": [ [1,'desc'] ],
            "ajax": async (data, callback) => {
                  var column_to_order = "";
                  if(data.order[0].column == 0)
                        column_to_order = "codigo";
                    if(data.order[0].column == 1)
                        column_to_order = "codigo";
                  if(data.order[0].column == 2)
                        column_to_order = "data_hora_cadastro";
                  if(data.order[0].column == 3)
                        column_to_order = "responsavel";
                  if(data.order[0].column == 4)
                        column_to_order = "transportadora";
                  if(data.order[0].column == 5)
                        column_to_order = "veiculo";    
                  if(data.order[0].column == 6)
                        column_to_order = "total";
                  if(data.order[0].column == 7)
                        column_to_order = "progresso_fotos"; // Nova coluna
                  if(data.order[0].column == 8)
                        column_to_order = "situacao";
                  
                  // Obter valor do filtro de situação
                  var situacaoFiltro = $("select[name=situacao]").val();
                  
                  // Determinar situação para filtro
                  let situacaoApi = 'A'; // Padrão: Aguardando
                  if (situacaoFiltro === 'A') {
                        situacaoApi = 'A';
                  } else if (situacaoFiltro === 'E') {
                        situacaoApi = 'E';
                  } else {
                        situacaoApi = ''; // Vazio busca todas
                  }

                  var params_get = { 
                        offset: data.start, 
                        limit: data.length, 
                        ordem: JSON.stringify([{campo : column_to_order, ordem : data.order[0].dir}]),
                        texto : $("input[name=qtxt]").val(),
                        situacao: situacaoApi,
                        data_inicial : (moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_inicial]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : "", 
                        data_final : (moment($("input[name=data_final]").val(), 'DD/MM/YYYY').isValid()) ? moment($("input[name=data_final]").val(), 'DD/MM/YYYY').format('YYYY-MM-DD') : ""
                  };

                  // Verificar se é mobile e carregar cards
                  if (detectMobile()) {
                        isMobileMode = true;
                        const dados = await carregarDados(params_get, true);
                        criarCardsExpedicao(dados);
                        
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
                  
                  // Adicionar evento ao botão Filtro
                  $('button[data-target="#modalFiltroList"]').on('click', function() {
                        // Quando abrir o modal de filtro, o filtro já estará configurado
                  });
                  
                  // Adicionar evento ao botão Aplicar Filtro (dentro do modal)
                  $('#btnAplicarFiltro').on('click', function() {
                        if (detectMobile()) {
                              // Recarregar cards para mobile
                              recarregarCards();
                        } else {
                              // Recarregar tabela para desktop
                              currentDataTable.ajax.reload();
                        }
                        $('#modalFiltroList').modal('hide');
                  });
                  
                  // Adicionar evento ao botão Limpar Filtro (dentro do modal)
                  $('#btnLimparFiltro').on('click', function() {
                        $("input[name=qtxt]").val('');
                        $("select[name=situacao]").val('A');
                        $("input[name=data_inicial]").val('');
                        $("input[name=data_final]").val('');
                        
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
                        $('#expedition-cards').show();
                  } else {
                        $('#datatable').show();
                        $('#expedition-cards').hide();
                  }
            }
      };
      return params;
}

function get_html_list() {
      return '<div class="expedition-cards-container" id="expedition-cards">' +
            '    <!-- Cards serão carregados aqui para dispositivos móveis -->' +
            '</div>' +
            '<table id="datatable" class="table table-striped">'+
            '<thead>'+
                  '<tr>'+
                        '<th></th>'+
                        '<th>Cód.</th>'+
                        '<th>Cadastro</th>'+
                        '<th>Responsavel</th>'+
                        '<th>Transportadora</th>'+
                        '<th>Veículo</th>'+
                        '<th>Total</th>'+
                        '<th>Progresso Fotos</th>'+
                        '<th>Situação</th>'+
                        '<th>Ações</th>'+
                  '</tr>'+
            '</thead>'+
            '<tbody></tbody>'+
      '</table>';
}

function get_html_modal() {
      return '<div class="modal fade" id="modal-dt-groups" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">'+
        '<div class="modal-dialog modal-xl" role="document">'+
          '<div class="modal-content">'+
            '<div class="modal-header">'+
              '<h5 class="modal-title">Grupos de Usuário</h5>'+
              '<button type="button" class="close" data-dismiss="modal" aria-label="Close">'+
                '<span aria-hidden="true">&times;</span>'+
              '</button>'+
            '</div>'+
            '<div class="modal-body">'+
              '<table id="datatable" class="table table-striped" style="cursor:pointer">'+
                '<thead>'+
                  '<tr>'+
                        '<th>Cód.</th>'+
                        '<th>Cadastro</th>'+
                        '<th>Responsavel</th>'+
                        '<th>Transportadora</th>'+
                        '<th>Veículo</th>'+
                        '<th>Total</th>'+
                        '<th>Situação</th>'+
                  '</tr>'+
                '</thead>'+
                '<tbody></tbody>'+
              '</table>'+
            '</div>'+
            '<div class="modal-footer">'+
              '<button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';
}

function datatable_html(is_modal = false) {
      /* gerando html para listagem em tela */
      if(is_modal == false) {
            var html = get_html_list();
      } 
      /* gerando html para listagem em modal */
      else {
            var html = get_html_modal();
      }
      return html;
}

function datatable(is_modal = false) {
      /* gerando parâmetros para listagem em tela */
      if(is_modal == false) {
            var params = get_params_list();
      } 
      /* gerando parâmetros para listagem em modal */
      else {
            var params = get_params_modal();
      }

      return $("#datatable").DataTable(params);
}

export { datatable_html, datatable, recarregarCards };