<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Cadastros de Produtos Massivo</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Produtos</li>
            <li class="breadcrumb-item active">Listar Cadastros Produtos</li>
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
              <div class="mb-7">
                <div class="d-flex align-items-center justify-content-between flex-wrap">
                  <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                    <!-- <div class="input-group">
                      <div class="input-group-prepend">
                      <span class="input-group-text"><i class="fas fa-search text-muted"></i></span>
                      </div>
                      <input type="text" class="form-control" placeholder="Buscar..." id="datatable_search_query">
                    </div> -->
                  </div>
                  <div class="d-flex align-items-center">
                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                      <i class="fas fa-filter"></i> Filtro (F8)
                    </button>
                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalTypePlanilha"><i class="fas fa-download"></i> Download Planilha</button>
                    <form id="form-upload_planilha" action="<?= base_url('/products/upload_planilha') ?>" method="post" enctype="multipart/form-data">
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
              <table id="" class="table table-striped">
                <thead>
                  <tr>
                    <th>Cód.</th>
                    <th>Referência</th>
                    <th>Descrição</th>
                    <th>Data Cadastro</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                
                </tbody>
              </table>
            </div>
            <!-- /.card-body -->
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

  <!-- Modal-->
  <div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
      <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
          <div class="modal-content">
              <div class="modal-header">
                  <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                  <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                      <i aria-hidden="true" class="ki ki-close"></i>
                  </button>
              </div>
              <div class="modal-body" style="height: 300px;">

                <div class="row">
                  <div class="col-xl-12">
                    <div class="kt-section kt-section--first">
                      <div class="kt-section__body">
                        
                        <div class="row">
                          <div class="form-group validated col-sm-12 col-lg-12">
                            <label class="col-form-label">Buscar</label>
                            <div class="">
                              <input type="text" class="form-control" name="qtxt" value="">
                            </div>
                          </div>
                        </div>

                        <div class="row">

                          <div class="form-group col-sm-12 col-lg-6">
                            <label class="col-form-label">Data Inicial</label>
                            <div class="">
                              <div class="input-group">
                                <div class="input-group-prepend">
                                  <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                </div>
                                <input type="text" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                              </div>
                            </div>
                          </div>

                          <div class="form-group col-sm-12 col-lg-6">
                            <label class="col-form-label">Data Final</label>
                            <div class="">
                              <div class="input-group">
                                <div class="input-group-prepend">
                                  <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                </div>
                                <input type="text" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                              </div>
                            </div>
                          </div>                    

                        </div>
                        
                      </div>

                    </div>
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                  <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
                  <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
              </div>
          </div>
      </div>
  </div>

  <!-- Modal-->
  <div class="modal fade" id="modalTypePlanilha" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
      <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
          <div class="modal-content">
            <form id="form-mass_product" action="<?= base_url('products/download_planilha') ?>" method="post">
              <div class="overlay">
                <i class="fas fa-3x fa-sync fa-spin"></i>
              </div>
              <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Tipo da Planilha</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close" data-bs-dismiss="modal">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body" style="height: 300px;">
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <label for="categoria">Categoria <span class="text-danger font-weight-bold">*</span></label>
                      <select id="categoria" name="categoria" class="form-control" required="" disabled>
                        <option value="">Selecione a categoria</option>
                      </select>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <label for="grupo">Grupo <span class="text-danger font-weight-bold">*</span></label>
                      <select id="grupo" name="grupo" class="form-control" required="" disabled>
                        <option value="">Selecione o grupo</option>
                      </select>
                      <div class="invalid-feedback">Por favor preencha o campo!</div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-sm-12">
                    <div class="form-group">
                      <label for="subgrupo">Subgrupo</label>
                      <select id="subgrupo" name="subgrupo" class="form-control" disabled>
                        <option value="">Selecione o subgrupo</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                  <button type="submit" id="btnBaixar" class="btn btn-primary font-weight-bold">Baixar</button>
              </div>
            </form>
          </div>
      </div>
  </div>
<?= $this->endSection() ?>