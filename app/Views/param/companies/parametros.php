<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<link rel="stylesheet" href="<?= base_url('plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css') ?>">
<script src="<?= base_url('plugins/select2/js/select2.full.min.js') ?>"></script>
<style>
    .select2-container--bootstrap4 .select2-selection--single {
        height: calc(2.25rem + 2px) !important;
    }
    .select2-container--bootstrap4 .select2-selection--single .select2-selection__rendered {
        line-height: 2.25rem !important;
    }
</style>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6 d-flex align-items-center" style="gap:.75rem">
                <h1 class="m-0">Parâmetros da empresa</h1>
                <?= botao_ajuda('saxweb-parametros-da-empresa', 'os parâmetros da empresa') ?>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('dashboard') ?>">Home</a></li>
                    <li class="breadcrumb-item"><a href="<?= base_url('param/companies') ?>">Empresas</a></li>
                    <li class="breadcrumb-item active">Parâmetros da empresa</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content tela" <?= bloqueio_permissao('315.03', 'data-aviso-empresa') ?>>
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
                                <a class="nav-link active" id="tab-regras-tab" data-toggle="pill" href="#tab-regras" role="tab" aria-controls="tab-regras" aria-selected="true">
                                    <i class="fas fa-sliders-h mr-1"></i> Regras das telas
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-saxweb-tab" data-toggle="pill" href="#tab-saxweb" role="tab" aria-controls="tab-saxweb" aria-selected="false">
                                    <i class="fas fa-globe mr-1"></i> Parâmetros Sax Web
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-aplicativo-tab" data-toggle="pill" href="#tab-aplicativo" role="tab" aria-controls="tab-aplicativo" aria-selected="false">
                                    <i class="fas fa-mobile-alt mr-1"></i> Parâmetros Aplicativo
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" id="tab-integracoes-tab" data-toggle="pill" href="#tab-integracoes" role="tab" aria-controls="tab-integracoes" aria-selected="false">
                                    <i class="fas fa-plug mr-1"></i> Integrações
                                </a>
                            </li>
                        </ul>
                    </div>
                    <div class="card-body">
                        <form id="formParametrosEmpresa">
                            <div class="tab-content" id="tabsParametrosContent">
                                
                                <!-- ABA: REGRAS DAS TELAS (parâmetros por empresa do desktop, os mesmos de Empresa > Parâmetros) -->
                                <div class="tab-pane fade show active" id="tab-regras" role="tabpanel" aria-labelledby="tab-regras-tab">
                                    <p class="ajuda mt-0">Os mesmos parâmetros por empresa do SAX desktop (Empresa &gt; Parâmetros): alterar aqui vale também lá. Valem para esta empresa; no SAX Web vale a empresa do CNPJ usado no login. Os parâmetros que valem para todas as empresas ficam em <a href="<?= base_url('param/parameters') ?>">Parâmetros do sistema</a>. Alterar exige Empresas &gt; Alterar (315.03).</p>
                                    <div class="campo-busca-icone mb-3">
                                        <i class="fas fa-search" aria-hidden="true"></i>
                                        <input type="search" id="busca_regra" class="form-control" autocomplete="off" placeholder="Buscar parâmetro (ex.: crédito, centro de custo, casas decimais)" aria-label="Buscar parâmetro">
                                    </div>
                                    <p class="ajuda" id="regras_empresa_login"></p>
                                    <p class="text-muted d-none" id="regras_busca_vazia">Nenhum parâmetro encontrado com essa busca.</p>
                                    <div id="regras_assuntos"><p class="text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando…</p></div>
                                </div>

                                <!-- ABA 1: PARÂMETROS SAX WEB -->
                                <div class="tab-pane fade" id="tab-saxweb" role="tabpanel" aria-labelledby="tab-saxweb-tab">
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

                                <!-- ABA 3: INTEGRAÇÕES -->
                                <div class="tab-pane fade" id="tab-integracoes" role="tabpanel" aria-labelledby="tab-integracoes-tab">
                                    <!-- Card: Conciliadora (XKEY Conciliação) — salvo à parte, pelo botão do próprio card -->
                                    <div class="card border shadow-none mb-3" id="card_conciliadora">
                                        <div class="card-header bg-light py-2">
                                            <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                                                <h6 class="font-weight-bold text-dark mb-0">
                                                    <i class="fas fa-credit-card text-primary mr-1"></i> Conciliadora (cartões)
                                                </h6>
                                                <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
                                                    <span id="conciliadora_estado"></span>
                                                    <?= botao_ajuda('saxweb-integracao-conciliadora', 'a integração com a Conciliadora') ?>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="card-body">
                                            <p class="text-muted small mb-2">
                                                Liga a empresa à Conciliadora para conferir e conciliar os recebimentos de cartão. Esta configuração é gravada pelo botão <b>Salvar integração</b> deste quadro (o botão do rodapé salva só os demais parâmetros).
                                                O envio das vendas de cartão à Conciliadora continua sendo feito pelo SAX desktop.
                                            </p>
                                            <p class="text-muted small mb-3" id="conciliadora_ultima"></p>

                                            <div class="d-flex justify-content-between align-items-start mb-3" style="gap:1rem">
                                                <div>
                                                    <label class="font-weight-bold text-dark mb-1" for="conciliadora_ativo">Integração ativa</label>
                                                    <p class="text-muted small mb-0">Desligada, a empresa não aparece na conciliação de cartões.</p>
                                                </div>
                                                <div class="custom-control custom-switch custom-switch-lg">
                                                    <input type="checkbox" class="custom-control-input campo-conciliadora" id="conciliadora_ativo">
                                                    <label class="custom-control-label" for="conciliadora_ativo"></label>
                                                </div>
                                            </div>

                                            <h6 class="font-weight-bold small text-muted mb-2">Conexão</h6>
                                            <div class="row">
                                                <div class="col-lg-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_url">URL da API</label>
                                                    <input type="url" class="form-control campo-conciliadora" id="conciliadora_url" maxlength="255" autocomplete="off">
                                                    <small class="text-muted">Padrão: <span id="conciliadora_url_padrao">https://api.conciliadora.com.br/api</span></small>
                                                </div>
                                                <div class="col-lg-3 col-sm-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_token">Token</label>
                                                    <input type="password" class="form-control campo-conciliadora" id="conciliadora_token" maxlength="255" autocomplete="new-password">
                                                    <small class="text-muted" id="conciliadora_token_ajuda"></small>
                                                </div>
                                                <div class="col-lg-3 col-sm-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_senha">Senha do envio de vendas</label>
                                                    <input type="password" class="form-control campo-conciliadora" id="conciliadora_senha" maxlength="255" autocomplete="new-password">
                                                    <small class="text-muted" id="conciliadora_senha_ajuda"></small>
                                                </div>
                                            </div>

                                            <h6 class="font-weight-bold small text-muted mb-2">Identificação na Conciliadora</h6>
                                            <div class="row">
                                                <div class="col-lg-3 col-sm-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_id_empresa">ID da empresa (RefoId)</label>
                                                    <input type="text" class="form-control campo-conciliadora" id="conciliadora_id_empresa" inputmode="numeric" maxlength="20" autocomplete="off">
                                                </div>
                                                <div class="col-lg-5 col-sm-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_estabelecimento">Estabelecimento <small class="text-muted">(opcional)</small></label>
                                                    <input type="text" class="form-control campo-conciliadora" id="conciliadora_estabelecimento" maxlength="255" autocomplete="off">
                                                    <small class="text-muted">Como aparece na Conciliadora. Vazio, consulta todos os estabelecimentos do ID.</small>
                                                </div>
                                                <div class="col-lg-4 col-sm-6 col-12 form-group">
                                                    <label class="small font-weight-bold" for="conciliadora_valor_margem">Margem de diferença aceita (R$)</label>
                                                    <input type="text" class="form-control campo-conciliadora" id="conciliadora_valor_margem" inputmode="decimal" maxlength="15" autocomplete="off">
                                                    <small class="text-muted">Diferença de valor até a qual o lançamento do SAX é considerado igual ao da Conciliadora.</small>
                                                </div>
                                            </div>

                                            <a class="small font-weight-bold d-inline-block mb-2" data-toggle="collapse" href="#conciliadora_secao_pix" role="button" aria-expanded="false" aria-controls="conciliadora_secao_pix">
                                                <i class="fas fa-angle-down mr-1"></i> PIX (opcional)
                                            </a>
                                            <div class="collapse" id="conciliadora_secao_pix">
                                                <p class="text-muted small mb-2">Preencha os dois quando os recebimentos PIX ficam em outro cadastro na Conciliadora.</p>
                                                <div class="row">
                                                    <div class="col-lg-3 col-sm-6 col-12 form-group">
                                                        <label class="small font-weight-bold" for="conciliadora_id_empresa_pix">ID da empresa PIX</label>
                                                        <input type="text" class="form-control campo-conciliadora" id="conciliadora_id_empresa_pix" inputmode="numeric" maxlength="20" autocomplete="off">
                                                    </div>
                                                    <div class="col-lg-5 col-sm-6 col-12 form-group">
                                                        <label class="small font-weight-bold" for="conciliadora_estabelecimento_pix">Estabelecimento PIX</label>
                                                        <input type="text" class="form-control campo-conciliadora" id="conciliadora_estabelecimento_pix" maxlength="255" autocomplete="off">
                                                    </div>
                                                </div>
                                            </div>

                                            <p class="text-muted small mb-2 d-none" id="conciliadora_automatica"></p>

                                            <div class="alert small py-2 d-none" id="conciliadora_resultado_teste" role="status" aria-live="polite"></div>

                                            <div class="d-flex flex-wrap justify-content-end mb-3" style="gap:.5rem">
                                                <button type="button" class="btn btn-outline-primary" id="btn_conciliadora_testar" <?= bloqueio_permissao('315.03') ?>>
                                                    <i class="fas fa-plug mr-1"></i> Testar conexão
                                                </button>
                                                <button type="button" class="btn btn-primary" id="btn_conciliadora_salvar" <?= bloqueio_permissao('315.03') ?>>
                                                    <i class="fas fa-save mr-1"></i> Salvar integração
                                                </button>
                                            </div>

                                            <div class="border rounded p-3" id="conciliadora_prontidao">
                                                <h6 class="font-weight-bold mb-2" id="conciliadora_prontidao_titulo">O que falta configurar</h6>
                                                <ul class="small mb-0 pl-3" id="conciliadora_pendencias"><li class="text-muted">Carregando...</li></ul>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- ABA 2: PARÂMETROS APLICATIVO -->
                                <div class="tab-pane fade" id="tab-aplicativo" role="tabpanel" aria-labelledby="tab-aplicativo-tab">
                                    
                                    <!-- BARRA DE BUSCA DE PARÂMETROS DO APLICATIVO -->
                                    <div class="card card-outline card-primary shadow-none border mb-3">
                                        <div class="card-body py-2 px-3">
                                            <div class="row align-items-center">
                                                <div class="col-md-7 col-12 mb-2 mb-md-0">
                                                    <div class="input-group">
                                                        <div class="input-group-prepend">
                                                            <span class="input-group-text bg-light border-right-0">
                                                                <i class="fas fa-search text-muted"></i>
                                                            </span>
                                                        </div>
                                                        <input type="text" 
                                                               id="input_busca_parametros_app" 
                                                               class="form-control border-left-0" 
                                                               placeholder="Buscar parâmetro por título ou descrição..." 
                                                               autocomplete="off">
                                                        <div class="input-group-append" id="wrapper_btn_limpar_busca_app" style="display: none;">
                                                            <button class="btn btn-outline-secondary border-left-0" type="button" id="btn_limpar_busca_app" title="Limpar busca">
                                                                <i class="fas fa-times"></i>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div class="col-md-5 col-12 text-md-right text-left">
                                                    <small class="text-muted font-weight-bold" id="info_busca_parametros_app">
                                                        <i class="fas fa-sliders-h mr-1 text-primary"></i> 7 parâmetros disponíveis
                                                    </small>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="row" id="row_parametros_app">
                                        <!-- Card: Separação às Cegas -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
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
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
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
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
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
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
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

                                        <!-- Card: Status ao Iniciar Separação -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-play text-info mr-1"></i> Status ao Iniciar Separação
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Fluxo de Início</span>
                                                        </div>
                                                    </div>
                                                    <div class="form-group mt-2 mb-1">
                                                        <select class="form-control" id="status_iniciar_separacao" name="status_iniciar_separacao">
                                                            <option value="">-- Não alterar status ao iniciar --</option>
                                                        </select>
                                                    </div>
                                                    <small class="text-muted">
                                                        Quando o operador clicar no pedido para iniciar a separação, o status do pedido será alterado automaticamente para esta opção e será gravado no histórico de observações: <i>"Usuário X, iniciou separação"</i>.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Status ao Finalizar Separação -->
                                        <div class="col-lg-6 col-12 mb-3 card-parametro-app">
                                            <div class="card border h-100 shadow-none">
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                                        <div>
                                                            <h6 class="font-weight-bold text-dark mb-1">
                                                                <i class="fas fa-check-double text-success mr-1"></i> Status ao Finalizar Separação
                                                            </h6>
                                                            <span class="badge badge-light border text-muted">Fluxo de Conclusão</span>
                                                        </div>
                                                    </div>
                                                    <div class="form-group mt-2 mb-1">
                                                        <select class="form-control" id="status_finalizar_separacao" name="status_finalizar_separacao">
                                                            <option value="">-- Não alterar status ao finalizar --</option>
                                                        </select>
                                                    </div>
                                                    <small class="text-muted">
                                                        Status aplicado ao pedido imediatamente após o operador realizar e concluir o encerramento da separação.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: Grid de Status Permitidos para Separação no Aplicativo -->
                                        <div class="col-12 mb-3 card-parametro-app">
                                            <div class="card border shadow-none">
                                                <div class="card-header bg-light py-2">
                                                    <div class="d-flex justify-content-between align-items-center">
                                                        <h6 class="font-weight-bold text-dark mb-0">
                                                            <i class="fas fa-list-ol text-primary mr-1"></i> Status Visíveis para Separação no Aplicativo
                                                        </h6>
                                                        <span class="badge badge-primary" id="badge_total_status_separacao">0 configurados</span>
                                                    </div>
                                                </div>
                                                <div class="card-body">
                                                    <p class="text-muted small mb-3">
                                                        Defina abaixo quais status de pedidos devem ser mostrados na lista de separação do aplicativo. Se a lista estiver vazia, todos os pedidos liberados serão exibidos.
                                                    </p>
                                                    
                                                    <div class="row align-items-end mb-3">
                                                        <div class="col-md-8 col-12 mb-2 mb-md-0">
                                                            <label class="font-weight-bold small text-muted">Selecionar Status para Adicionar:</label>
                                                            <select class="form-control" id="select_adicionar_status_separacao">
                                                                <option value="">Selecione um status...</option>
                                                            </select>
                                                        </div>
                                                        <div class="col-md-4 col-12">
                                                            <button type="button" class="btn btn-outline-primary btn-block font-weight-bold" id="btnAdicionarStatusSeparacao">
                                                                <i class="fas fa-plus mr-1"></i> Adicionar Status ao Grid
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div class="table-responsive border rounded">
                                                        <table class="table table-sm table-striped table-hover mb-0" id="tabela_status_separacao">
                                                            <thead class="thead-light">
                                                                <tr>
                                                                    <th style="width: 80px;" class="text-center">Código</th>
                                                                    <th>Descrição do Status</th>
                                                                    <th style="width: 100px;" class="text-center">Ações</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody id="tbody_status_separacao">
                                                                <tr>
                                                                    <td colspan="3" class="text-center text-muted py-3">
                                                                        <i class="fas fa-info-circle mr-1"></i> Nenhum status restritivo configurado. Todos os pedidos liberados serão exibidos.
                                                                    </td>
                                                                </tr>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Card: WhatsApp ao lançar faturamento de entrada pelo aplicativo (Helena) -->
                                        <div class="col-12 mb-3 card-parametro-app" id="card_whatsapp_faturamento">
                                            <div class="card border shadow-none">
                                                <div class="card-header bg-light py-2">
                                                    <div class="d-flex flex-wrap justify-content-between align-items-center" style="gap:.5rem">
                                                        <h6 class="font-weight-bold text-dark mb-0">
                                                            <i class="fab fa-whatsapp text-success mr-1"></i> WhatsApp do faturamento de entrada
                                                        </h6>
                                                        <span id="whatsapp_estado_helena"></span>
                                                    </div>
                                                </div>
                                                <div class="card-body">
                                                    <div class="d-flex justify-content-between align-items-start mb-2" style="gap:1rem">
                                                        <div>
                                                            <label class="font-weight-bold text-dark mb-1" for="whatsapp_faturamento_entrada">Enviar mensagem ao fornecedor ao lançar faturamento de entrada pelo aplicativo</label>
                                                            <p class="text-muted small mb-0">
                                                                Quando <b>habilitado</b>, cada nota de entrada lançada pelo aplicativo que gerar contas a pagar envia ao celular do fornecedor (cadastro do fornecedor) a mensagem abaixo pela integração Helena. Se o fornecedor responder <b>SIM</b>, os títulos da nota são aprovados para pagamento e a liberação fica anotada no histórico do título. Notas lançadas pelo SAX Web não enviam mensagem.
                                                            </p>
                                                        </div>
                                                        <div class="custom-control custom-switch custom-switch-lg">
                                                            <input type="checkbox" class="custom-control-input" id="whatsapp_faturamento_entrada" name="whatsapp_faturamento_entrada">
                                                            <label class="custom-control-label" for="whatsapp_faturamento_entrada"></label>
                                                        </div>
                                                    </div>
                                                    <div class="alert alert-warning small py-2 d-none" id="whatsapp_aviso_helena" role="status"></div>

                                                    <div class="row">
                                                        <div class="col-lg-7 col-12">
                                                            <div class="form-group mb-2">
                                                                <label class="font-weight-bold small text-muted" for="mensagem_whatsapp_faturamento">Texto da mensagem</label>
                                                                <textarea class="form-control" id="mensagem_whatsapp_faturamento" rows="10" maxlength="2000"></textarea>
                                                                <div class="d-flex flex-wrap justify-content-between align-items-center mt-1" style="gap:.5rem">
                                                                    <small class="text-muted" id="whatsapp_contador"></small>
                                                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_whatsapp_restaurar">
                                                                        <i class="fas fa-undo mr-1"></i> Restaurar texto padrão
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <label class="font-weight-bold small text-muted mb-1">Marcadores (clique para inserir no texto)</label>
                                                            <div id="whatsapp_marcadores" class="d-flex flex-wrap" style="gap:.35rem"></div>
                                                        </div>
                                                        <div class="col-lg-5 col-12 mt-3 mt-lg-0">
                                                            <label class="font-weight-bold small text-muted mb-1">Pré-visualização com dados de exemplo</label>
                                                            <div class="border rounded p-2" style="background:#e7f7e3; white-space:pre-wrap; font-size:.9rem; min-height:8rem; overflow-wrap:anywhere" id="whatsapp_previa" aria-live="polite"></div>
                                                        </div>
                                                    </div>

                                                    <hr>
                                                    <label class="font-weight-bold small text-muted mb-1" for="whatsapp_webhook_url">Endereço do webhook para cadastrar no Helena</label>
                                                    <div class="input-group">
                                                        <input type="text" class="form-control" id="whatsapp_webhook_url" readonly>
                                                        <div class="input-group-append">
                                                            <button type="button" class="btn btn-outline-primary" id="btn_whatsapp_copiar"><i class="far fa-copy mr-1"></i> Copiar</button>
                                                            <button type="button" class="btn btn-outline-secondary" id="btn_whatsapp_nova_chave" title="Gerar um novo endereço (o atual deixa de funcionar)"><i class="fas fa-sync-alt"></i><span class="d-none d-md-inline ml-1">Gerar novo</span></button>
                                                        </div>
                                                    </div>
                                                    <small class="text-muted d-block mt-1">
                                                        No Helena, acesse Integrações &gt; Webhooks, cole este endereço e marque o evento <b>Mensagem recebida</b> (MESSAGE_RECEIVED). É por ele que a resposta do fornecedor chega ao SAX.
                                                    </small>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Estado vazio quando nada for encontrado na busca -->
                                        <div id="empty_busca_parametros_app" class="col-12 text-center py-5 text-muted" style="display: none;">
                                            <i class="fas fa-search fa-3x mb-3 text-secondary" style="opacity: 0.35;"></i>
                                            <h6 class="font-weight-bold text-dark">Nenhum parâmetro encontrado</h6>
                                            <p class="small text-muted mb-3">Não encontramos nenhum parâmetro com o termo pesquisado.</p>
                                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn_reset_busca_app">
                                                <i class="fas fa-undo mr-1"></i> Limpar pesquisa
                                            </button>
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
