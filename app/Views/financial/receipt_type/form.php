<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <?php
    $page_action = [
      'create' => 'Criar',
      'edit'   => 'Editar',
      'view'   => 'Visualizar',
    ][$method] ?? 'Criar';
  ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Tipo de Pagamentos/Recebimentos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Tipo de Pagamentos/Recebimentos</li>
            <li class="breadcrumb-item active"><?= $page_action ?> Tipo de Pagamentos/Recebimentos</li>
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
              <div class="card-body">

                <!-- Identificação -->
                <div class="form-group">
                  <label class="switch-chip">
                    <input type="checkbox" id="ativo" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                    <span>Ativo</span>
                  </label>
                </div>
                <div class="row">
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="filial">Filial <span class="text-danger font-weight-bold">*</span></label>
                      <div class="input-group">
                        <input type="hidden" id="filial_id" name="filial_id" value="">
                        <input type="search" class="form-control" id="filial" name="filial" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <div class="input-group-append">
                          <button type="button" class="btn btn-default btn-picker" data-picker="filial" <?= ($method == "view") ? 'disabled' : '' ?>>
                            <i class="fa fa-search"></i>
                          </button>
                        </div>
                      </div>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="tipo">Tipo de Recebimento <span class="text-danger font-weight-bold">*</span></label>
                      <select id="tipo" name="tipo" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">Selecione</option>
                        <option value="01">01 - Dinheiro</option>
                        <option value="02">02 - Boleto</option>
                        <option value="03">03 - Cartão</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-sm-6">
                    <div class="form-group">
                      <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                      <input type="text" class="form-control" id="nome" name="nome" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>

                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label class="switch-chip">
                        <input id="emissao_cobranca" type="checkbox" name="emissao_cobranca" value="S" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                        <span>Emissão de Cobrança</span>
                      </label>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label class="switch-chip">
                        <input id="gerar_remessa_detalhe" type="checkbox" name="gerar_remessa_detalhe" value="S" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                        <span>Gerar Remessa com Detalhe</span>
                      </label>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label class="switch-chip">
                        <input id="cobranca_homologada" type="checkbox" name="cobranca_homologada" value="S" data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                        <span>Cobrança Homologada</span>
                      </label>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="finalizadora_ecf">Finalizadora ECF</label>
                      <input type="text" class="form-control" id="finalizadora_ecf" name="finalizadora_ecf" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>

                <div class="row">
                  <div class="col-12 col-sm-12">
                    <div class="card card-primary card-outline card-outline-tabs">
                      <div class="card-header p-0 border-bottom-0">
                        <ul class="nav nav-tabs" id="receipt-type-tab" role="tablist">
                          <li class="nav-item">
                            <a class="nav-link active" id="tab-juros-link" data-toggle="pill" href="#tab-juros" role="tab" aria-controls="tab-juros" aria-selected="true">Juros &amp; Multa</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="tab-cobranca-link" data-toggle="pill" href="#tab-cobranca" role="tab" aria-controls="tab-cobranca" aria-selected="false">Dados para Cobrança</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="tab-dados-link" data-toggle="pill" href="#tab-dados" role="tab" aria-controls="tab-dados" aria-selected="false">Dados</a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" id="tab-parametros-link" data-toggle="pill" href="#tab-parametros" role="tab" aria-controls="tab-parametros" aria-selected="false">Parâmetros</a>
                          </li>
                        </ul>
                      </div>
                      <div class="card-body">
                        <div class="tab-content" id="receipt-type-tabContent">

                          <!-- ===== Juros & Multa ===== -->
                          <div class="tab-pane fade show active" id="tab-juros" role="tabpanel" aria-labelledby="tab-juros-link">
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="tipo_juros">Tipo de Juros</label>
                                  <select id="tipo_juros" name="tipo_juros" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="C">CAPITALIZADO</option>
                                    <option value="S">SIMPLES</option>
                                  </select>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="juros_dia">% de Juros Diário</label>
                                  <input type="text" class="form-control" id="juros_dia" name="juros_dia" value="0,00" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="multa">% de Multa</label>
                                  <input type="text" class="form-control" id="multa" name="multa" value="0,00" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="dias_multa">Dias para Multa</label>
                                  <input type="text" class="form-control" id="dias_multa" name="dias_multa" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label class="switch-chip">
                                    <input id="recebimento_antecipado" type="checkbox" name="recebimento_antecipado" value="S" data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <span>Usa Recebimento Antecipado</span>
                                  </label>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label class="switch-chip">
                                    <input id="movimenta_conta" type="checkbox" name="movimenta_conta" value="S" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <span>Movimenta Conta?</span>
                                  </label>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label class="switch-chip">
                                    <input id="apenas_dias_uteis" type="checkbox" name="apenas_dias_uteis" value="S" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <span>Considerar Apenas Dias Úteis</span>
                                  </label>
                                </div>
                              </div>
                            </div>

                            <div class="row">
                              <div class="col-sm-12">
                                <label class="mb-2">Dados de Conciliação:</label>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-4">
                                <div class="card card-body bg-light py-3">
                                  <div class="fieldset-title font-weight-bold mb-2">Juros</div>
                                  <div class="form-group">
                                    <label for="plano_financeiro_juros">Plano Financeiro</label>
                                    <div class="input-group">
                                      <input type="hidden" id="plano_financeiro_juros_id" name="plano_financeiro_juros_id" value="">
                                      <input type="search" class="form-control" id="plano_financeiro_juros" name="plano_financeiro_juros" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="plano_financeiro" data-target="plano_financeiro_juros" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="form-group mb-0">
                                    <label for="centrocusto_juros">Centro de Custo</label>
                                    <div class="input-group">
                                      <input type="hidden" id="centrocusto_juros_id" name="centrocusto_juros_id" value="">
                                      <input type="search" class="form-control" id="centrocusto_juros" name="centrocusto_juros" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="centrocusto" data-target="centrocusto_juros" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="card card-body bg-light py-3">
                                  <div class="fieldset-title font-weight-bold mb-2">Multas / Acréscimos</div>
                                  <div class="form-group">
                                    <label for="plano_financeiro_multa">Plano Financeiro</label>
                                    <div class="input-group">
                                      <input type="hidden" id="plano_financeiro_multa_id" name="plano_financeiro_multa_id" value="">
                                      <input type="search" class="form-control" id="plano_financeiro_multa" name="plano_financeiro_multa" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="plano_financeiro" data-target="plano_financeiro_multa" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="form-group mb-0">
                                    <label for="centrocusto_multa">Centro de Custo</label>
                                    <div class="input-group">
                                      <input type="hidden" id="centrocusto_multa_id" name="centrocusto_multa_id" value="">
                                      <input type="search" class="form-control" id="centrocusto_multa" name="centrocusto_multa" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="centrocusto" data-target="centrocusto_multa" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="card card-body bg-light py-3">
                                  <div class="fieldset-title font-weight-bold mb-2">Descontos</div>
                                  <div class="form-group">
                                    <label for="plano_financeiro_desconto">Plano Financeiro</label>
                                    <div class="input-group">
                                      <input type="hidden" id="plano_financeiro_desconto_id" name="plano_financeiro_desconto_id" value="">
                                      <input type="search" class="form-control" id="plano_financeiro_desconto" name="plano_financeiro_desconto" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="plano_financeiro" data-target="plano_financeiro_desconto" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="form-group mb-0">
                                    <label for="centrocusto_desconto">Centro de Custo</label>
                                    <div class="input-group">
                                      <input type="hidden" id="centrocusto_desconto_id" name="centrocusto_desconto_id" value="">
                                      <input type="search" class="form-control" id="centrocusto_desconto" name="centrocusto_desconto" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="centrocusto" data-target="centrocusto_desconto" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          <!-- ===== Dados para Cobrança ===== -->
                          <div class="tab-pane fade" id="tab-cobranca" role="tabpanel" aria-labelledby="tab-cobranca-link">

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Identificação da Cobrança</div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="tipo_cobranca">Tipo de Cobrança</label>
                                  <input type="text" class="form-control" id="tipo_cobranca" name="tipo_cobranca" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="conta_bancaria">Conta Bancária <span class="text-danger font-weight-bold">*</span></label>
                                  <input type="text" class="form-control" id="conta_bancaria" name="conta_bancaria" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                  <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>
                              </div>
                              <div class="col-sm-1">
                                <div class="form-group">
                                  <label for="banco">Banco</label>
                                  <input type="text" class="form-control" id="banco" name="banco" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="carteira">Carteira</label>
                                  <input type="text" class="form-control" id="carteira" name="carteira" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-1">
                                <div class="form-group">
                                  <label for="agencia">Agência</label>
                                  <input type="text" class="form-control" id="agencia" name="agencia" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="conta">Conta</label>
                                  <input type="text" class="form-control" id="conta" name="conta" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>

                            <div class="divider-line mb-3"></div>

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Numeração e Remessa</div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="dados_1">Dados</label>
                                  <input type="text" class="form-control" id="dados_1" name="dados_1" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="dados_2">Dados (2)</label>
                                  <input type="text" class="form-control" id="dados_2" name="dados_2" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="geracao_nosso_numero">Geração do Nosso Nº</label>
                                  <input type="text" class="form-control" id="geracao_nosso_numero" name="geracao_nosso_numero" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="impressao_boleto">Impressão do Boleto</label>
                                  <input type="text" class="form-control" id="impressao_boleto" name="impressao_boleto" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="primeiro_nosso_numero">Prim. Nosso Número</label>
                                  <input type="text" class="form-control" id="primeiro_nosso_numero" name="primeiro_nosso_numero" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="ultimo_nosso_numero">Últ. Nosso Número</label>
                                  <input type="text" class="form-control" id="ultimo_nosso_numero" name="ultimo_nosso_numero" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="proximo_nosso_numero">Próx. Nosso Número</label>
                                  <input type="text" class="form-control" id="proximo_nosso_numero" name="proximo_nosso_numero" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="proxima_remessa">Próxima Remessa</label>
                                  <input type="text" class="form-control" id="proxima_remessa" name="proxima_remessa" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="dias_protesto">Dias para Protestos</label>
                                  <input type="text" class="form-control" id="dias_protesto" name="dias_protesto" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>

                            <div class="divider-line mb-3"></div>

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Boleto</div>
                            <div class="row">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="aceite">Aceite</label>
                                  <input type="text" class="form-control" id="aceite" name="aceite" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="documento">Documento</label>
                                  <input type="text" class="form-control" id="documento" name="documento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="local_pagamento">Local do Pagamento</label>
                                  <input type="text" class="form-control" id="local_pagamento" name="local_pagamento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="acrescimo">Acréscimo (R$)</label>
                                  <input type="text" class="form-control" id="acrescimo" name="acrescimo" value="0,00" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="tarifa_bancaria">Tarifa Bancária (R$)</label>
                                  <input type="text" class="form-control" id="tarifa_bancaria" name="tarifa_bancaria" value="0,00" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                            <div class="row align-items-center">
                              <div class="col-sm-2">
                                <div class="form-group">
                                  <label for="modalidade">Modalidade</label>
                                  <input type="text" class="form-control" id="modalidade" name="modalidade" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label class="switch-chip">
                                    <input id="apelido_cliente" type="checkbox" name="apelido_cliente" value="S" data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <span>Adicionar Apelido do Cliente</span>
                                  </label>
                                </div>
                              </div>
                            </div>

                            <div class="divider-line mb-3"></div>

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Textos e Instruções</div>
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="demonstrativo">Demonstrativo</label>
                                  <textarea id="demonstrativo" name="demonstrativo" class="form-control" rows="2" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="instrucoes_caixa">Instruções de Caixa (além das mensagens padrões)</label>
                                  <textarea id="instrucoes_caixa" name="instrucoes_caixa" class="form-control" rows="2" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label for="instrucoes_boleto">Instruções para impressão de boleto com juros (somente reimpressão)</label>
                                  <textarea id="instrucoes_boleto" name="instrucoes_boleto" class="form-control" rows="2" <?= ($method == "view") ? 'disabled' : '' ?>></textarea>
                                </div>
                              </div>
                            </div>

                            <div class="divider-line mb-3"></div>

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Layouts</div>
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="layout_impressao">Layout de Impressão</label>
                                  <input type="text" class="form-control" id="layout_impressao" name="layout_impressao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="layout_remessa">Layout de Remessa</label>
                                  <input type="text" class="form-control" id="layout_remessa" name="layout_remessa" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-3">
                                <div class="form-group">
                                  <label for="layout_retorno">Layout de Retorno</label>
                                  <input type="text" class="form-control" id="layout_retorno" name="layout_retorno" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                            </div>
                          </div>

                          <!-- ===== Dados ===== -->
                          <div class="tab-pane fade" id="tab-dados" role="tabpanel" aria-labelledby="tab-dados-link">
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="card card-body bg-light py-3">
                                  <div class="fieldset-title font-weight-bold mb-2">Pagamento de Tarifas</div>
                                  <div class="form-group">
                                    <label for="fornecedor">Fornecedor</label>
                                    <div class="input-group">
                                      <input type="hidden" id="fornecedor_id" name="fornecedor_id" value="">
                                      <input type="search" class="form-control" id="fornecedor" name="fornecedor" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="fornecedor" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="form-group">
                                    <label for="plano_financeiro">Plano Financeiro</label>
                                    <div class="input-group">
                                      <input type="hidden" id="plano_financeiro_id" name="plano_financeiro_id" value="">
                                      <input type="search" class="form-control" id="plano_financeiro" name="plano_financeiro" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="plano_financeiro" data-target="plano_financeiro" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                  <div class="form-group mb-0">
                                    <label for="centrocusto">Centro de Custo</label>
                                    <div class="input-group">
                                      <input type="hidden" id="centrocusto_id" name="centrocusto_id" value="">
                                      <input type="search" class="form-control" id="centrocusto" name="centrocusto" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <div class="input-group-append">
                                        <button type="button" class="btn btn-default btn-picker" data-picker="centrocusto" data-target="centrocusto" <?= ($method == "view") ? 'disabled' : '' ?>><i class="fa fa-search"></i></button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <div class="card card-body bg-light py-3">
                                  <div class="fieldset-title font-weight-bold mb-2">Geral</div>
                                  <div class="form-group">
                                    <label for="integracao_forca_vendas">Integração com Força de Vendas</label>
                                    <select id="integracao_forca_vendas" name="integracao_forca_vendas" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                      <option value="">Selecione</option>
                                      <option value="S">SIM</option>
                                      <option value="N">NÃO</option>
                                    </select>
                                  </div>
                                  <div class="form-group">
                                    <label for="modelo_impressao_faturamento">Modelo de Impressão no Faturamento</label>
                                    <input type="text" class="form-control" id="modelo_impressao_faturamento" name="modelo_impressao_faturamento" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                  </div>
                                  <div class="form-group mb-0">
                                    <label for="codigo_externo">Código Externo</label>
                                    <input type="text" class="form-control" id="codigo_externo" name="codigo_externo" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          <!-- ===== Parâmetros ===== -->
                          <div class="tab-pane fade" id="tab-parametros" role="tabpanel" aria-labelledby="tab-parametros-link">

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Ocorrências e Retornos</div>
                            <div class="row">
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="retorno_ocorrencia_09">Retorno Ocorrência Código 09 - Baixa</label>
                                  <select id="retorno_ocorrencia_09" name="retorno_ocorrencia_09" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="cartorio">ENVIAR PARA CARTÓRIO</option>
                                    <option value="pedido">MARCAR COMO PEDIDO</option>
                                    <option value="baixa">EFETUAR A BAIXA</option>
                                    <option value="nada">NADA A FAZER</option>
                                  </select>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="retorno_ocorrencia_99_bb">Retorno Ocorrência Motivo 99 (BB) - Baixa</label>
                                  <select id="retorno_ocorrencia_99_bb" name="retorno_ocorrencia_99_bb" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="baixa">EFETUAR A BAIXA</option>
                                    <option value="nada">NADA A FAZER</option>
                                  </select>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="descricao_documento_caixa">Descrição do Documento CAIXA</label>
                                  <select id="descricao_documento_caixa" name="descricao_documento_caixa" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="inicio">CORTAR NO INÍCIO</option>
                                    <option value="fim">CORTAR NO FIM</option>
                                  </select>
                                </div>
                              </div>
                            </div>

                            <div class="divider-line mb-3"></div>

                            <div class="fieldset-title font-weight-bold text-muted mb-2">Cobrança Avançada</div>
                            <div class="row">
                              <div class="col-sm-6">
                                <div class="form-group">
                                  <label for="sacador_avalista">Sacador/Avalista</label>
                                  <input type="text" class="form-control" id="sacador_avalista" name="sacador_avalista" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                </div>
                              </div>
                              <div class="col-sm-4">
                                <div class="form-group">
                                  <label for="forma_pagamento_sat_cfe">Forma de Pagamento SAT-CFe</label>
                                  <select id="forma_pagamento_sat_cfe" name="forma_pagamento_sat_cfe" class="form-control" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <option value="">Selecione</option>
                                    <option value="mpDinheiro">mpDinheiro</option>
                                    <option value="mpCheque">mpCheque</option>
                                    <option value="mpCartaodeCredito">mpCartaodeCredito</option>
                                    <option value="mpCartaodeDebito">mpCartaodeDebito</option>
                                    <option value="mpCreditoLoja">mpCreditoLoja</option>
                                    <option value="mpValeAlimentacao">mpValeAlimentacao</option>
                                    <option value="mpValeRefeicao">mpValeRefeicao</option>
                                    <option value="mpValePresente">mpValePresente</option>
                                    <option value="mpValeCombustivel">mpValeCombustivel</option>
                                    <option value="mpOutros">mpOutros</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                            <div class="row">
                              <div class="col-sm-12">
                                <div class="form-group">
                                  <label class="switch-chip">
                                    <input id="informar_sacador_avalista_pj" type="checkbox" name="informar_sacador_avalista_pj" value="S" data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                    <span>Informar Sacador/Avalista Quando Cedente é Pessoa Jurídica</span>
                                  </label>
                                </div>
                              </div>
                            </div>

                            <div class="row">
                              <div class="col-sm-6">
                                <label>Negativação Automática:</label>
                                <div class="card">
                                  <div class="card-body">
                                    <div class="form-group">
                                      <label class="switch-chip">
                                        <input type="checkbox" id="negativacao_automatica" name="negativacao_automatica" data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        <span>Ativar negativação automática</span>
                                      </label>
                                    </div>
                                    <div class="form-group mb-0">
                                      <label for="dias_negativacao">Dias para Negativação</label>
                                      <input type="text" class="form-control" id="dias_negativacao" name="dias_negativacao" value="0" disabled>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div class="col-sm-6">
                                <label>Conta Vinculada:</label>
                                <div class="card">
                                  <div class="card-body">
                                    <div class="row">
                                      <div class="col-sm-6">
                                        <div class="form-group">
                                          <label for="conta_vinculada_banco">Conta Bancária</label>
                                          <input type="text" class="form-control" id="conta_vinculada_banco" name="conta_vinculada_banco" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                      <div class="col-sm-3">
                                        <div class="form-group">
                                          <label for="conta_vinculada_agencia">Agência</label>
                                          <input type="text" class="form-control" id="conta_vinculada_agencia" name="conta_vinculada_agencia" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                      <div class="col-sm-3">
                                        <div class="form-group">
                                          <label for="conta_vinculada_conta">Conta</label>
                                          <input type="text" class="form-control" id="conta_vinculada_conta" name="conta_vinculada_conta" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                    </div>
                                    <div class="row">
                                      <div class="col-sm-6">
                                        <div class="form-group mb-0">
                                          <label for="codigo_cedente">Código Cedente</label>
                                          <input type="text" class="form-control" id="codigo_cedente" name="codigo_cedente" value="0" <?= ($method == "view") ? 'disabled' : '' ?>>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                        </div>
                      </div>
                      <!-- /.card -->
                    </div>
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
