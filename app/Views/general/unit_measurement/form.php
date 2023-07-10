<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Unidade de Medida</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Unidade de Medida</li>
            <li class="breadcrumb-item active">Criar Unidade de Medida</li>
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
            <?php if($method == "create" || $method == "edit"): ?>
              <form method="post">
            <?php endif ?>
            <?php if($method == "view" || $method == "edit"): ?>
              <input type="hidden" name="id" id="id" value="<?= $id ?>">
            <?php endif ?>
              <div class="card-body">
                <div class="row">
                  <div class="col-2">
                    <div class="form-group">
                      <label for="sigla">Sigla <span class="text-danger font-weight-bold"></span></label>
                      <input type="sigla" class="form-control" name="sigla" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-6">  
                    <div class="form-group">
                      <label for="descricao">Descrição <span class="text-danger font-weight-bold"></span></label>
                      <input type="descricao" class="form-control" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-4">  
                    <div class="form-group">
                      <label for="tipo_medida">Tipo de Medida <span class="text-danger font-weight-bold"></span></label>
                      <select id="tipo_medida" name="tipo_medida" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                        <option value="">SELECIONE</option>
                        <option value="PESO BRUTO">PESO BRUTO</option>
                        <option value="PESO DECLARADO">PESO DECLARADO</option>
                        <option value="PESO CUBADO">PESO CUBADO</option>
                        <option value="PESO AFORADO">PESO AFORADO</option>
                        <option value="PESO AFERIDO">PESO AFERIDO</option>
                        <option value="PESO BASE DE CÁCULO">PESO BASE DE CÁLCULO</option>
                        <option value="LITRAGEM">LITRAGEM</option>
                        <option value="CAIXAS">CAIXAS</option>
                        <option value="METRO QUADRADP">METRO QUADRADO</option>
                        <option value="METRO CUBICO">METRO CUBICO</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-8">
                    <div class="col-sm-4">
                          <div class="form-group">
                            <div class="form-check">
                              <input class="form-check-input" type="checkbox" id="disable_unit_tribut" required <?= ($method == "view") ? 'disabled' : '' ?>>
                              <label class="form-check-label">Unidade Tributária</label>
                            </div>
                          </div>
                        </div>
                    <div class="card">
                      <div class="card-body">
                        <div class="row">
                          <div class="col-2">
                          <div class="form-group">
                            <label for="sigla_unidade_tributaria">Sigla <span class="text-danger font-weight-bold"></span></label>
                            <input type="sigla_unidade_tributaria" class="form-control disable_unit_tribut" name="sigla_unidade_tributaria" value=""  disabled>
                          </div>
                        </div>
                        <div class="col-10">  
                          <div class="form-group">
                            <label for="descricao_unidade_tributaria">Descrição <span class="text-danger font-weight-bold"></span></label>
                            <input type="descricao_unidade_tributaria" class="form-control disable_unit_tribut" name="descricao_unidade_tributaria" value=""  disabled>
                          </div>
                        </div>
                        </div>
                      </div>
                    </div>
                  </div>  
                </div>    
              </div>
              <div class="card-footer">
                <?php if($method == "create" || $method == "edit"): ?>
                  <button type="submit" class="btn btn-primary btnSave">Salvar</button>
                <?php endif ?>
                <a href="javascript:window.history.go(-1);" class="btn btn-default">Voltar</a>
              </div>
            <?php if($method == "create" || $method == "edit"): ?>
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