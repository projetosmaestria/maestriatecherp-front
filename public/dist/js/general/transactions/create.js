import { api_post } from "../../helpers/api/post.js";

$(function () {
  
  // Inicializar bootstrap switch
  $("input[data-bootstrap-switch]").each(function(){
    $(this).bootstrapSwitch('state', $(this).prop('checked'));
  });

  const tipoConfig = {
    // Complemento (L)
    'L': {
      fixos: {
        'venda_rapida': 'N',
        'servicos': 'N',
        'considerar_origem': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Compra/Aquisição (C)
    'C': {
      fixos: {
        'entrada_saida': 'E',
        'cliente_fornecedor': 'F',
        'venda_rapida': 'N',
        'referenciar_fatura': 'N',
        'considerar_origem': 'N',
        'transferir_impostos': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: ['gerar_cte']
    },
    
    // Conhec. de Transp. (H)
    'H': {
      fixos: {
        'entrada_saida': 'E',
        'cliente_fornecedor': 'F',
        'venda_rapida': 'N',
        'produtos': 'N',
        'servicos': 'N',
        'referenciar_fatura': 'N',
        'considerar_origem': 'N',
        'transferir_impostos': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'inserir_produtos': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Devolução (D)
    'D': {
      fixos: {
        'cliente_fornecedor': 'C',
        'venda_rapida': 'N',
        'produtos': 'S',
        'servicos': 'N',
        'referenciar_fatura': 'N',
        'faturar_automatico': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Outra (O)
    'O': {
      fixos: {
        'venda_rapida': 'N',
        'considerar_origem': 'N',
        'transferir_impostos': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Transferência (T)
    'T': {
      fixos: {
        'cliente_fornecedor': 'F',
        'venda_rapida': 'N',
        'referenciar_fatura': 'N',
        'considerar_origem': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Venda/Prestação (V)
    'V': {
      fixos: {
        'entrada_saida': 'S',
        'cliente_fornecedor': 'C',
        'referenciar_fatura': 'N',
        'considerar_origem': 'N',
        'transferir_impostos': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    },
    
    // Permuta (P)
    'P': {
      fixos: {
        'entrada_saida': 'E',
        'cliente_fornecedor': 'C',
        'venda_rapida': 'N',
        'servicos': 'N',
        'considerar_origem': 'N',
        'transferir_impostos': 'N',
        'referenciar_devolucao': 'N',
        'faturar_automatico': 'N',
        'referenciar_nfce': 'N',
        'alterar_valor_devolucao': 'N'
      },
      checkboxesDesmarcados: [
        'importar_xml_nfe',
        'exigir_nota_produtor',
        'gerar_cte'
      ]
    }
  };
  
  const camposOriginais = {};
  const camposSelecionaveis = [
    'venda_rapida', 'produtos', 'servicos', 'referenciar_fatura',
    'considerar_origem', 'transferir_impostos', 'referenciar_devolucao',
    'faturar_automatico', 'referenciar_nfce', 'inserir_produtos',
    'alterar_valor_devolucao', 'entrada_saida', 'cliente_fornecedor'
  ];

  // Salvar estados originais apenas uma vez
  function salvarEstadosOriginais() {
    camposSelecionaveis.forEach(campo => {
      const element = $(`#${campo}`);
      if (element.length) {
        camposOriginais[campo] = {
          value: element.val(),
          disabled: element.prop('disabled')
        };
      }
    });
  }
  
  // Função para controlar visibilidade do campo "Características do Crédito"
  function controlarCaracteristicaCredito() {
    const creditoDebito = $('#credito_debito').val();
    const caracteristicaCredito = $('#caracteristica_credito');
    
    if (creditoDebito === 'CREDITO') {
      caracteristicaCredito.prop('disabled', false);
    } else {
      caracteristicaCredito.prop('disabled', true);
      caracteristicaCredito.val('normal');
    }
  }

  // Função para controlar visibilidade do campo "No valor das Parcelas, considerar:"
  function controlarValorParcelas() {
    const movimentar = $('#movimentar').val();
    const valorParcelas = $('#valor_parcelas');
    
    if (movimentar === 'N') {
      valorParcelas.prop('disabled', true);
      valorParcelas.val('A');
    } else {
      valorParcelas.prop('disabled', false);
    }
  }
  
  function habilitarAbaCustos() {
    const tipo = $('#tipo').val();
    const isCompra = tipo === 'C';
    
    $('#atualizar_ultimo_custo').prop('disabled', !isCompra);
    $('#recalculo_custo_medio').prop('disabled', !isCompra);
    
    if (isCompra) {
      aplicarConfiguracaoRecalculoCusto('N');
    } else {
      desabilitarTodosCamposCusto();
    }
  }

  function desabilitarTodosCamposCusto() {
    const camposCusto = [
      'considerar_cofins', 'considerar_pis', 'considerar_icms',
      'considerar_icms_recolhido', 'considerar_icms_st', 'considerar_ipi',
      'considerar_outras_despesas', 'considerar_frete', 'considerar_seguro',
      'atualizar_custo_medio_com', 'bloquear_produto_recaclculo'
    ];
    
    camposCusto.forEach(campo => {
      $(`#${campo}`).prop('disabled', true);
    });
    
    $('input[name^="considerar_"]').prop('checked', false);
    $('#atualizar_custo_medio_com').val('');
    $('#bloquear_produto_recaclculo').val('');
  }

  function aplicarConfiguracaoRecalculoCusto(valor) {
    $('input[name^="considerar_"]').prop('checked', false);
    
    switch(valor) {
      case 'E': // AUTOMATICO_COM_ENCARGOS
        $('#considerar_cofins, #considerar_pis, #considerar_icms, #considerar_icms_recolhido, #considerar_icms_st, #considerar_ipi, #considerar_outras_despesas, #considerar_frete, #considerar_seguro').prop({
          'checked': true,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', false).val('M');
        $('#bloquear_produto_recaclculo').prop('disabled', true).val('');
        break;
        
      case 'A': // AUTOMATICO_SEM_ENCARGOS
        $('#considerar_outras_despesas, #considerar_frete, #considerar_seguro').prop({
          'checked': true,
          'disabled': true
        });
        $('#considerar_cofins, #considerar_pis, #considerar_icms, #considerar_icms_recolhido, #considerar_icms_st, #considerar_ipi').prop({
          'checked': false,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', false).val('M');
        $('#bloquear_produto_recaclculo').prop('disabled', true).val('');
        break;
        
      case 'I': // AUTOMATICO_APENAS_ADICOES
        $('#considerar_icms, #considerar_icms_recolhido, #considerar_icms_st, #considerar_ipi, #considerar_outras_despesas, #considerar_frete, #considerar_seguro').prop({
          'checked': true,
          'disabled': true
        });
        $('#considerar_cofins, #considerar_pis').prop({
          'checked': false,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', false).val('M');
        $('#bloquear_produto_recaclculo').prop('disabled', true).val('');
        break;
        
      case 'M': // MANUAL_COM_BLOQUEIO
        $('input[name^="considerar_"]').prop({
          'checked': false,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', true).val('');
        $('#bloquear_produto_recaclculo').prop('disabled', false).val('S');
        break;
        
      case 'L': // MANUAL_SEM_BLOQUEIO
        $('input[name^="considerar_"]').prop({
          'checked': false,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', true).val('');
        $('#bloquear_produto_recaclculo').prop('disabled', true).val('');
        break;
        
      case 'P': // PERSONALIZADO
        $('input[name^="considerar_"]').prop({
          'checked': false,
          'disabled': false
        });
        $('#atualizar_custo_medio_com').prop('disabled', false).val('');
        $('#bloquear_produto_recaclculo').prop('disabled', false).val('');
        break;
        
      default: // N - NAO_INFLUENCIAR
        $('input[name^="considerar_"]').prop({
          'checked': false,
          'disabled': true
        });
        $('#atualizar_custo_medio_com').prop('disabled', true).val('');
        $('#bloquear_produto_recaclculo').prop('disabled', true).val('');
        break;
    }
  }
  
  function aplicarConfiguracaoTipo(tipo) {
    const config = tipoConfig[tipo];
    if (!config) return;

    // Aplicar valores fixos e desabilitar campos
    Object.keys(config.fixos).forEach(campo => {
      const element = $(`#${campo}`);
      if (element.length) {
        element.val(config.fixos[campo]).prop('disabled', true);
        
        if (element.data('bootstrap-switch')) {
          element.bootstrapSwitch('state', config.fixos[campo] === 'S');
          element.bootstrapSwitch('disabled', true);
        }
      }
    });

    // Desmarcar checkboxes especificados
    config.checkboxesDesmarcados.forEach(checkbox => {
      const element = $(`#${checkbox}`);
      if (element.length) {
        element.prop('checked', false).prop('disabled', true);
        
        const parentSwitch = element.closest('[data-bootstrap-switch]');
        if (parentSwitch.length) {
          parentSwitch.bootstrapSwitch('state', false);
          parentSwitch.bootstrapSwitch('disabled', true);
        }
      }
    });

    // Habilitar campos que não estão na lista de fixos
    camposSelecionaveis.forEach(campo => {
      if (!config.fixos[campo]) {
        const element = $(`#${campo}`);
        if (element.length && camposOriginais[campo]) {
          element.prop('disabled', camposOriginais[campo].disabled);
        }
      }
    });

    habilitarAbaCustos();
  }

  function restaurarCampos() {
    camposSelecionaveis.forEach(campo => {
      const element = $(`#${campo}`);
      if (element.length && camposOriginais[campo]) {
        element.val(camposOriginais[campo].value)
              .prop('disabled', camposOriginais[campo].disabled);
        
        if (element.data('bootstrap-switch')) {
          element.bootstrapSwitch('disabled', camposOriginais[campo].disabled);
        }
      }
    });

    const checkboxes = [
      'importar_xml_nfe', 'exigir_nota_produtor', 'gerar_cte',
      'nota_ajuste', 'zerar', 'transmitir_sefaz', 'imprimir_automatico',
      'referenciar_faturas_ref', 'gerar_bi', 'faturar_engenharia',
      'somar_fretes_devolucao', 'gerar_autorizacao_postagem',
      'recalcular_tributos', 'faturar_servicos_recebimento',
      'faturar_produtos_recebimento'
    ];

    checkboxes.forEach(checkbox => {
      const element = $(`#${checkbox}`);
      if (element.length) {
        element.prop('disabled', false);
        
        const parentSwitch = element.closest('[data-bootstrap-switch]');
        if (parentSwitch.length) {
          parentSwitch.bootstrapSwitch('disabled', false);
        }
      }
    });

    habilitarAbaCustos();
  }
  
  /**
   * Cria uma string concatenada baseada em checkboxes
   * @param {Array} campos - Array com os nomes dos campos
   * @returns {String} - String concatenada com 'S' ou 'N'
   */
  function concatenarCheckboxes(campos) {
    return campos.map(campo => $(`[name="${campo}"]`).is(":checked") ? 'S' : 'N').join('');
  }
  
  let grupoServicoIdCounter = 1;

  function adicionarLinhaGrupoServico(grupoId = '', grupoNome = '') {
    const id = grupoServicoIdCounter++;
    const html = `
      <tr data-grupo-id="${id}">
        <td>
          <input type="hidden" name="grupo_servico_id[]" value="${grupoId}">
          <input type="text" class="form-control" name="grupo_servico_nome[]" value="${grupoNome}" placeholder="Digite o nome do grupo">
        </td>
        <td class="text-center">
          <button type="button" class="btn btn-sm btn-danger remover-grupo">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
    $('#tabela-grupo-servicos tbody').append(html);
  }

  // Adicionar grupo
  $('#adicionar-grupo').on('click', function() {
    adicionarLinhaGrupoServico();
  });

  // Remover grupo (delegated event)
  $(document).on('click', '.remover-grupo', function() {
    $(this).closest('tr').remove();
  });

  /**
   * Captura os grupos de serviços da tabela
   * @returns {Array} - Array com objetos {id, nome}
   */
  function capturarGruposServicos() {
    const grupos = [];
    $('#tabela-grupo-servicos tbody tr').each(function() {
      const id = $(this).find('input[name="grupo_servico_id[]"]').val();
      const nome = $(this).find('input[name="grupo_servico_nome[]"]').val();
      if (nome.trim() !== '') {
        grupos.push({ id: id || null, nome: nome });
      }
    });
    return grupos;
  }
  
  $('#tipo').on('change', function() {
    const tipoSelecionado = $(this).val();
    
    if (tipoSelecionado === '') {
      restaurarCampos();
    } else {
      aplicarConfiguracaoTipo(tipoSelecionado);
    }
  });

  $('#credito_debito').on('change', controlarCaracteristicaCredito);
  $('#movimentar').on('change', controlarValorParcelas);
  $('#recalculo_custo_medio').on('change', function() {
    aplicarConfiguracaoRecalculoCusto($(this).val());
  });
  
  $(document).ready(function() {
    salvarEstadosOriginais();
    
    $('#caracteristica_credito').prop('disabled', true);
    
    controlarCaracteristicaCredito();
    controlarValorParcelas();
    habilitarAbaCustos();
  });
  
  $('form').on('submit', function(e){
    e.preventDefault();

    // CONCATENAR TIPOS DE PRODUTOS (12 caracteres)
    const tiposProdCampos = [
      'tipo_consumivel', 'tipo_materia_prima', 'tipo_material_consumo',
      'tipo_material_montagem', 'tipo_material_construcao', 'tipo_material_escritorio',
      'tipo_patrimonio', 'tipo_produto_acabado', 'tipo_produto_revenda',
      'tipo_produto_locacao', 'tipo_mao_obra', 'tipo_maquina_ferramenta'
    ];
    const tipos_prod_string = concatenarCheckboxes(tiposProdCampos);

    // CONCATENAR MOVIMENTA ESTOQUE (12 caracteres)
    const movEstoqueCampos = [
      'mov_consumivel', 'mov_materia_prima', 'mov_material_consumo',
      'mov_material_montagem', 'mov_material_construcao', 'mov_material_escritorio',
      'mov_patrimonio', 'mov_produto_acabado', 'mov_produto_revenda',
      'mov_produto_locacao', 'mov_mao_obra', 'mov_maquina_ferramenta'
    ];
    const mov_estoque_string = concatenarCheckboxes(movEstoqueCampos);

    // CONCATENAR ORIGEM PRODUTOS - Influencia no custo (3 caracteres)
    const infCustoProdCampos = [
      'inf_custo_cortesia_prod', 'inf_custo_garantia_prod', 'inf_custo_repasse_prod'
    ];
    const inf_custo_prod_string = concatenarCheckboxes(infCustoProdCampos);

    // CONCATENAR ORIGEM PRODUTOS - Movimenta Estoque (3 caracteres)
    const movCustoProdCampos = [
      'mov_cortesia_prod', 'mov_garantia_prod', 'mov_repasse_prod'
    ];
    const mov_custo_prod_string = concatenarCheckboxes(movCustoProdCampos);

    // CONCATENAR ORIGEM SERVIÇOS - Influencia no custo (3 caracteres)
    const infCustoServCampos = [
      'inf_custo_cortesia_serv', 'inf_custo_garantia_serv', 'inf_custo_repasse_serv'
    ];
    const inf_custo_serv_string = concatenarCheckboxes(infCustoServCampos);

    // CONCATENAR ORIGEM SERVIÇOS - Movimenta Estoque (3 caracteres)
    const movCustoServCampos = [
      'mov_cortesia_serv', 'mov_garantia_serv', 'mov_repasse_serv'
    ];
    const mov_custo_serv_string = concatenarCheckboxes(movCustoServCampos);

    // CAPTURAR GRUPOS DE SERVIÇOS
    const gruposServicos = capturarGruposServicos();

    // Criar objeto com todos os dados do formulário
    const body = JSON.stringify({
      // Configuração
      ativa: $('[name="ativo"]').is(":checked") ? 'True' : 'False',
      filial: $('input[name="filial_empresa"]').val(),
      nome: $('input[name="nome"]').val(),
      natureza: $('input[name="natureza_operacao"]').val(),
      tipo: $('select[name="tipo"]').val(),
      ent_sai: $('select[name="entrada_saida"]').val(),
      cli_for: $('select[name="cliente_fornecedor"]').val(),
      utiliza_venda_ambulante: $('select[name="venda_rapida"]').val(),
      produtos: $('select[name="produtos"]').val(),
      servicos: $('select[name="servicos"]').val(),
      referenciar: $('select[name="referenciar_fatura"]').val(),
      considerar_origem: $('select[name="considerar_origem"]').val(),
      transf_impostos: $('select[name="transferir_impostos"]').val(),
      referenciar_devolucao: $('select[name="referenciar_devolucao"]').val(),
      faturar_automatico: $('select[name="faturar_automatico"]').val(),
      referenciar_nfce: $('select[name="referenciar_nfce"]').val(),
      controla_locacao_serie: $('select[name="controlar_locacao"]').val(),
      inserir_produtos_inativos: $('select[name="inserir_produtos"]').val(),
      alterar_valor_produto_devolucao: $('select[name="alterar_valor_devolucao"]').val(),
      fatprodutos: $('select[name="faturamento_produtos"]').val(),
      reenvio_produto_edicoes: $('select[name="reenvio_produtos"]').val(),
      digitar_chave_nf: $('select[name="permitir_chave_acesso"]').val(),
      permiti_troca_cpf: $('select[name="permitir_trocar_cpf"]').val(),
      unidade_medida_importacao: $('select[name="unidade_medida"]').val(),
      levar_obs_xml: $('select[name="imprimir_obs_xml"]').val(),
      nota_de_ajuste: $('[name="nota_ajuste"]').is(":checked") ? 'S' : 'N',
      nota_de_ajuste_zerada: $('[name="zerar"]').is(":checked") ? 'S' : 'N',
      transmite_sefaz_automaticamente: $('[name="transmitir_sefaz"]').is(":checked") ? 'S' : 'N',
      imprimir_nf_automaticamente: $('[name="imprimir_automatico"]').is(":checked") ? 'S' : 'N',
      referenciar_fatura_referenciado: $('[name="referenciar_faturas_ref"]').is(":checked") ? 'S' : 'N',
      gerar_bi: $('[name="gerar_bi"]').is(":checked") ? 'S' : 'N',
      faturar_engenharia_produto: $('[name="faturar_engenharia"]').is(":checked") ? 'S' : 'N',
      importar_xml_nfe: $('[name="importar_xml_nfe"]').is(":checked") ? 'S' : 'N',
      somar_frete_devolucao: $('[name="somar_fretes_devolucao"]').is(":checked") ? 'S' : 'N',
      nota_produtor_rural: $('[name="exigir_nota_produtor"]').is(":checked") ? 'S' : 'N',
      gerar_cte: $('[name="gerar_cte"]').is(":checked") ? 'S' : 'N',
      autorizacao_postagem_ao_faturar: $('[name="gerar_autorizacao_postagem"]').is(":checked") ? 'S' : 'N',
      recalcula_tributos_referenciado: $('[name="recalcular_tributos"]').is(":checked") ? 'S' : 'N',
      faturar_servico_valor_recebimento: $('[name="faturar_servicos_recebimento"]').is(":checked") ? 'S' : 'N',
      faturar_produto_valor_recebimento: $('[name="faturar_produtos_recebimento"]').is(":checked") ? 'S' : 'N',
      
      // Financeiro
      gera_financeiro: $('select[name="movimentar"]').val(),
      gera_credito: $('select[name="credito_debito"]').val(),
      carac_credito: $('select[name="caracteristica_credito"]').val(),
      total_nf: $('select[name="valor_parcelas"]').val(),
      enviar_cobranca_email_faturar: $('select[name="enviar_email"]').val(),
      enviar_cobranca_whatsapp_fatura: $('select[name="enviar_whatsapp"]').val(),
      perguntar_baixa_receber_faturar: $('select[name="perguntar_baixa"]').val(),
      brinde_conta_corrente_vendedor: $('[name="brinde_conta_corrente"]').is(":checked") ? 'S' : 'N',
      imprimir_servico_boleto: $('[name="imprimir_servico_boleto"]').is(":checked") ? 'S' : 'N',
      atualizar_vencimento_parcelas: $('[name="atualizar_vencimento"]').is(":checked") ? 'S' : 'N',
      relatorio_id_pendencias_cliente: $('input[name="relatorio_pendencia"]').val(),
      id_relatorio_comprovante: $('input[name="relatorio_comprovante"]').val(),
      centro_custo: $('input[name="centro_custo"]').val(),
      plano_contas: $('input[name="plano_contas"]').val(),
      projeto_id: $('input[name="projeto"]').val(),
      atividade_id: $('input[name="atividade"]').val(),
      
      // Comissão
      comissao: $('select[name="gerar_comissao"]').val(),
      exirgir_indic: $('select[name="exigir_indicacao"]').val(),
      comis_cortesia_prod: $('[name="cortesia_prod"]').is(":checked") ? 'S' : 'N',
      comis_garantia_prod: $('[name="garantia_prod"]').is(":checked") ? 'S' : 'N',
      comis_repasse_prod: $('[name="repasse_direto_prod"]').is(":checked") ? 'S' : 'N',
      comis_cortesia_serv: $('[name="cortesia_serv"]').is(":checked") ? 'S' : 'N',
      comis_garantia_serv: $('[name="garantia_serv"]').is(":checked") ? 'S' : 'N',
      comis_repasse_serv: $('[name="repasse_direto_serv"]').is(":checked") ? 'S' : 'N',
      
      // Formato Decimal
      decimal_prod_unit: $('select[name="valor_unitario"]').val(),
      decimal_prod_qtde: $('select[name="quantidade"]').val(),
      
      // Integração
      integracao: $('select[name="integracao_contrato_pedido"]').val(),
      exclui_pedido: $('select[name="excluir_pedido_apos_integracao"]').val(),
      situacao_pedido: $('select[name="acao_ao_integrar"]').val(),
      distribuicao: $('select[name="distribuicao_quantidade_valor"]').val(),
      trat_desconto_produtos: $('select[name="tratamento_desconto_produtos"]').val(),
      integra_faturamento_mercos: $('[name="integra_faturamento_mercos"]').is(":checked") ? 'S' : 'N',
      integra_faturamento_bonifiq: $('[name="integra_faturamento_bonifiq"]').is(":checked") ? 'S' : 'N',
      
      // Custos
      at_ult_custo: $('select[name="atualizar_ultimo_custo"]').val(),
      custo: $('select[name="recalculo_custo_medio"]').val(),
      perguntar_atualizar_custo_medio: $('[name="perguntar_atualizar_custo"]').is(":checked") ? 'S' : 'N',
      custo_subtrair_cofins: $('[name="considerar_cofins"]').is(":checked") ? 'S' : 'N',
      custo_subtrair_pis: $('[name="considerar_pis"]').is(":checked") ? 'S' : 'N',
      custo_subtrair_ICMS: $('[name="considerar_icms"]').is(":checked") ? 'S' : 'N',
      custo_somar_icms_recolhido: $('[name="considerar_icms_recolhido"]').is(":checked") ? 'S' : 'N',
      custo_somar_icms_st: $('[name="considerar_icms_st"]').is(":checked") ? 'S' : 'N',
      custo_somar_ipi: $('[name="considerar_ipi"]').is(":checked") ? 'S' : 'N',
      custo_somar_outras_despesas: $('[name="considerar_outras_despesas"]').is(":checked") ? 'S' : 'N',
      custo_somar_frete: $('[name="considerar_frete"]').is(":checked") ? 'S' : 'N',
      custo_somar__seguro: $('[name="considerar_seguro"]').is(":checked") ? 'S' : 'N',
      atual_custo: $('select[name="atualizar_custo_medio_com"]').val(),
      bloquear_produto_recalculo: $('select[name="bloquear_produto_recaclculo"]').val(),
      
      // Estoque
      setor: $('input[name="setor"]').val(),
      expedicao: $('select[name="aceita_expedicoes"]').val(),
      verif_separ_prod: $('select[name="verificar_separacao_produto"]').val(),
      saldo_rma_cli_for_prod: $('select[name="saldo_rma_cliente_fornecedor"]').val(),
      estoque: $('select[name="verificacao_estoque"]').val(),
      tipos_prod: tipos_prod_string,
      mov_estoque: mov_estoque_string,
      inf_custo_prod: inf_custo_prod_string,
      mov_custo_prod: mov_custo_prod_string,
      inf_custo_serv: inf_custo_serv_string,
      mov_custo_serv: mov_custo_serv_string,
      movimentar_produto_origem: $('[name="movimentar_produto_origem_derivado"]').is(":checked") ? 'S' : 'N',
      movimentar_estoque_produto_origem: $('[name="movimentar_estoque_origem_derivado"]').is(":checked") ? 'S' : 'N',
      gerar_lote_montagem: $('[name="gerar_lote_montagem"]').is(":checked") ? 'S' : 'N',
      grupos_servicos: gruposServicos
    });

    api_post('/transacoes/', body).then(response => {
      toastr["success"]("Transação #" + response.codigo + " criada.", "Sucesso");
      window.history.back();
    }).catch(error => {
      toastr["error"]("Erro ao criar transação: " + error.message, "Erro");
    });
  });
});