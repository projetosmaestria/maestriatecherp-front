<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
  <div class="content-header">
    <div class="container-fluid">
      <div class="row mb-2">
        <div class="col-sm-6">
          <h1 class="m-0">Grupos</h1>
        </div><!-- /.col -->
        <div class="col-sm-6">
          <ol class="breadcrumb float-sm-right">
            <li class="breadcrumb-item"><a href="#">Home</a></li>
            <li class="breadcrumb-item">Grupos</li>
            <li class="breadcrumb-item active">Listar Grupos</li>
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
                    <a href="<?= base_url('groups/create') ?>" class="btn btn-default mr-2">
                      <i class="fas fa-plus"></i> Novo
                    </a>
                    <div class="btn-group">
                      <button type="button" class="btn btn-default">Outras Opções</button>
                      <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                        <span class="sr-only">Toggle Dropdown</span>
                      </button>
                      <div class="dropdown-menu" role="menu" style="">
                        <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                      </div>
                    </div>
                  </div>
                  <div class="d-flex align-items-center buttons-grade">
                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                      <i class="fas fa-filter"></i> Filtro (F8)
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <!-- /.card-header -->
            <div class="card-body">
              <table id="datatable" class="table table-striped">
                <thead>
                  <tr>
                    <th></th>
                    <th>Cód.</th>
                    <th>Nome</th>
                    <th>Ativo</th>
                    <th>Data Cadastro</th>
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
                          <div class="form-group validated col-sm-12 col-lg-12">
                            <label class="col-form-label">Ativo</label>
                            <div class="">
                              <select name="ativo" class="form-control">
                                <option value="">Todas</option>
                                <option value="S" selected>Sim</option>
                                <option value="N">Não</option>
                              </select>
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
  <div class="modal fade" id="modalColumns" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
      <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
          <div class="modal-content">
              <div class="modal-header">
                  <h5 class="modal-title" id="exampleModalLabel">Colunas</h5>
                  <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                      <i aria-hidden="true" class="ki ki-close"></i>
                  </button>
              </div>
              <div class="modal-body">

                <div class="row">
                  <div class="col-xl-12">
                    <div class="kt-section kt-section--first">
                      <div class="kt-section__body">
                        
                        <div class="row">
                          <div class="form-group">
                            <div class="form-check">
                              <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="0" checked>
                              <label for="codigo" class="form-check-label">Código</label>
                            </div>
                            <div class="form-check">
                              <input id="nome" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
                              <label for="nome" class="form-check-label">Nome</label>
                            </div>
                            <div class="form-check">
                              <input id="ativo" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                              <label for="ativo" class="form-check-label">Ativo</label>
                            </div>
                            <div class="form-check">
                              <input id="data_cadastro" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                              <label for="data_cadastro" class="form-check-label">Data Cadastro</label>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-primary font-weight-bold" data-dismiss="modal">Fechar</button>
                </div>
              </div>
          </div>
      </div>
  </div>

<?= $this->endSection() ?>