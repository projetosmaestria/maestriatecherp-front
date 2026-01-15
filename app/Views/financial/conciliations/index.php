<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Conciliações</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Conciliações</li>
                        <li class="breadcrumb-item active">Lista Conciliações</li>
                    </ol>
                </div><!-- /.col -->
            </div><!-- /.row -->
        </div><!-- /.container-fluid -->
    </div>
    <!-- /.content-header -->
    
    <style>
        .table-container {
            position: relative;
            overflow: auto;
        }
        
        .table-container {
            padding: 0 !important;
        }
        
        #tabelaContas {
            margin-bottom: 0;
            border-collapse: separate;
            border-spacing: 0;
        }
        
        #tabelaContas thead {
            position: sticky;
            top: 0;
            z-index: 10;
            margin: 0;
            padding: 0;
        }

        #tabelaContas thead th {
            background-color: #f8f9fa;
            border-bottom: 2px solid #dee2e6;
            vertical-align: middle;
            font-weight: 600;
            border-top: 0;
            position: relative;
        }
        
        #tabelaContas {
            border-top: 0;
        }
        
        #tabelaContas tbody tr:first-child td {
            border-top: 0;
        }

        #tabelaContas thead tr {
            margin: 0;
            padding: 0;
        }
        
        #tabelaContas tbody td {
            vertical-align: middle;
        }
    </style>

    <!-- Main content -->
    <div class="content">
        <div class="container-fluid">
            <div class="row">
                <div class="col-12">
                    <div class="card">
                        <div class="card-header">
                            <div class="mb-3">
                                <div class="d-flex align-items-center justify-content-between flex-wrap">
                                    <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">                                        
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

                                    <div id="saldoAnteriorContainer" style="display: none;">
                                        <div class="d-flex align-items-center justify-content-end">
                                            <div class="saldo-info bg-light p-2 rounded border btn">
                                                <strong>Saldo Anterior:</strong>
                                                <span id="saldoAnteriorValor" class="ml-2 font-weight-bold text-primary">R$ 0,00</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="d-flex align-items-center buttons-grade">
                                        <!-- Campo para data de conciliação -->
                                        <div class="input-group mr-2" style="width: 180px;">
                                            <input type="date" id="dataConciliacao" class="form-control" placeholder="Data conciliação">
                                        </div>
                                         <!-- Botão de Conciliar/Desconciliar -->
                                        <button type="button" id="btnConciliar" class="btn btn-success mr-2" disabled>
                                            <i class="fas fa-check"></i> Conciliar
                                        </button>
                                        <button type="button" id="btnDesconciliar" class="btn btn-warning mr-2" style="display: none;" disabled>
                                            <i class="fas fa-times"></i> Desconciliar
                                        </button>
                                        
                                        <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                                            <i class="fas fa-filter"></i> Filtro (F8)
                                        </button>
                                    </div>
                                </div>
                            </div>
                            
                        </div>
                        <!-- /.card-header -->
                        <div class="card-body">
                            <div class="datatable-container" id="datatable-list-conciliations"></div>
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

<!-- Modal Filtro-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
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
                                        <label class="col-form-label">Data Conciliação Inicial</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="form-group col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data Conciliação Final</label>
                                        <div class="">
                                            <div class="input-group">
                                                <input type="date" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Conciliado?</label>
                                        <div class="">
                                            <select id="conciliado" name="conciliado" class="form-control">
                                                <option value="">Todos</option>
                                                <option value="S">Sim</option>
                                                <option value="N" selected>Não</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Origem</label>
                                        <div class="">
                                            <select id="origem" name="origem" class="form-control">
                                                <option value="todas" selected>Todas</option>
                                                <option value="R">Recebimento</option>
                                                <option value="P">Pagamento</option>
                                                <option value="">Lanc. Direto</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-4 col-lg-4">
                                        <label class="col-form-label">Tipo</label>
                                        <div class="">
                                            <select id="tipo" name="tipo" class="form-control">
                                                <option value="" selected>Todos</option>
                                                <option value="C">Entrada</option>
                                                <option value="R">Saída</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Contas</label>
                                        <div class="border p-0 rounded table-container" style="max-height: 300px;">
                                            <table id="tabelaContas" class="table table-sm table-hover mb-0">
                                                <thead class="thead-light">
                                                    <tr>
                                                        <th style="width: 30px;"></th>
                                                        <th>Filial</th>
                                                        <th>Código</th>
                                                        <th>Nome</th>
                                                        <th>Titular</th>
                                                        <th>Banco</th>
                                                        <th>Agência</th>
                                                        <th>Saldo Sistema</th>
                                                        <th>Saldo Conciliado</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <!-- As contas serão carregadas aqui  -->
                                                </tbody>
                                            </table>
                                            <input type="hidden" id="conta_id" name="conta_id" value="">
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
<?= $this->include('includes/modals/filters_list') ?>

<?= $this->section('columns_content') ?>
    <div class="row">
        <div class="form-group">
            <div class="form-check">
                <input id="codigo" class="form-check-input toggle-vis" type="checkbox" data-column="0" checked>
                <label for="codigo" class="form-check-label">Código</label>
            </div>
            <div class="form-check">
                <input id="documento" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
                <label for="documento" class="form-check-label">Documento</label>
            </div>
            <div class="form-check">
                <input id="lancamento" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
                <label for="lancamento" class="form-check-label">Lançamento</label>
            </div>
            <div class="form-check">
                <input id="conciliacao" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
                <label for="conciliacao" class="form-check-label">Conciliação</label>
            </div>
            <div class="form-check">
                <input id="plano_financeiro" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
                <label for="plano_financeiro" class="form-check-label">Plano Financeiro</label>
            </div>
            <div class="form-check">
                <input id="cliente" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
                <label for="cliente" class="form-check-label">Cliente</label>
            </div>
            <div class="form-check">
                <input id="origem" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
                <label for="origem" class="form-check-label">Origem</label>
            </div>
            <div class="form-check">
                <input id="entrada" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
                <label for="entrada" class="form-check-label">Entrada</label>
            </div>
            <div class="form-check">
                <input id="saida" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
                <label for="saida" class="form-check-label">Saída</label>
            </div>
            <div class="form-check">
                <input id="saldo" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
                <label for="saldo" class="form-check-label">Saldo</label>
            </div>
            <div class="form-check">
                <input id="centro_custo" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
                <label for="centro_custo" class="form-check-label">Centro de Custo</label>
            </div>
        </div>
    </div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->endSection() ?>