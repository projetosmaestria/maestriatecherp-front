<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Parâm. da Empresa</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('dashboard') ?>">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('param/companies') ?>">Empresas</a></li>
                    <li class="breadcrumb-item active">Parâm. da Empresa</li>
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
                <div class="card card-primary card-outline card-outline-tabs shadow-sm">
                    <div class="card-header p-0 border-bottom-0">
                        <div class="p-3 pb-0">
                            <input type="hidden" id="id_empresa" value="<?= $id ?>">
                            <div id="empresa_header_info" class="text-muted small">
                                <span class="badge badge-light border mr-1 font-weight-bold">Empresa #<?= $id ?></span>
                            </div>
                        </div>
                        <ul class="nav nav-tabs mt-2" id="tabsParametros" role="tablist">
                            <li class="nav-item">
                                <a class="nav-link active" id="tab-saxweb-tab" data-toggle="pill" href="#tab-saxweb" role="tab" aria-controls="tab-saxweb" aria-selected="true">
                                    <i class="fas fa-globe mr-1"></i> Parâmetros Sax Web
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-aplicativo-tab" data-toggle="pill" href="#tab-aplicativo" role="tab" aria-controls="tab-aplicativo" aria-selected="false">
                                    <i class="fas fa-mobile-alt mr-1"></i> Parâmetros Aplicativo
                                </a>
                            </li>
                        </ul>
                    </div>
                    <div class="card-body">
                        <form id="formParametrosEmpresa">
                            <div class="tab-content" id="tabsParametrosContent">
                                
                                <!-- ABA 1: PARÂMETROS SAX WEB -->
                                <div class="tab-pane fade show active" id="tab-saxweb" role="tabpanel" aria-labelledby="tab-saxweb-tab">
                                    <div class="card card-outline card-secondary shadow-none border mb-4">
                                        <div class="card-header py-2 bg-light">
                                            <h6 class="font-weight-bold text-dark mb-0">
                                                <i class="fas fa-check-square mr-1 text-primary"></i> Campos de Formulários (Pedidos e Operações)
                                            </h6>
                                        </div>
                                        <div class="card-body">
                                            <div id="container_campos_saxweb">
                                                <div class="text-center py-4 text-muted">
                                                    <i class="fas fa-spinner fa-spin mr-1"></i> Carregando campos parametrizáveis...
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- ABA 2: PARÂMETROS APLICATIVO -->
                                <div class="tab-pane fade" id="tab-aplicativo" role="tabpanel" aria-labelledby="tab-aplicativo-tab">
                                    <div class="alert alert-light border d-flex align-items-center mb-4">
                                        <i class="fas fa-mobile-alt text-primary fa-2x mr-3"></i>
                                        <div>
                                            <h6 class="mb-1 font-weight-bold text-dark">Configurações de Operação no Aplicativo Coletor</h6>
                                            <p class="mb-0 text-muted small">
                                                Defina o fluxo e as validações exigidas dos operadores durante a separação de pedidos no aplicativo mobile.
                                            </p>
                                        </div>
                                    </div>

                                    <div class="row">
                                        <!-- Card: Separação às Cegas -->
                                        <div class="col-lg-6 col-12 mb-3">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-eye-slash text-warning mr-1"></i> Separação às Cegas
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Controle de Quantidade</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="separacao_cegas" name="separacao_cegas">
                                                            <label class="custom-control-label" for="separacao_cegas"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, o aplicativo <b>não exibe</b> a quantidade orçada/total dos produtos na tela. O operador visualiza apenas a quantidade que já foi conferida e bipada até o momento.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Permitir Encerrar com Itens Faltando -->
                                        <div class="col-lg-6 col-12 mb-3">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-clipboard-check text-info mr-1"></i> Permitir Encerrar Faltando Itens
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Validação de Encerramento</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="permitir_encerrar_pendente" name="permitir_encerrar_pendente">
                                                            <label class="custom-control-label" for="permitir_encerrar_pendente"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>desabilitado</b>, o operador <b>não poderá encerrar</b> a separação caso falte bipar qualquer produto ou quantidade orçada. Quando <b>habilitado</b>, o encerramento com divergências é permitido mediante confirmação.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Separação por Caixa/Carrinho -->
                                        <div class="col-lg-6 col-12 mb-3">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-box text-success mr-1"></i> Habilitar Separação por Caixa
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Vínculo de Logística</span>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="habilitar_separacao_caixa" name="habilitar_separacao_caixa" checked>
                                                            <label class="custom-control-label" for="habilitar_separacao_caixa"></label>
                                                        </div>
                                                    </div>
                                                    <p class="text-muted small mb-0">
                                                        Quando <b>habilitado</b>, exige a leitura do QR Code do caixa ou carrinho antes de iniciar a separação, vinculando o recipiente ao usuário logado e ao pedido com registro de histórico completo.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Nomenclatura de Caixa/Carrinho -->
                                        <div class="col-lg-6 col-12 mb-3">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <h6 class="font-weight-bold text-dark mb-1">
                                                        <i class="fas fa-tag text-primary mr-1"></i> Nomenclatura de Caixa (Carrinho)
                                                    </h6>
                                                    <span class="badge badge-light border text-muted mb-2">Personalização de Interface</span>
                                                    <div class="form-group mt-2 mb-1">
                                                        <input type="text" class="form-control" id="nomenclatura_caixa" name="nomenclatura_caixa" placeholder="Ex: Caixa, Carrinho, Gaiola" value="Caixa">
                                                    </div>
                                                    <small class="text-muted">
                                                        Termo exibido nos títulos, botões e mensagens do aplicativo mobile.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                    </div>
                                </div>

                            </div>
                        </form>
                    </div>
                    <div class="card-footer bg-white clearfix">
                        <a href="<?= base_url('param/companies') ?>" class="btn btn-default float-left">
                            <i class="fas fa-arrow-left mr-1"></i> Voltar
                        </a>
                        <button type="button" id="btnSalvarParametros" class="btn btn-primary px-4 font-weight-bold float-right">
                            <i class="fas fa-save mr-1"></i> Salvar Parâmetros
                        </button>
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
<!-- /.content -->

<?= $this->endSection() ?>
