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
            <li class="breadcrumb-item">Compras</li>
            <li class="breadcrumb-item active">Detalhes Compra</li>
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
                          <td><?= $pedido->setor_id." / pedido->setor_nome" ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">Data do pedido:</th>
                          <td><?= date("d/m/Y H:i:s", strtotime($pedido->data_pedido)) ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">Status do pedido:</th>
                          <td><?= $situacoes[$pedido->situacao] ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">Data Rebimento:</th>
                          <td><?= date("d/m/Y H:i:s", strtotime($pedido->data_recebimento)) ?></td>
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
                          <th colspan="2">Informações do Fornecedor</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th style="width:50%">Código:</th>
                          <td><?= $pedido->fornecedor->id ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">Razão Social:</th>
                          <td><?= $pedido->fornecedor->razao_social ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">E-mail:</th>
                          <td><?= $pedido->fornecedor->email ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">CNPJ.:</th>
                          <td><?= $pedido->fornecedor->cpf_cnpj ?></td>
                        </tr>
                        <tr>
                          <th style="width:50%">Telefone:</th>
                          <td><?= $pedido->fornecedor->telefone ?></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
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
                      <?= get_frete($pedido->frete) ?><br>
                      <?= "Valor: R$".number_format($pedido->valor_frete, 2, ",", ".") ?>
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
                            <!-- <td> //$item->produto_id ." / ". $item->name </td> -->
                            <td><?= $item->produto_id ?></td>
                            <td><?= $item->outro_codigo_produto ?></td>
                            <td><?= "R$" . number_format(($item->valor_unitario - $item->desconto), 2, ",", ".") ?></td>
                            <td><?= number_format($item->quantidade) ?></td>
                            <td><?= "R$" . number_format(($item->valor_unitario - $item->desconto), 2, ",", ".") ?></td>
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