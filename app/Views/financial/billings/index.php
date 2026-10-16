<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .nao-transmitida {
        background-color: inherit;
        /* Sem cor */
    }

    .transmitida {
        background-color: #4FD8E6;
        /* Azul Ciano */
    }

    .rejeitada {
        background-color: #B0B0B0;
        /* Cinza */
    }

    .pendente {
        background-color: #FFEB3B;
        /* Amarelo */
    }

    .autorizada {
        background-color: #66BB6A;
        /* Verde */
    }

    .denegada {
        background-color: #8E4A5F;
        /* Vinho */
    }

    .cancelada {
        background-color: #FF8A80;
        /* Vermelha */
    }

    .legenda-status {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        margin: 0 15px;
    }

    .legenda-item {
        display: flex;
        align-items: center;
        margin-right: 10px;
        font-size: 12px;
    }

    .legenda-cor {
        width: 15px;
        height: 15px;
        border-radius: 3px;
        margin-right: 5px;
        border: 1px solid #ddd;
    }

    /* mobile */

    .cards-container {
        display: none;
    }

    .card-item {
        border: 1px solid #ddd;
        border-radius: 5px;
        margin-bottom: 15px;
        background-color: #fff;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .card-item-header {
        padding: 10px 15px;
        border-radius: 5px 5px 0 0;
        border-bottom: 1px solid #eee;
        font-weight: bold;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .card-item-body {
        padding: 15px;
    }

    .card-item-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;
        border-bottom: 1px dotted #eee;
        padding-bottom: 8px;
    }

    .card-item-label {
        font-weight: bold;
        color: #555;
        flex: 1;
    }

    .card-item-value {
        flex: 2;
        text-align: right;
    }

    .card-item-actions {
        padding: 10px 15px;
        border-top: 1px solid #eee;
        text-align: right;
    }

    /* Para dispositivos móveis */
    @media (max-width: 768px) {
        .table-container {
            display: none;
        }

        .cards-container {
            display: block;
        }

        /* Ajustes no filtro para mobile */
        .modal-lg {
            margin: 10px;
            width: calc(100% - 20px);
        }

        .legenda-status {
            justify-content: flex-start;
            margin: 10px 0;
        }
    }

    /* Estilos para mobile */
    @media (max-width: 767px) {
        .card {
            border-radius: 0.5rem;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }

        .card-header {
            padding: 0.75rem 1rem;
        }

        .card-body {
            padding: 1rem;
        }

        .card-footer {
            padding: 0.75rem 1rem;
            background: #f8f9fa;
        }

        .card-footer .btn {
            padding: 0.25rem 0.5rem;
            font-size: 0.8rem;
        }

        #mobile-pagination {
            display: flex;
            gap: 0.5rem;
            flex-wrap: wrap;
            justify-content: center;
            padding: 10px 0;
        }

        #mobile-pagination a.paginate_button {
            padding: 0.25rem 0.5rem;
            border: 1px solid #dee2e6;
            border-radius: 0.25rem;
            color: #007bff;
            text-decoration: none;
            transition: all 0.3s;
        }

        #mobile-pagination a.paginate_button.current {
            background: #007bff;
            color: white;
            border-color: #007bff;
        }

        #mobile-pagination a.paginate_button.disabled,
        #mobile-pagination span.paginate_ellipsis {
            color: #6c757d;
            pointer-events: none;
            opacity: 0.7;
        }

        /* Melhorar legibilidade em mobile */
        body {
            font-size: 14px;
        }

        .card-body p {
            margin-bottom: 0.5rem;
        }

        .card-body small {
            font-size: 0.75rem;
            color: #6c757d;
        }

        .filtro {
            margin-top: 10px;
        }
    }

    /* Estilos gerais para a paginação (também aplicável a desktop se necessário) */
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
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Gerenciador de Faturamentos</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Status</li>
                    <li class="breadcrumb-item active">Listar Status</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <?= !empty(session()->getFlashdata('msg')) ? session()->getFlashdata('msg') : '' ?>
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center flex-wrap mr-1 mb-sm-1">
                                    <a href="<?= base_url('financial/billings/type_note') ?>" class="btn btn-default mr-2">
                                        <i class="fas fa-plus"></i> Novo
                                    </a>
                                    <div class="btn-group">
                                        <button type="button" class="btn btn-default">Outras Opções</button>
                                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" data-boundary="window" aria-expanded="false">
                                            <span class="sr-only">Toggle Dropdown</span>
                                        </button>
                                        <div class="dropdown-menu dropdown-menu-right" role="menu" style="">
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalColumns">Colunas</button>
                                            <button type="button" class="dropdown-item" data-toggle="modal" data-target="#modalDelete">Remover</button>
                                        </div>
                                    </div>
                                </div>

                                <!-- Legenda dos Status -->
                                <div class="legenda-status">
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style=" background-color: inherit;"></span>
                                        <span>Não Transmitida</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #A7F0F7;"></span>
                                        <span>Transmitida Aguardando Receita</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #D3D3D3;"></span>
                                        <span>Rejeitada</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #FFFFCC;"></span>
                                        <span>Pendente</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #C8E6C9;"></span>
                                        <span>Autorizada</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #9E6D79;"></span>
                                        <span>Denegada</span>
                                    </div>
                                    <div class="legenda-item">
                                        <span class="legenda-cor" style="background-color: #FFCDD2;"></span>
                                        <span>Cancelada</span>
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
                        <div class="datatable-container" id="datatable-list-faturamentos"></div>
                        <div class="cards-container" id="cards-list-faturamentos"></div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
