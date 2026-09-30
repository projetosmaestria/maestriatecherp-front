<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Estilos para cards em dispositivos móveis */
    #cards-view .card {
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        border: 1px solid #e3e6f0;
        border-radius: 0.35rem;
        overflow: visible;
    }

    #cards-view .card-title {
        margin-bottom: 0;
        font-size: 1.1rem;
        color: white;
    }

    #cards-view .card-body {
        padding: 1rem 1.25rem;
    }

    #cards-view .card-body p {
        margin-bottom: 0.5rem;
        font-size: 0.9rem;
        color: #858796;
    }

    #cards-view .card-body p strong {
        color: #5a5c69;
    }

    /* Estilos para a paginação mobile */
    #mobile-pagination {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        justify-content: center;
        padding: 10px 0;
    }

    #mobile-pagination .paginate_button {
        padding: 5px 10px;
        border: 1px solid #dee2e6;
        border-radius: 4px;
        color: #007bff;
        text-decoration: none;
        transition: all 0.3s;
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 36px;
    }

    #mobile-pagination .paginate_button.current {
        background-color: #007bff;
        color: white;
        border-color: #007bff;
    }

    #mobile-pagination .paginate_button.disabled,
    #mobile-pagination .paginate_ellipsis {
        color: #6c757d;
        pointer-events: none;
        opacity: 0.7;
    }

    #mobile-pagination .paginate_button:not(.disabled):not(.current):hover {
        background-color: #f8f9fa;
        border-color: #007bff;
    }

    /* Estilo para as reticências */
    #mobile-pagination .paginate_ellipsis {
        padding: 5px 10px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    #cards-view .card-header {
        padding: 10px 15px;
        border-radius: 5px 5px 0 0;
        border-bottom: 1px solid #eee;
        font-weight: bold;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    /* Ajustes para telas muito pequenas */
    @media (max-width: 768px) {
        #cards-view .card-body .row>div {
            flex: 0 0 100%;
            max-width: 100%;
        }

        #mobile-pagination {
            gap: 3px;
        }

        #mobile-pagination .paginate_button {
            padding: 5px 8px;
            min-width: 32px;
            font-size: 0.9rem;
        }

        .buttons-grade {
            margin-top: 10px;
        }
    }

    /* Garantir que o dropdown abra sempre alinhado à direita (expandindo para a esquerda) abaixo do botão */
    #cards-view .card-footer {
        overflow: visible;
        position: relative;
    }

    #cards-view .btn-group,
    .table .btn-group {
        position: relative;
    }

    #cards-view .dropdown-menu,
    #cards-view .dropdown-menu-right,
    .table .dropdown-menu,
    .table .dropdown-menu-right {
        top: 100% !important;
        right: 0 !important;
        left: auto !important;
        transform: none !important;
    }
</style>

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
            <li class="breadcrumb-item active">Listar Produtos</li>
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
                    <th>Cód.</th>
                    <th>Referência</th>
                    <th>EAN</th>
                    <th>Descrição</th>
                    <th>Data Cadastro</th>
                    <th>Custo</th>
                    <th>Status</th>
                    <!-- <th>Estoque</th> -->
                    <th>Situação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody></tbody>
              </table>

              <!-- Cards View for Mobile -->
              <div id="cards-view" class="d-none">
                  <div class="row" id="cards-container">
                      <!-- Cards serão inseridos dinamicamente aqui -->
                  </div>
                  <div class="row mt-3">
                      <div class="col-12">
                          <div class="dataTables_paginate paging_simple_numbers" id="cards-pagination">
                              <!-- Paginação inserida dinamicamente -->
                          </div>
                      </div>
                  </div>
              </div>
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
                            <div class="alert alert-info py-2 px-3 mb-2 small">
                              <i class="fas fa-info-circle mr-1"></i> Busca por código, descrição, código de barras, código interno ou marca. Para busca exata, digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).
                            </div>
                            <label class="col-form-label">Buscar</label>
                            <div class="">
                              <input type="text" class="form-control" name="qtxt" value="" placeholder="Código, descrição, cód. barras, marca...">
                            </div>
                          </div>
                        </div>

                        <div class="row">
                          <div class="form-group validated col-sm-12 col-lg-6">
                            <label class="col-form-label">Status</label>
                            <div class="">
                              <select name="status" class="form-control">
                                <option value="">Todas</option>
                                <option value="1" selected>Ativo</option>
                                <option value="0">Inativo</option>
                              </select>
                            </div>
                          </div>
                          <div class="form-group validated col-sm-12 col-lg-6">
                            <label class="col-form-label">Marca</label>
                            <div class="">
                              <select name="marca" class="form-control">
                                <option value="">Todas</option>
                                <?php
                                  foreach(session()->get('user_data')['marcas'] as $marca) {
                                    echo '<option value="'.$marca->id.'"';
                                    echo '>'.$marca->descricao.'</option>';
                                  }
                                ?>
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

  <div class="modal fade" id="modal-estoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <input type="hidden" name="produto_id" id="produto_id" value="">
    <div class="modal-dialog modal-xl" role="document">
      <div class="modal-content">
        <div class="overlay d-none">
            <i class="fas fa-3x fa-sync fa-spin"></i>
        </div>
        <div class="modal-header">
          <h5 class="modal-title"></h5>
          <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div class="modal-body">
          <table id="datatable-dt_estoque" class="table">
            <thead>
              <tr>
                <th>Setor</th>
                <th>Atual</th>
                <th>Vendido</th>
                <th>Comprado</th>
                <th>Real</th>
                <th>Reservado</th>
              </tr>
            </thead>
            <tbody>
            </tbody>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
        </div>
      </div>
    </div>
  </div>

  <script src="/dist/js/pages/products.js" type="module"></script>
<?= $this->endSection() ?>