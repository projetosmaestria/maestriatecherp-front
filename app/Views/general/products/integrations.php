<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Produtos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Produtos</li>
            <li class="breadcrumb-item active">Integrações</li>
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
            <form method="post">
              <input type="hidden" name="type" id="type" value="<?= $type ?>">
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
              <div class="card-body">
                <ul class="nav nav-tabs" role="tablist" id="tabFormIntegrations">
                  <?= $this->include('general/products/integrations/tabs/navs/wapstore.php') ?>
                </ul>
                <div class="tab-content" id="tabFormIntegrationsContent">
                  <?= $this->include('general/products/integrations/tabs/contents/wapstore.php') ?>
                </div>
              </div>
              <div class="card-footer">
                <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
              </div>
            </form>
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