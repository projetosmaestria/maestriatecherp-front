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
            <li class="breadcrumb-item active"><?= (!isset($venda)) ? 'Criar Nova Venda' : 'Editar Nova Venda' ?></li>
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
              <h3 class="card-title"><?= (!isset($venda)) ? 'Criando Nova Venda' : 'Editando Venda id '.$venda->id ?></h3>
            </div>
            <div class="card-body">
              <div id="stepperForm" class="bs-stepper">
                <input type="hidden" name="sale_id" id="sale_id" value="<?= (!isset($venda)) ? '' : $venda->id ?>">
                <input type="hidden" name="create" id="create" value="create">
                <div class="bs-stepper-header d-none d-sm-block d-sm-flex" role="tablist">
                  <?= $this->include('sales/steps/labels/create/1.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/2.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/3.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/4.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/5.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/6.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/7.php') ?>
                  <div class="line"></div>
                  <?= $this->include('sales/steps/labels/create/8.php') ?>
                </div>
                <div class="bs-stepper-content">
                  <?= $this->include('sales/steps/contents/create/1.php') ?>
                  <?= $this->include('sales/steps/contents/create/2.php') ?>
                  <?= $this->include('sales/steps/contents/create/3.php') ?>
                  <?= $this->include('sales/steps/contents/create/4.php') ?>
                  <?= $this->include('sales/steps/contents/create/5.php') ?>
                  <?= $this->include('sales/steps/contents/create/6.php') ?>
                  <?= $this->include('sales/steps/contents/create/7.php') ?>
                  <?= $this->include('sales/steps/contents/create/8.php') ?>
                </div>
              </div>
            </div>
            <!-- /.card-body -->
            <div class="overlay d-none">
              <i class="fas fa-2x fa-sync fa-spin"></i>
            </div>
          </div>
          <!-- /.card -->
        </div>
      </div>
    </div>
    <!-- /.container-fluid -->
  </div>
  <!-- /.container -->

   <div class="modal fade" id="modalAddProduct" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <form id="form-add_product" name="form-add_product">
          <div class="modal-header">
            <h5 class="modal-title">Produtos</h5>
            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div class="modal-body">
            <table id="datatable-add_product" class="table" style="cursor:pointer">
              <thead>
                <tr>
                  <th></th>
                  <th>Cód.</th>
                  <th>Referência</th>
                  <th>Descrição</th>
                  <th>Último Custo</th>
                </tr>
              </thead>
              <tbody>
              </tbody>
            </table>
          </div>
          <div class="modal-footer">
            <button type="submit" class="btn btn-dark">Adicionar</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modal-msg-error" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel2" aria-hidden="true">
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title"></h5>
          <button type="button" class="close" data-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
        </div>
      </div>
    </div>
  </div>
<?= $this->endSection() ?>