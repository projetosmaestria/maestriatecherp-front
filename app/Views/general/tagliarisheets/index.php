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
                        <li class="breadcrumb-item active">Listar Vendas</li>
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
                                        <button type="button" id="btn_upload" class="btn btn-default mr-2">Upload</button>
                                        <button type="button" id="btn_download" class="btn btn-default mr-2">Download</button>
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
                            <div id="subgrupos_inexistentes" class="alert alert-danger alert-dismissible fade show" style="display:none;">
                                <button type="button" class="close" data-dismiss="alert">&times;</button>
                                <p>Os seguintes subgrupos não foram encontrados:</p>
                                <div></div>
                            </div>

                            <table id="datatable" class="table table-striped">
                                <thead>
                                    <tr>
                                        <th>Mês</th>
                                        <th>Placa</th>
                                        <th>Subgrupo de produtos</th>
                                        <th>Proprietário</th>
                                        <th>Cidade</th>
                                        <th>Estado</th>
                                        <th>Situação</th>
                                        <th>Ações</th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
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

    
    <!-- Upload -->
    <div class="modal" id="modal_upload">
        <div class="modal-dialog">
            <div class="modal-content">
                <form action="/general/TagliariSheets/upload" method="post" enctype="multipart/form-data">

                <!-- Modal Header -->
                <div class="modal-header">
                    <h4 class="modal-title">Upload de planilha</h4>
                    <button type="button" class="close" data-dismiss="modal">&times;</button>
                </div>

                <!-- Modal body -->
                <div class="modal-body">
                    <div class="form-group">
                        <label for="planilha">Paniha XLS</label>
                        <input type="file" id="planilha" name="planilha" class="form-control" accept="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel">
                        <p id="planilha_erro" class="text-danger" style="display:none">O Selecione o arquivo</p>
                    </div>
                </div>

                <!-- Modal footer -->
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-success">Enviar</button>
                </div>

                </form>
            </div>
        </div>
    </div>
    
    <!-- Download -->
    <div class="modal" id="modal_download">
        <div class="modal-dialog">
            <div class="modal-content">

                <!-- Modal Header -->
                <div class="modal-header">
                    <h4 class="modal-title">Download de planilha</h4>
                    <button type="button" class="close" data-dismiss="modal">&times;</button>
                </div>

                <!-- Modal body -->
                <div class="modal-body">
                    <div class="form-group">
                        <label for="mes">Mês de emplacamento</label>
                        <select id="mes" class="form-control"></select>
                        <p id="mes_erro" class="text-danger" style="display:none">O Selecione o mês</p>
                    </div>
                </div>

                <!-- Modal footer -->
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-success" id="btn_download_enviar">Baixar</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Filtro -->
    <div class="modal" id="modalFiltroList">
        <div class="modal-dialog">
            <div class="modal-content">

                <!-- Modal Header -->
                <div class="modal-header">
                    <h4 class="modal-title">Filtro</h4>
                    <button type="button" class="close" data-dismiss="modal">&times;</button>
                </div>

                <!-- Modal body -->
                <div class="modal-body">
                    <div class="form-group">
                        <label for="microrregiao">Microrregião</label>
                        <select id="microrregiao" placeholder="Microrregião" class="form-control"></select>
                    </div>
                </div>

                <!-- Modal footer -->
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-success" id="btn_filter_microrregiao">Filtrar</button>
                </div>
            </div>
        </div>
    </div>



<?= $this->endSection() ?>