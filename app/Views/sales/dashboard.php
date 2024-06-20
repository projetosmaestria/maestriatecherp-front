<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
	<!-- Content Header (Page header) -->
    <div class="content-header">
      <div class="container-fluid">
        <div class="row mb-2">
          <div class="col-sm-6">
            <h1 class="m-0">Dashboard</h1>
          </div><!-- /.col -->
          <div class="col-sm-6">
            <ol class="breadcrumb float-sm-right">
              <li class="breadcrumb-item"><a href="#">Home</a></li>
              <li class="breadcrumb-item active">Dashboard</li>
            </ol>
          </div><!-- /.col -->
        </div><!-- /.row -->
      </div><!-- /.container-fluid -->
    </div>
    <!-- /.content-header -->

    <!-- Main content -->
    <div class="content">
      <div class="container-fluid">
        <input type="hidden" class="pagenum" value="1" />
        <input type="hidden" class="total-page" value="' . $pages . '" />
        <?php if(session()->get('user_data')['tipo'] == "T"): ?>
          <input type="hidden" id="tecnico_id" value="<?= session()->get('user_data')['id'] ?>">
          <div class="kanban-container">
            <div class="kanban-column kc-abertos">
              <h4>Orçamento <small>(aberto)</small></h4>
              <hr>
              <div class="content"></div>
              <div class="overlay text-center">
                <i class="fas fa-2x fa-sync fa-spin"></i>
              </div>
            </div>
            <div class="kanban-column kc-executar">
              <h4>À executar <small>(aprovado)</small></h4>
              <hr>
              <div class="content"></div>
              <div class="overlay text-center">
                <i class="fas fa-2x fa-sync fa-spin"></i>
              </div>
            </div>
          </div>
        <?php endif ?>
      </div>
      <!-- /.container-fluid -->
    </div>
    <!-- /.content -->
<?= $this->endSection() ?>