</div>

<!-- Modal-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document" style="max-width: 800px;">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <i aria-hidden="true" class="ki ki-close"></i>
                </button>
            </div>
            <div class="modal-body" style="min-height: 400px; padding: 20px;">
                <div class="row">
                    <div class="col-xl-12">
                        <div class="kt-section kt-section--first">
                            <div class="kt-section__body">
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Filial</label>
                                        <div class="">
                                            <select name="filial" class="form-control">
                                                <option value="">Todas</option>
                                                <option value=""></option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Série</label>
                                        <div class="">
                                            <select name="serie" class="form-control">
                                                <option value="">Todas</option>
                                                <option value=""></option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Cliente/Fornecedor</label>
                                        <div class="">
                                            <input type="text" class="form-control" name="cli_for" value="" placeholder="Código ou nome">
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Situação da Nota</label>
                                        <div class="">
                                            <select name="situacao_nfe" class="form-control">
                                                <option value="">Todas</option>
                                                <option value="N">Não Transmitida</option>
                                                <option value="T">Transmitida</option>
                                                <option value="R">Rejeitada</option>
                                                <option value="P">Pendente</option>
                                                <option value="A">Autorizada</option>
                                                <option value="D">Denegada</option>
                                                <option value="C">Cancelada</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data de</label>
                                        <div class="">
                                            <input type="date" class="form-control" name="data_inicial" value="">
                                        </div>
                                    </div>
                                    <div class="form-group validated col-sm-12 col-lg-6">
                                        <label class="col-form-label">Data até</label>
                                        <div class="">
                                            <input type="date" class="form-control" name="data_final" value="">
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="form-group validated col-sm-12 col-lg-12">
                                        <label class="col-form-label">Buscar</label>
                                        <div class="">
                                            <input type="text" class="form-control" name="qtxt" value="" placeholder="Busca geral">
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

<script>
    document.addEventListener("DOMContentLoaded", function () {
        // Garante que todos os dropdowns abram para a esquerda sem ultrapassar a tela
        $(document).on("show.bs.dropdown", function (e) {
            var $dropdown = $(e.target);
            var $menu = $dropdown.find(".dropdown-menu");
            var $toggle = $dropdown.find('[data-toggle="dropdown"]');
            $menu.addClass("dropdown-menu-right");
            if (!$toggle.attr("data-boundary")) {
                $toggle.attr("data-boundary", "window");
            }
        });
    });
</script>

<?= $this->section('columns_content') ?>
<div class="row">
    <div class="form-group">
        <div class="form-check">
            <input id="filial" class="form-check-input toggle-vis" type="checkbox" data-column="1" checked>
            <label for="filial" class="form-check-label">Filial</label>
        </div>
        <div class="form-check">
            <input id="serie" class="form-check-input toggle-vis" type="checkbox" data-column="2" checked>
            <label for="serie" class="form-check-label">Série</label>
        </div>
        <div class="form-check">
            <input id="faturamento" class="form-check-input toggle-vis" type="checkbox" data-column="3" checked>
            <label for="faturamento" class="form-check-label">Faturamento</label>
        </div>
        <div class="form-check">
            <input id="dt_entrada_saida" class="form-check-input toggle-vis" type="checkbox" data-column="4" checked>
            <label for="dt_entrada_saida" class="form-check-label">Entr./Saída</label>
        </div>
        <div class="form-check">
            <input id="cli_for" class="form-check-input toggle-vis" type="checkbox" data-column="5" checked>
            <label for="cli_for" class="form-check-label">Cliente/Fornecedor</label>
        </div>
        <div class="form-check">
            <input id="produtos" class="form-check-input toggle-vis" type="checkbox" data-column="6" checked>
            <label for="produtos" class="form-check-label">Produtos</label>
        </div>
        <div class="form-check">
            <input id="servicos" class="form-check-input toggle-vis" type="checkbox" data-column="7" checked>
            <label for="servicos" class="form-check-label">Serviços</label>
        </div>
        <div class="form-check">
            <input id="desc_prod" class="form-check-input toggle-vis" type="checkbox" data-column="8" checked>
            <label for="desc_prod" class="form-check-label">Desc. de Prod.</label>
        </div>
        <div class="form-check">
            <input id="desc_serv" class="form-check-input toggle-vis" type="checkbox" data-column="9" checked>
            <label for="desc_serv" class="form-check-label">Desc. de Serv.</label>
        </div>
        <div class="form-check">
            <input id="total" class="form-check-input toggle-vis" type="checkbox" data-column="10" checked>
            <label for="total" class="form-check-label">Total</label>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/columns') ?>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p>Deseja realmente remover o(s) item(ns) selecionado(s)?</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->include('includes/modals/transmitir') ?>

<?= $this->endSection() ?>