<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Centro de Custos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Centro de Custos</li>
            <li class="breadcrumb-item active"><?= (@$custo) ? 'Edição de Custo' : 'Novo Custo' ?></li>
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
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="card-header">
              <div class="mb-7">
                <div class="d-flex align-items-center justify-content-between flex-wrap">
                  <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                    <button type="button" class="btn btn-dark mr-2" onclick="getProdutos()">
                      <i class="fas fa-plus"></i> Adicionar Produto
                    </button>
                  </div>
                  <div class="d-flex align-items-center">
                    <a href="<?= base_url('/costs_center/download_planilha') ?>" class="btn btn-default mr-2"><i class="fas fa-download"></i> Download Planilha</a>
                    <form id="form-upload_planilha" action="<?= base_url('/costs_center/upload_planilha') ?>" method="post" enctype="multipart/form-data">
                      <div class="custom-file">
                        <input type="file" class="custom-file-input" id="planilha" name="planilha" accept="application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
                        <label class="custom-file-label" for="customFile"><i class="fas fa-upload"></i> Upload Planilha</label>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <div class="row">
                <div class="col-sm-6">
                  <div class="form-group has-error">
                    <label for="fornecedor">Fornecedor <span class="text-danger font-weight-bold">*</span></label>
                    <select id="fornecedor" name="fornecedor" class="form-control select2" data-placeholder="Selecione um fornecedor" required>
                      <option value="">Selecione um fornecedor</option>
                      <?php
                        foreach(session()->get('user_data')['fornecedores'] as $forn) {
                          echo '<option value="'.$forn->id.'"';
                          if(@$custo->fornecedor_id == $forn->id) {
                            echo ' selected';
                          }
                          echo '>'.$forn->razao_social.'</option>';
                        }
                      ?>
                    </select>
                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="form-group">
                    <label for="data_limite">Data Limite <span class="text-danger font-weight-bold">*</span></label>
                    <div class="input-group">
                      <div class="input-group-prepend">
                        <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                      </div>
                      <input type="text" id="data_limite" name="data_limite" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask value="<?= (@$custo) ? date("d/m/Y", strtotime($custo->data_limite)) : '' ?>">
                    </div>
                  </div>
                </div>
              </div>
              <div class="row">
                <div class="col-sm-12">
                  <div class="form-group">
                    <div class="form-check">
                      <input class="form-check-input" id="alterar_custo" type="radio" name="tipo_custo" value="alterar_custo">
                      <label class="form-check-label" for="alterar_custo">Alterar custo (R$)</label>
                    </div>
                    <div class="form-check">
                      <input class="form-check-input" id="reajustar_custo" type="radio" name="tipo_custo" value="reajustar_custo">
                      <label class="form-check-label" for="reajustar_custo">Reajustar custo (%)</label>
                    </div>
                  </div>
                </div>
              </div>
              <div class="row">
                <div class="col-sm-3">
                  <div class="input-group">
                    <input type="text" name="input-custo" class="form-control decimal" id="input-custo" placeholder="" disabled>
                    <span class="input-group-append">
                      <button type="button" class="btn btn-secondary" disabled id="btn-custo">Aplicar</button>
                    </span>
                  </div>
                </div>
              </div>

              <input type="hidden" name="id" id="id" value="<?= (@$custo) ? $custo->id : '' ?>">
              <table id="datatable-list_product" class="table table-striped">
                <thead>
                  <tr>
                    <th>Cód.</th>
                    <th>Referência</th>
                    <th>Descrição</th>
                    <th>Custo Base</th>
                    <th>Novo Custo</th>
                    <th>Variação</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <?php 
                    if(!empty(session()->getFlashdata('data'))) :
                      foreach(session()->getFlashdata('data') as $row) :
                        echo '<tr>
                          <td>'.$row[0].'</td>
                          <td>'.$row[1].'</td>
                          <td>'.$row[2].'</td>
                          <td>'.$row[3].'</td>
                          <td>'.$row[4].'</td>
                          <td>'.round(((float)$row[4] - (float)$row[3]) / (float)$row[3] * 100, 2).'%</td>
                          <td></td>
                        </tr>';
                      endforeach;
                    endif; 
                  ?>
                </tbody>
              </table>
            </div>
            <!-- /.card-body -->
            <div class="card-footer">
              <button class="btn btn-primary btn-next-form" onclick="saveCosts()"><i class="fas fa-save"></i> Salvar</button>
            </div>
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