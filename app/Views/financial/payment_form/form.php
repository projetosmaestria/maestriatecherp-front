<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Forma de Pagamento</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Forma de Pagamento</li>
            <li class="breadcrumb-item active">Criar Forma de Pagamento</li>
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
                <div class="form-group">
                  <input type="checkbox" name="ativo" checked data-bootstrap-switch data-on-text="Ativo" data-off-text="Inativo" <?= ($method == "view") ? 'disabled' : '' ?>>
                </div>
                <div class="row">
                  <div class="col-sm-4">
                    <div class="form-group">
                      <div class="form-check">
                        <input class="form-check-input" id="acesso" type="checkbox" name="tipo" value="S" checked="">
                        <label class="form-check-label" for="acesso">Site</label>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <label for="descricao">Descrição<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="descricao" name="descricao" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="num_parcelas">Qtde. de parc.<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="num_parcelas" name="num_parcelas" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="dias_entrada">Dias Primeira Parc.<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="dias_entrada" name="dias_entrada" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="intervalo">Interv. Entre Parc.<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="intervalo" name="intervalo" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="prazo_medio">Prazo Médio<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="prazo_medio" name="prazo_medio" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="acrescimo">% de Acréscimo<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="acrescimo" name="acrescimo" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-2">
                    <div class="form-group">
                      <label for="desconto">% de Desconto<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="desconto" name="desconto" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                  <div class="col-sm-3">
                    <div class="form-group">
                      <label for="desc_maximo">% Máximo de Desconto Adic.<span class="text-danger font-weight-bold"></span></label>
                      <input type="text" class="form-control" id="desc_maximo" name="desc_maximo" value="" required <?= ($method == "view") ? 'disabled' : '' ?>>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <label for="endereco">Taxas de acordo com o Tipo de Pagamento/Recebimento: </label>
                    <div class="card">
                      <div class="card-body">
                        <table id="datatable" class="table table-striped" style="cursor:pointer">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Código</th>
                              <th>Nome</th>
                            </tr>
                          </thead>
                        </table>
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