<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Permissões de Acesso</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item"><a href="<?= base_url('general/collaborators') ?>">Colaboradores</a></li>
            <li class="breadcrumb-item active">Permissões</li>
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
            <div class="card-header">
              <h3 class="card-title">Colaborador: <span id="nome-colaborador">carregando...</span></h3>
            </div>
            <form id="form-permissoes">
              <input type="hidden" id="id" value="<?= $id ?>">
              <div class="card-body">
                <p class="text-muted">
                  Marque as permissões que este colaborador deve ter acesso. Cada linha indica o módulo, o recurso e o que a permissão libera no sistema.
                </p>
                <div class="table-responsive">
                  <table id="tabela-permissoes" class="table table-striped table-bordered">
                    <thead>
                      <tr>
                        <th>Módulo</th>
                        <th>Recurso</th>
                        <th>O que esta permissão libera</th>
                        <th class="text-center" style="width:110px">Conceder</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                  </table>
                </div>
              </div>
              <div class="card-footer">
                <button type="submit" class="btn btn-primary">Salvar</button>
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
  <!-- /.content -->

<?= $this->endSection() ?>
