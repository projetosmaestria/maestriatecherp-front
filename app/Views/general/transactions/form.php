<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Transações</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Transações</li>
          <li class="breadcrumb-item active">Criar Transação</li>
        </ol>
      </div><!-- /.col -->
    </div><!-- /.row -->
  </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
  <div class="container-fluid">
    <div class="row">
      <div class="col-12">
        <div class="card">
          <?php if ($method == "create" || $method == "edit"): ?>
            <form method="post">
            <?php endif ?>
            <?php if ($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>

            <div class="card-header p-0 pt-1">
              <ul class="nav nav-tabs" id="custom-tabs-one-tab" role="tablist">
                <li class="nav-item">
                  <a class="nav-link active" id="config-tab" data-toggle="pill" href="#config" role="tab" aria-controls="config" aria-selected="true">Configuração</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="financeiro-tab" data-toggle="pill" href="#financeiro" role="tab" aria-controls="financeiro" aria-selected="false">Financeiro</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="comissao-tab" data-toggle="pill" href="#comissao" role="tab" aria-controls="comissao" aria-selected="false">Comissão</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="decimal-tab" data-toggle="pill" href="#decimal" role="tab" aria-controls="decimal" aria-selected="false">Formato Decimal (produtos)</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="integracao-tab" data-toggle="pill" href="#integracao" role="tab" aria-controls="integracao" aria-selected="false">Integração</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="custos-tab" data-toggle="pill" href="#custos" role="tab" aria-controls="custos" aria-selected="false">Custos</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="estoque-tab" data-toggle="pill" href="#estoque" role="tab" aria-controls="estoque" aria-selected="false">Estoque</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="tributos-tab" data-toggle="pill" href="#tributos" role="tab" aria-controls="tributos" aria-selected="false">Tributos</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="cfops-tab" data-toggle="pill" href="#cfops" role="tab" aria-controls="cfops" aria-selected="false">CFOPs e Séries</a>
                </li>
                <li class="nav-item">
                  <a class="nav-link" id="adicionais-tab" data-toggle="pill" href="#adicionais" role="tab" aria-controls="adicionais" aria-selected="false">Adicionais</a>
                </li>
              </ul>
            </div>

            <div class="card-body">
              <div class="tab-content" id="custom-tabs-one-tabContent">

                <!-- CONFIGURAÇÃO -->
                <div class="tab-pane fade show active" id="config" role="tabpanel" aria-labelledby="config-tab">
                  <div class="row">
                    <div class="col-sm-6">
                      <div class="form-group">
                        <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="filial_empresa">Filial/Empresa <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="filial_empresa" name="filial_empresa" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="natureza_operacao">Natureza da Operação <span class="text-danger font-weight-bold">*</span></label>
                        <input type="text" class="form-control" id="natureza_operacao" name="natureza_operacao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-4">
                      <div class="form-group">
                        <label for="tipo">Tipo <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="tipo" name="tipo" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="">Selecione...</option>
                          <option value="L">Complemento</option>
                          <option value="C">Compra/Aquisição</option>
                          <option value="H">Conhec. de Transp.</option>
                          <option value="D">Devolução</option>
                          <option value="O">Outra</option>
                          <option value="T">Transferência</option>
                          <option value="V">Venda/Prestação</option>
                          <option value="P">Permuta</option>
                        </select>
                      </div>
                    </div>
                    <div class="col-md-4">
                      <div class="form-group">
                        <label for="entrada_saida">Entrada/Saída <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="entrada_saida" name="entrada_saida" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="">Selecione...</option>
                          <option value="E">Entrada</option>
                          <option value="S">Saída</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-4">
                      <div class="form-group">
                        <label for="cliente_fornecedor">Cliente/Fornecedor</label>
                        <select class="form-control" id="cliente_fornecedor" name="cliente_fornecedor" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="">Selecione...</option>
                          <option value="C">Cliente</option>
                          <option value="F">Fornecedor</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="venda_rapida">Venda rápida?</label>
                        <select class="form-control" id="venda_rapida" name="venda_rapida" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="produtos">Produtos?</label>
                        <select class="form-control" id="produtos" name="produtos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="servicos">Serviços?</label>
                        <select class="form-control" id="servicos" name="servicos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="referenciar_fatura">Referenciar fatura?</label>
                        <select class="form-control" id="referenciar_fatura" name="referenciar_fatura" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="considerar_origem">Considerar Origem?</label>
                        <select class="form-control" id="considerar_origem" name="considerar_origem" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="transferir_impostos">Transf. de Impostos</label>
                        <select class="form-control" id="transferir_impostos" name="transferir_impostos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="referenciar_devolucao">Referenciar devolução</label>
                        <select class="form-control" id="referenciar_devolucao" name="referenciar_devolucao" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="faturar_automatico">Faturar automático</label>
                        <select class="form-control" id="faturar_automatico" name="faturar_automatico" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="referenciar_nfce">Referenciar NFCe?</label>
                        <select class="form-control" id="referenciar_nfce" name="referenciar_nfce" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="controlar_locacao">Controla locação</label>
                        <select class="form-control" id="controlar_locacao" name="controlar_locacao" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="inserir_produtos">Inserir Produtos</label>
                        <select class="form-control" id="inserir_produtos" name="inserir_produtos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="alterar_valor_devolucao">Alterar valor prod na devolução</label>
                        <select class="form-control" id="alterar_valor_devolucao" name="alterar_valor_devolucao" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="faturamento_produtos">Faturamento de Produtos</label>
                        <select class="form-control" id="faturamento_produtos" name="faturamento_produtos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="TODOS">Todos</option>
                          <option value="CORTESIA">Cortesia</option>
                          <option value="GARANTIA">Garantia</option>
                          <option value="CONVENCIONAL">Convencional</option>
                          <option value="ASSINATURA">Assinatura</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="reenvio_produtos">Reenvio de Produtos/Edições</label>
                        <select class="form-control" id="reenvio_produtos" name="reenvio_produtos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="permitir_chave_acesso">Permitir Digitação da Chave de Acesso</label>
                        <select class="form-control" id="permitir_chave_acesso" name="permitir_chave_acesso" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="permitir_trocar_cpf">Permitir Trocar o CPF?</label>
                        <select class="form-control" id="permitir_trocar_cpf" name="permitir_trocar_cpf" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="unidade_medida">Unidade de Medida</label>
                        <select class="form-control" id="unidade_medida" name="unidade_medida" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="">Selecione...</option>
                          <option value="0">Unidade Comercial</option>
                          <option value="1">Quilograma Tributária</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="imprimir_obs_xml">Imprimir OBS do Faturamento no XML</label>
                        <select class="form-control" id="imprimir_obs_xml" name="imprimir_obs_xml" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="0">Não</option>
                          <option value="1">S</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <!-- CHECKBOXES -->
                  <div class="row mt-4">
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="nota_ajuste" name="nota_ajuste" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="nota_ajuste" class="custom-control-label">Nota de Ajuste</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="zerar" name="zerar" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="zerar" class="custom-control-label">Zerar</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="transmitir_sefaz" name="transmitir_sefaz" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="transmitir_sefaz" class="custom-control-label">Transmitir ao SEFAZ Automaticamente</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="imprimir_automatico" name="imprimir_automatico" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="imprimir_automatico" class="custom-control-label">Imprimir Faturamento Automaticamente</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="referenciar_faturas_ref" name="referenciar_faturas_ref" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="referenciar_faturas_ref" class="custom-control-label">Referenciar Faturamentos Referenciados</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="gerar_bi" name="gerar_bi" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="gerar_bi" class="custom-control-label">Gerar dados para o B.I.</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="faturar_engenharia" name="faturar_engenharia" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="faturar_engenharia" class="custom-control-label">Faturar Engenharia dos Produtos</label>
                        </div>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="importar_xml_nfe" name="importar_xml_nfe" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="importar_xml_nfe" class="custom-control-label">Importar XML da NFe</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="somar_fretes_devolucao" name="somar_fretes_devolucao" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="somar_fretes_devolucao" class="custom-control-label">Somar Fretes na Devolução</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="exigir_nota_produtor" name="exigir_nota_produtor" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="exigir_nota_produtor" class="custom-control-label">Exigir Nota de Produtor Rural</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="gerar_cte" name="gerar_cte" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="gerar_cte" class="custom-control-label">Gerar CT-e</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="gerar_autorizacao_postagem" name="gerar_autorizacao_postagem" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="gerar_autorizacao_postagem" class="custom-control-label">Gerar Autorização de Postagem ao faturar</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="recalcular_tributos" name="recalcular_tributos" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="recalcular_tributos" class="custom-control-label">Recalcular Tributos Faturamento Referenciados</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="faturar_servicos_recebimento" name="faturar_servicos_recebimento" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                          <label for="faturar_servicos_recebimento" class="custom-control-label">Faturar Serviços pelo Valor do Recebimento</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="faturar_produtos_recebimento" name="faturar_produtos_recebimento" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                          <label for="faturar_produtos_recebimento" class="custom-control-label">Faturar Produtos pelo Valor de Recebimento</label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Financeiro -->
                <div class="tab-pane fade" id="financeiro" role="tabpanel" aria-labelledby="financeiro-tab">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="movimentar">Movimentar? <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="movimentar" name="movimentar" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S" selected>Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="credito_debito">Crédito/Débito <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="credito_debito" name="credito_debito" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="NAO_GERAR" selected>Não Gerar</option>
                          <option value="CREDITO">Crédito</option>
                          <option value="DEBITO">Débito</option>
                          <option value="CONTA_RECEBER">Conta a Receber</option>
                          <option value="CONTA_PAGAR">Conta a Pagar</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="caracteristica_credito">Características do Crédito</label>
                        <select class="form-control" id="caracteristica_credito" name="caracteristica_credito" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="normal" selected>Normal</option>
                          <option value="especial">Especial</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="valor_parcelas">No valor das Parcelas, considerar:</label>
                        <select class="form-control" id="valor_parcelas" name="valor_parcelas" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="A" selected>Produtos e Serviços</option>
                          <option value="P">Apenas Produtos</option>
                          <option value="S">Apenas Serviços</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="enviar_email">Ao faturar enviar cobranças por e-mail:</label>
                        <select class="form-control" id="enviar_email" name="enviar_email" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="NAO_ENVIAR_AUTOMATICAMENTE" selected>Não Enviar Automaticamente</option>
                          <option value="ENVIAR_AUTOMATICAMENTE">Enviar Automaticamente</option>
                          <option value="PERGUNTAR_USUARIO">Perguntar ao usuário</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="enviar_whatsapp">Ao faturar enviar cobranças por Whatsapp:</label>
                        <select class="form-control" id="enviar_whatsapp" name="enviar_whatsapp" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="NAO_ENVIAR_AUTOMATICAMENTE" selected>Não Enviar Automaticamente</option>
                          <option value="ENVIAR_AUTOMATICAMENTE">Enviar Automaticamente</option>
                          <option value="PERGUNTAR_USUARIO">Perguntar ao usuário</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="perguntar_baixa">Ao faturar, perguntar se deseja efetuar a baixa dos recebimentos:</label>
                        <select class="form-control" id="perguntar_baixa" name="perguntar_baixa" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="S" selected>Sim</option>
                          <option value="N">Não</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <!-- Espaço para alinhamento visual -->
                    </div>
                  </div>

                  <!-- CHECKBOXES -->
                  <div class="row mt-4">
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="brinde_conta_corrente" name="brinde_conta_corrente" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="brinde_conta_corrente" class="custom-control-label">Brinde para Conta Corrente do Vendedor</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="imprimir_servico_boleto" name="imprimir_servico_boleto" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="imprimir_servico_boleto" class="custom-control-label">Imprimir Serviço Mensal no Boleto</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="atualizar_vencimento" name="atualizar_vencimento" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="atualizar_vencimento" class="custom-control-label">Atualizar Vencimento das Parcelas (Faturamento Rápido)</label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- INPUTS ADICIONAIS -->
                  <div class="row mt-4">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="relatorio_pendencia">Relatório de Pendência do Cliente após o faturamento</label>
                        <input type="text" class="form-control" id="relatorio_pendencia" name="relatorio_pendencia" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="relatorio_comprovante">Relatório Comprovante após faturamento</label>
                        <input type="text" class="form-control" id="relatorio_comprovante" name="relatorio_comprovante" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="centro_custo">Centro de Custo</label>
                        <input type="text" class="form-control" id="centro_custo" name="centro_custo" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="plano_contas">Plano de Contas</label>
                        <input type="text" class="form-control" id="plano_contas" name="plano_contas" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="projeto">Projeto</label>
                        <input type="text" class="form-control" id="projeto" name="projeto" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="atividade">Atividade</label>
                        <input type="text" class="form-control" id="atividade" name="atividade" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Comissão -->
                <div class="tab-pane fade" id="comissao" role="tabpanel" aria-labelledby="comissao-tab">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="gerar_comissao">Gerar Comissão? <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="gerar_comissao" name="gerar_comissao" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N">Não</option>
                          <option value="S" selected>Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="exigir_indicacao">Exigir Indicação? <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="exigir_indicacao" name="exigir_indicacao" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N" selected>Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class="col-md-6">
                      <h6>Gerar Comissão para os Produtos das Seguintes Opções</h6>
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="cortesia_prod" name="cortesia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="cortesia_prod" class="custom-control-label">Cortesia</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="garantia_prod" name="garantia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="garantia_prod" class="custom-control-label">Garantia</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="repasse_direto_prod" name="repasse_direto_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="repasse_direto_prod" class="custom-control-label">Repasse direto</label>
                        </div>
                      </div>
                    </div>
                    <div class="col-md-6">
                      <h6>Gerar Comissão para os Serviços das Seguintes Opções</h6>
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="cortesia_serv" name="cortesia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="cortesia_serv" class="custom-control-label">Cortesia</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="garantia_serv" name="garantia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="garantia_serv" class="custom-control-label">Garantia</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="repasse_direto_serv" name="repasse_direto_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="repasse_direto_serv" class="custom-control-label">Repasse direto</label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Decimal -->
                <div class="tab-pane fade" id="decimal" role="tabpanel" aria-labelledby="decimal-tab">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="valor_unitario">Valor Unitário</label>
                        <select class="form-control" id="valor_unitario" name="valor_unitario" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="" selected>Parâm. da Empresa</option>
                          <option value="">9.999.999,00</option>
                          <option value="">9.999.999,000</option>
                          <option value="">9.999.999,0000</option>
                          <option value="">9.999.999,00000</option>
                          <option value="">9.999.999,000000</option>
                          <option value="">9.999.999,0000000</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="quantidade">Quantidade</label>
                        <select class="form-control" id="quantidade" name="quantidade" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="" selected>Parâm. da Empresa</option>
                          <option value="">9.999.999,00</option>
                          <option value="">9.999.999,000</option>
                          <option value="">9.999.999,0000</option>
                          <option value="">9.999.999,00000</option>
                          <option value="">9.999.999,000000</option>
                          <option value="">9.999.999,0000000</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Integração -->
                <div class="tab-pane fade" id="integracao" role="tabpanel" aria-labelledby="integracao-tab">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="integracao_contrato_pedido">Integração de contrato/pedido <span class="text-danger font-weight-bold">*</span></label>
                        <select class="form-control" id="integracao_contrato_pedido" name="integracao_contrato_pedido" required <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="O" selected>Obrigatória</option>
                          <option value="P">Opcional</option>
                          <option value="S">Sem Integração</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="excluir_pedido_apos_integracao">Excluir pedido após integração?</label>
                        <select class="form-control" id="excluir_pedido_apos_integracao" name="excluir_pedido_apos_integracao" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N" selected>Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="acao_ao_integrar">Ao integrar um contrato/pedido:</label>
                        <select class="form-control" id="acao_ao_integrar" name="acao_ao_integrar" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="P" selected>Perguntar o que fazer</option>
                          <option value="A">Atualizar automaticamente a situação</option>
                          <option value="N">Não atualizar a situação</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="distribuicao_quantidade_valor">Distribuição de Qtde/Valor</label>
                        <select class="form-control" id="distribuicao_quantidade_valor" name="distribuicao_quantidade_valor" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N" selected>Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="tratamento_desconto_produtos">Tratamento de desconto dos produtos</label>
                        <select class="form-control" id="tratamento_desconto_produtos" name="tratamento_desconto_produtos" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="D" selected>Destacado Separadamente</option>
                          <option value="S">Subtraído do Valor Líquido</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <!-- Espaço reservado para alinhamento visual -->
                    </div>
                  </div>

                  <!-- CHECKBOXES DE INTEGRAÇÃO -->
                  <div class="row mt-4">
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="integra_faturamento_mercos" name="integra_faturamento_mercos" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="integra_faturamento_mercos" class="custom-control-label">Integra Faturamento com Mercos</label>
                        </div>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="integra_faturamento_bonifiq" name="integra_faturamento_bonifiq" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="integra_faturamento_bonifiq" class="custom-control-label">Integra Faturamento com BonifiQ</label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Custos -->
                <div class="tab-pane fade" id="custos" role="tabpanel" aria-labelledby="custos-tab">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="atualizar_ultimo_custo">Atualizar Último Custo (produto)?</label>
                        <select class="form-control" id="atualizar_ultimo_custo" name="atualizar_ultimo_custo" disabled>
                          <option value="N" selected>Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="recalculo_custo_medio">Recálc. de custo médio (afeta preço ou lucro conform tab.)</label>
                        <select class="form-control" id="recalculo_custo_medio" name="recalculo_custo_medio" disabled>
                          <option value="N" selected>Não Influenciar Recálculos</option>
                          <option value="E">Automático (Com Encargos)</option>
                          <option value="A">Automático (Sem Encargos)</option>
                          <option value="I">Automático (Apenas com Adições)</option>
                          <option value="M">Manual (Com Bloqueio do Produto)</option>
                          <option value="L">Manual (Sem Bloqueio do Produto)</option>
                          <option value="P">Personalizado</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="perguntar_atualizar_custo" name="perguntar_atualizar_custo" value="1" checked>
                          <label for="perguntar_atualizar_custo" class="custom-control-label">Perguntar ao atualizar Custo Médio</label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="row mt-4">
                    <div class="col-md-12">
                      <h6>Consideração para Cálculo do custo médio</h6>
                    </div>
                  </div>

                  <div class="row">
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_cofins" name="considerar_cofins" value="1" disabled>
                          <label for="considerar_cofins" class="custom-control-label">(-) COFINS</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_pis" name="considerar_pis" value="1" disabled>
                          <label for="considerar_pis" class="custom-control-label">(-) PIS</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_icms" name="considerar_icms" value="1" disabled>
                          <label for="considerar_icms" class="custom-control-label">(-) ICMS</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_icms_recolhido" name="considerar_icms_recolhido" value="1" disabled>
                          <label for="considerar_icms_recolhido" class="custom-control-label">(+) ICMS RECOLHIDO</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_icms_st" name="considerar_icms_st" value="1" disabled>
                          <label for="considerar_icms_st" class="custom-control-label">(+) ICMS/ST</label>
                        </div>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_ipi" name="considerar_ipi" value="1" disabled>
                          <label for="considerar_ipi" class="custom-control-label">(+) IPI</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_outras_despesas" name="considerar_outras_despesas" value="1" disabled>
                          <label for="considerar_outras_despesas" class="custom-control-label">(+) OUTRAS DESPESAS</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_frete" name="considerar_frete" value="1" disabled>
                          <label for="considerar_frete" class="custom-control-label">(+) FRETE</label>
                        </div>

                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="considerar_seguro" name="considerar_seguro" value="1" disabled>
                          <label for="considerar_seguro" class="custom-control-label">(+) SEGURO</label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="row mt-4">
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="atualizar_custo_medio_com">Atualizar Custo Médio do Produto com:</label>
                        <select class="form-control" id="atualizar_custo_medio_com" name="atualizar_custo_medio_com" disabled>
                          <option value="" selected></option>
                          <option value="A">Custo Aquisição</option>
                          <option value="M">Média: Aquisição e Saldo Atual</option>
                        </select>
                      </div>
                    </div>

                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="bloquear_produto_recaclculo">Bloquear produto para recálculo quando:</label>
                        <select class="form-control" id="bloquear_produto_recaclculo" name="bloquear_produto_recaclculo" disabled>
                          <option value="" selected></option>
                          <option value="M">Novo Custo Maior que atual</option>
                          <option value="S">Sempre</option>
                          <option value="N">Nunca</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Estoque -->
                <div class="tab-pane fade" id="estoque" role="tabpanel" aria-labelledby="estoque-tab">
                  <div class="row">
                    <!-- COLUNA 1 -->
                    <div class="col-md-6">
                      <div class="form-group">
                        <label for="setor">Setor</label>
                        <input type="text" class="form-control" id="setor" name="setor" <?= ($method == "view") ? 'disabled' : '' ?>>
                      </div>

                      <div class="form-group">
                        <label for="aceita_expedicoes">Aceita Expedições</label>
                        <select class="form-control" id="aceita_expedicoes" name="aceita_expedicoes" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="N" selected>Não</option>
                          <option value="S">Sim</option>
                        </select>
                      </div>

                      <div class="form-group">
                        <label for="verificar_separacao_produto">Verificar Separação do Produto?</label>
                        <select class="form-control" id="verificar_separacao_produto" name="verificar_separacao_produto" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="S" selected>Sim</option>
                          <option value="N">Não</option>
                        </select>
                      </div>

                      <div class="form-group">
                        <label for="saldo_rma_cliente_fornecedor">Saldo/RMA do cli/for (prod)</label>
                        <select class="form-control" id="saldo_rma_cliente_fornecedor" name="saldo_rma_cliente_fornecedor" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="SEM_MOVIMENTACAO" selected>Sem Movimentação</option>
                          <option value="ENTRAR">Entrar</option>
                          <option value="SAIR">Sair</option>
                        </select>
                      </div>

                      <div class="form-group">
                        <label for="verificacao_estoque">Verificação de Estoque</label>
                        <select class="form-control" id="verificacao_estoque" name="verificacao_estoque" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <option value="CONFORME_SERIE" selected>Conforme a série</option>
                          <option value="ESTOQUE_INVENTARIADO">Estoque Inventariado</option>
                          <option value="ESTOQUE_REAL">Estoque Real</option>
                        </select>
                      </div>
                    </div>

                    <!-- COLUNA 2 -->
                    <div class="col-md-6">
                      <div class="row">
                        <!-- Coluna Tipos de Produtos -->
                        <div class="col-md-7">
                          <div class="form-group">
                            <h6>Tipos de Produtos</h6>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_consumivel" name="tipo_consumivel" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_consumivel" class="custom-control-label">Consumível</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_materia_prima" name="tipo_materia_prima" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_materia_prima" class="custom-control-label">Matéria-prima</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_material_consumo" name="tipo_material_consumo" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_material_consumo" class="custom-control-label">Material de consumo</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_material_montagem" name="tipo_material_montagem" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_material_montagem" class="custom-control-label">Material de montagem</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_material_construcao" name="tipo_material_construcao" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_material_construcao" class="custom-control-label">Material p/ constr./reforma</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_material_escritorio" name="tipo_material_escritorio" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_material_escritorio" class="custom-control-label">Material p/ escritório</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_patrimonio" name="tipo_patrimonio" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_patrimonio" class="custom-control-label">Patrimônio</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_produto_acabado" name="tipo_produto_acabado" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_produto_acabado" class="custom-control-label">Produto acabado</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_produto_revenda" name="tipo_produto_revenda" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_produto_revenda" class="custom-control-label">Produto para revenda</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_produto_locacao" name="tipo_produto_locacao" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_produto_locacao" class="custom-control-label">Produto para locação</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_mao_obra" name="tipo_mao_obra" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_mao_obra" class="custom-control-label">Mão de Obra</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="tipo_maquina_ferramenta" name="tipo_maquina_ferramenta" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="tipo_maquina_ferramenta" class="custom-control-label">Maquina/Ferramenta</label>
                            </div>
                          </div>
                        </div>

                        <!-- Coluna Movimenta Estoque -->
                        <div class="col-md-5">
                          <div class="form-group">
                            <h6>Movimenta Estoque</h6>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_consumivel" name="mov_consumivel" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_consumivel" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_materia_prima" name="mov_materia_prima" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_materia_prima" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_material_consumo" name="mov_material_consumo" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_material_consumo" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_material_montagem" name="mov_material_montagem" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_material_montagem" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_material_construcao" name="mov_material_construcao" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_material_construcao" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_material_escritorio" name="mov_material_escritorio" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_material_escritorio" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_patrimonio" name="mov_patrimonio" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_patrimonio" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_produto_acabado" name="mov_produto_acabado" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_produto_acabado" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_produto_revenda" name="mov_produto_revenda" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_produto_revenda" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_produto_locacao" name="mov_produto_locacao" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_produto_locacao" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_mao_obra" name="mov_mao_obra" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_mao_obra" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_maquina_ferramenta" name="mov_maquina_ferramenta" value="1" <?= ($method == "view") ? 'disabled' : '' ?> checked>
                              <label for="mov_maquina_ferramenta" class="custom-control-label">&nbsp;</label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <hr>

                  <div class="row">
                    <!-- Origem dos Produtos -->
                    <div class="col-md-12">
                      <h6>Origem dos Produtos</h6>
                      <div class="row">
                        <div class="col-md-5">
                          <div class="form-group">
                            <label class="font-weight-bold">Influencia no custo:</label>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_cortesia_prod" name="inf_custo_cortesia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_cortesia_prod" class="custom-control-label">Cortesia</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_garantia_prod" name="inf_custo_garantia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_garantia_prod" class="custom-control-label">Garantia</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_repasse_prod" name="inf_custo_repasse_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_repasse_prod" class="custom-control-label">Repasse Direto</label>
                            </div>
                          </div>
                        </div>
                        <div class="col-md-2">
                          <div class="form-group">
                            <label class="font-weight-bold">Movim. Estoque:</label>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_cortesia_prod" name="mov_cortesia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_cortesia_prod" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_garantia_prod" name="mov_garantia_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_garantia_prod" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_repasse_prod" name="mov_repasse_prod" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_repasse_prod" class="custom-control-label">&nbsp;</label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="row mt-4">
                    <!-- Origem dos Serviços -->
                    <div class="col-md-12">
                      <h6>Origem dos Serviços</h6>
                      <div class="row">
                        <div class="col-md-5">
                          <div class="form-group">
                            <label class="font-weight-bold">Influencia no custo:</label>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_cortesia_serv" name="inf_custo_cortesia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_cortesia_serv" class="custom-control-label">Cortesia</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_garantia_serv" name="inf_custo_garantia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_garantia_serv" class="custom-control-label">Garantia</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="inf_custo_repasse_serv" name="inf_custo_repasse_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="inf_custo_repasse_serv" class="custom-control-label">Repasse Direto</label>
                            </div>
                          </div>
                        </div>
                        <div class="col-md-2">
                          <div class="form-group">
                            <label class="font-weight-bold">Movim. Estoque:</label>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_cortesia_serv" name="mov_cortesia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_cortesia_serv" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_garantia_serv" name="mov_garantia_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_garantia_serv" class="custom-control-label">&nbsp;</label>
                            </div>
                            <div class="custom-control custom-checkbox">
                              <input class="custom-control-input" type="checkbox" id="mov_repasse_serv" name="mov_repasse_serv" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label for="mov_repasse_serv" class="custom-control-label">&nbsp;</label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <hr>

                  <div class="row">
                    <!-- Checkboxes adicionais -->
                    <div class="col-md-6">
                      <div class="form-group">
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="movimentar_produto_origem_derivado" name="movimentar_produto_origem_derivado" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="movimentar_produto_origem_derivado" class="custom-control-label">Movimentar Produto Origem/Derivado</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="movimentar_estoque_origem_derivado" name="movimentar_estoque_origem_derivado" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="movimentar_estoque_origem_derivado" class="custom-control-label">Movimentar Estoque Origem/Derivado</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                          <input class="custom-control-input" type="checkbox" id="gerar_lote_montagem" name="gerar_lote_montagem" value="1" <?= ($method == "view") ? 'disabled' : '' ?>>
                          <label for="gerar_lote_montagem" class="custom-control-label">Gerar Lote de Montagem</label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <hr>

                  <!-- Grupo de Serviços -->
                  <div class="row">
                    <div class="col-md-12">
                      <h6>Grupo de Serviços</h6>
                      <div class="table-responsive">
                        <table class="table table-bordered" id="tabela-grupo-servicos">
                          <thead>
                            <tr>
                              <th style="width: 90%;">Grupo de Produtos</th>
                              <th style="width: 10%;">Ações</th>
                            </tr>
                          </thead>
                          <tbody>
                            <!-- Linhas serão adicionadas dinamicamente via JavaScript -->
                          </tbody>
                        </table>
                      </div>
                      <button type="button" class="btn btn-sm btn-primary mt-2" id="adicionar-grupo" <?= ($method == "view") ? 'disabled' : '' ?>>
                        <i class="fas fa-plus"></i> Adicionar Grupo
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Tributos -->
                <div class="tab-pane fade" id="tributos" role="tabpanel" aria-labelledby="tributos-tab">
                  <p class="text-muted">Configurações de tributos serão adicionadas em breve.</p>
                </div>

                <!-- CFOPS e Séries -->
                <div class="tab-pane fade" id="cfops" role="tabpanel" aria-labelledby="cfops-tab">
                  <p class="text-muted">Configurações de CFOPs e Séries serão adicionadas em breve.</p>
                </div>

                <!-- Adicionais -->
                <div class="tab-pane fade" id="adicionais" role="tabpanel" aria-labelledby="adicionais-tab">
                  <p class="text-muted">Configurações adicionais serão incluídas em breve.</p>
                </div>

              </div>
            </div>

            <div class="card-footer">
              <?php if ($method == "create" || $method == "edit"): ?>
                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
              <?php endif ?>
              <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
            </div>
            <?php if ($method == "create" || $method == "edit"): ?>
            </form>
          <?php endif ?>
        </div>
        <!-- /.card -->
      </div>
      <!-- /.col -->
    </div>
    <!-- /.row -->
  </div>
  <!-- /.container-fluid -->
</div>
<!-- /.container -->

<?= $this->endSection() ?>