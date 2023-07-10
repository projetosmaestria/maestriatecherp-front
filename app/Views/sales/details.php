<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Vendas</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Vendas</li>
            <li class="breadcrumb-item active">Detalhes Venda</li>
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

          <div class="row">
            <div class="col-md-12">
              <div class="card card-default">
                <div class="card-body p-0">
                  <div class="bs-stepper">
                    <div class="bs-stepper-header" role="tablist">
                      <div class="step <?= ($pedido->situacao == "EA") ? 'active' : '' ?>">
                        <button type="button" class="step-trigger" id="1-part-trigger">
                          <span class="bs-stepper-pedidos">Pendente</span>
                        </button>
                      </div>
                      <div class="line"></div>
                      <div class="step <?= ($pedido->situacao != "EA" && $pedido->situacao != "FI") ? 'active' : '' ?>">
                        <button type="button" class="step-trigger" id="2-part-trigger">
                          <span class="bs-stepper-pedidos">Pedido</span>
                        </button>
                      </div>
                      <div class="line"></div>
                      <div class="step <?= ($pedido->situacao == "FI") ? 'active' : '' ?>">
                        <button type="button" class="step-trigger" id="3-part-trigger">
                          <span class="bs-stepper-pedidos">Faturado</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <!-- /.card-body -->
              </div>
              <!-- /.card -->
            </div>
          </div>

          <div id="accordion">
            <div class="card card-dark">
              <div class="card-header">
                <h4 class="card-title w-100">
                  <a class="d-block w-100" data-toggle="collapse" href="#collapseOne">
                    Informações Gerais
                  </a>
                </h4>
              </div>
              <div id="collapseOne" class="collapse show" data-parent="#accordion">
                <div class="card-body">
                  <div class="row">
                    <div class=" invoice-info col-sm-6">
                      <div class="invoice p-3 mb-3">
                        <div class="invoice-col">
                          <div class="table-responsive">
                            <table class="table">
                              <thead>
                                <tr>
                                  <th colspan="2">Pedido nº <?= $pedido->id ?></th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  <th style="width:50%">Ident. Interna:</th>
                                  <td><?= $pedido->identificacao_interna ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Setor:</th>
                                  <td><?= $pedido->setor_id." / ".$pedido->setor_nome ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Data do pedido:</th>
                                  <td><?= date("d/m/Y", strtotime($pedido->data_pedido))." ".date("H:i:s", strtotime($pedido->hora_pedido)) ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Status do pedido:</th>
                                  <td><?= $situacoes[$pedido->situacao] ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Prazo Faturamento:</th>
                                  <td><?= date("d/m/Y", strtotime($pedido->data_prazo_faturamento)) ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Previsão de Entrega:</th>
                                  <td><?= date("d/m/Y", strtotime($pedido->data_previsao_entrega)) ?></td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class=" invoice-info col-sm-6">
                      <div class="invoice p-3 mb-3">
                        <div class="invoice-col">
                          <div class="table-responsive">
                            <table class="table">
                              <thead>
                                <tr>
                                  <th colspan="2">Informações da Conta</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  <th style="width:50%">Cód. do Cliente:</th>
                                  <td><?= $pedido->cliente->id ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Nome do Cliente:</th>
                                  <td><?= $pedido->cliente->nome ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">E-mail:</th>
                                  <td><?= $pedido->cliente->email ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Doc.:</th>
                                  <td><?= $pedido->cliente->cpf_cnpj ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Telefone:</th>
                                  <td><?= $pedido->cliente->telefone_comercial ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Data Nasc.:</th>
                                  <td><?= date("d/m/Y", strtotime($pedido->cliente->data_nascimento)) ?></td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class=" invoice-info col-sm-6">
                      <div class="invoice p-3 mb-3">
                        <div class="invoice-col">
                          <strong>Endereço de faturamento</strong><hr>
                          <address>
                            <?= $pedido->endereco->logradouro .", ".$pedido->endereco->numero ?><br>
                            <?= $pedido->endereco->complemento ?><br>
                            <?= $pedido->endereco->cidade .", ". $pedido->endereco->estado .", ". $pedido->endereco->cep ?>
                          </address>
                        </div>
                      </div>
                    </div>
                    <div class=" invoice-info col-sm-6">
                      <div class="invoice p-3 mb-3">
                        <div class="invoice-col">
                          <strong>Endereço de Envio</strong><hr>
                          <address>
                            <?= $pedido->cliente->endereco_entrega->logradouro .", ".$pedido->cliente->endereco_entrega->numero ?><br>
                            <?= $pedido->cliente->endereco_entrega->complemento ?><br>
                            <?= $pedido->cliente->endereco_entrega->cidade .", ". $pedido->cliente->endereco_entrega->estado .", ". $pedido->cliente->endereco_entrega->cep ?>
                          </address>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="invoice mb-3">
                    <div class="row col-sm-12">
                      <div class="invoice-info col-sm-6">
                        <div class="p-3">
                          <div class="invoice-col">
                            <strong>Informações de Pagamento</strong><hr>
                            <address>
                              <?php $i = 0; foreach($pedido->parcelas as $parcela): ?>
                                <?= ($i > 0) ? '<br>' : '' ?> 
                                Parcela: <?= $parcela->parcela ?><br>
                                Valor: R$<?= number_format($parcela->valor, 2, ",", ".") ?><br>
                                Vencimento: <?= date("d/m/Y", strtotime($parcela->vencimento)) ?><br>
                                <?php $i++ ?>
                              <?php endforeach; ?>
                            </address>
                          </div>
                        </div>
                      </div>
                      <div class=" invoice-info col-sm-6">
                        <div class="p-3">
                          <div class="invoice-col">
                            <strong>Informações de Frete</strong><hr>
                            <address>
                              <?= $pedido->transportadora_id." / ".$pedido->transportadora_nome ?><br>
                              <?= "Valor: R$".number_format($pedido->valor_frete, 2, ",", ".") ?><br>
                              <?= get_frete($pedido->frete) ?>
                            </address>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="row">
                    <div class="col-md-12">
                      <div class="invoice p-3 mb-3">
                        <div class="table-responsive">
                          <?php if(count($pedido->produtos) > 0): ?>
                            <table class="table table-striped">
                              <thead>
                                <tr>
                                  <th>Produto</th>
                                  <th>Referência</th>
                                  <th>Preço</th>
                                  <th>Qtd</th>
                                  <th>Subtotal</th>
                                </tr>
                              </thead>
                              <tbody>
                                <?php foreach ($pedido->produtos as $item): ?>
                                  <tr>
                                    <td><?= $item->produto_id ." / ". $item->descricao_produto ?></td>
                                    <td><?= $item->outro_codigo_produto ?></td>
                                    <td><?= "R$" . number_format(($item->valor_unitario - $item->desconto), 2, ",", ".") ?></td>
                                    <td><?= number_format($item->quantidade) ?></td>
                                    <td><?= "R$" . number_format($item->valor_total_liquido, 2, ",", ".") ?></td>
                                  </tr>
                                <?php endforeach ?>
                              </tbody>
                            </table>
                          <?php else: ?>
                            <p>Não há item(s) nesse pedido.</p>
                          <?php endif ?>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="invoice mb-3">
                    <div class="row col-sm-12">
                      <div class="invoice-info col-sm-6">
                        <div class="p-3">
                          <div class="invoice-col" style="word-wrap: break-word;">
                            <strong>Observação:</strong><hr>
                            <?= $pedido->observacoes ?>
                          </div>
                        </div>
                      </div>
                      <div class="invoice-info col-sm-6">
                        <div class="p-3">
                          <div class="invoice-col">
                            <strong>Total do pedido:</strong><hr>
                            <table class="table table-striped">
                              <tbody>
                                <tr>
                                  <th style="width:50%">Sub-total:</th>
                                  <td align="right">R$<?= number_format(
                                    ($pedido->valor_total_produto - $pedido->valor_descontos_produto) +
                                    ($pedido->valor_total_servico - $pedido->valor_descontos_servico)
                                    ,2,",",".") ?></td>
                                </tr>
                                <tr>
                                  <th style="width:50%">Envio e Manuseio:</th>
                                  <td align="right">R$<?= number_format($pedido->valor_frete,2,",",".") ?></td>
                                </tr>
                              </tbody>
                              <tfoot>
                                <th>Total geral:</th>
                                <td align="right">R$<?= number_format($pedido->valor_total_geral,2,",",".") ?></td>
                              </tfoot>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <?php if(count($pedido->faturamentos) > 0) : ?>
            <div class="card card-dark">
              <div class="card-header">
                <h4 class="card-title w-100">
                  <a class="d-block w-100" data-toggle="collapse" href="#collapseTwo">
                    Faturamentos
                  </a>
                </h4>
              </div>
              <div id="collapseTwo" class="collapse" data-parent="#accordion">
                <div class="card-body">
                  <?php $count_fatur = count($pedido->faturamentos); foreach($pedido->faturamentos as $faturamento): ?>
                      
                    <div class="row">
                      <div class=" invoice-info col-sm-12">
                        <div class="invoice p-3 mb-3">
                          <div class="invoice-col">
                            <div class="table-responsive">
                              <table class="table">
                                <tbody>
                                  <tr>
                                    <th style="width:50%">Filial:</th>
                                    <td><?= $faturamento->filial_id ?></td>
                                  </tr>
                                  <tr>
                                    <th style="width:50%">Número NF:</th>
                                    <td><?= $faturamento->numero ?></td>
                                  </tr>
                                  <tr>
                                    <th style="width:50%">Chave NF:</th>
                                    <td><?= $faturamento->chave ?></td>
                                  </tr>
                                  <tr>
                                    <th style="width:50%">Data Emissão:</th>
                                    <td><?= date("d/m/Y", strtotime($faturamento->data_emissao)) ?></td>
                                  </tr>
                                  <tr>
                                    <th style="width:50%">Série:</th>
                                    <td><?= $faturamento->serie_id." / ".$faturamento->serie_descricao ?></td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                      
                  <?php endforeach ?>
                </div>
              </div>
            </div>
            <?php endif ?>

            <div class="card card-dark">
              <div class="card-header">
                <h4 class="card-title w-100">
                  <a class="d-block w-100" data-toggle="collapse" href="#collapseTree">
                    Históricos
                  </a>
                </h4>
              </div>
              <div id="collapseTree" class="collapse" data-parent="#accordion">
                <div class="card-body">
                  <table id="datatable_hist" class="table">
                    <thead>
                      <tr>
                        <th>Descrição</th>
                        <th>Data Cadastro</th>
                      </tr>
                    </thead>
                    <tbody>
                      <?php if(count($pedido->historicos) > 0) { ?>
                        <?php foreach($pedido->historicos as $hist) { ?>
                          <tr>
                            <td><?= $hist->descricao ?></td>
                            <td><?= date("d/m/Y H:i:s", strtotime($hist->data_cadastro." ".$hist->hora_cadastro)) ?></td>
                          </tr>
                        <?php } ?>
                      <?php } else { ?>
                        <tr><td colspan="2">Não há histórico para exibição.</td></tr>
                      <?php } ?>
                    </tbody>
                  </table>
                  
                </div>
              </div>
            </div>
          </div>

          <div class="row mb-3">
            <div class="col-12">
              <a href="<?php echo base_url('sales');?>" class="btn btn-default"><i class="fas fa-arrow-circle-left"></i> Voltar</a>
            </div>
          </div>

        </div>
        <!-- /.col -->
      </div>
      <!-- /.row -->
    </div>
    <!-- /.container-fluid -->
  </div>
  <!-- /.container -->

<?= $this->endSection() ?>