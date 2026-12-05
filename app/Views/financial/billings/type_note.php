<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
  <div class="container-fluid">
    <div class="row mb-2">
      <div class="col-sm-6">
        <h1 class="m-0">Notas Fiscais</h1>
      </div><!-- /.col -->
      <div class="col-sm-6">
        <ol class="breadcrumb float-sm-right">
          <li class="breadcrumb-item"><a href="#">Home</a></li>
          <li class="breadcrumb-item">Notas Fiscais</li>
          <li class="breadcrumb-item active">Seleção de Tipo de Nota</li>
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
      <div class="col-md-12">
        <div class="card card-default">
          <div class="card-header">
            <h3 class="card-title">Selecione um tipo de Nota</h3>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-lg-6 col-6">
                <?php /* Nota de saída: por enquanto só a partir do pedido (Vendas > Pedidos > Faturar, etapa 1 do faturamento
                   de saída); a nota de saída manual chega na etapa 2 e a tela vazia exit_note deixou de ser oferecida aqui */ ?>
                <a href="<?= base_url("general/sales") ?>" <?= has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03') ?>>
                  <div class="small-box bg-danger">
                    <div class="inner">
                      <h5>Nota de Saída</h5>
                      <p>Faturar um pedido de venda (Vendas &gt; Pedidos &gt; Faturar)</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-file-export"></i>
                    </div>
                    <div class="small-box-footer">
                      Ir para os pedidos <i class="fas fa-arrow-circle-right"></i>
                    </div>
                  </div>
                </a>
              </div>
              <div class="col-lg-6 col-6">
                <!-- small box -->
                <a href="<?= base_url("financial/billings/entry_note") ?>" <?= $bloqueio_nota_entrada ?? '' ?>>
                  <div class="small-box bg-primary">
                    <div class="inner">
                      <h5>Nota de Entrada</h5>
                      <p>Registrar nota fiscal de compra/entrada</p>
                    </div>
                    <div class="icon">
                      <i class="fas fa-file-import"></i>
                    </div>
                    <div class="small-box-footer">
                      Acessar <i class="fas fa-arrow-circle-right"></i>
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </div>
          <!-- /.card-body -->
        </div>
        <!-- /.card -->
      </div>
    </div>
  </div>
  <!-- /.container-fluid -->
</div>
<!-- /.container -->

<?= $this->endSection() ?>