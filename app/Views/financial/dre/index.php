<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    .table-dre tr.destaque td {
        font-weight: 700;
        background-color: #f1f5f9;
        border-top: 1px solid #cbd5e1;
        border-bottom: 2px solid #94a3b8;
    }
    .valor-positivo { color: #16a34a; font-weight: 600; }
    .valor-negativo { color: #dc2626; font-weight: 600; }
    .variavel-input {
        max-width: 160px;
        text-align: right;
        display: inline-block;
    }
    .sinal-badge {
        display: inline-block;
        width: 24px;
        height: 24px;
        line-height: 24px;
        text-align: center;
        font-weight: 700;
        font-family: monospace;
        border-radius: 4px;
        background-color: #f1f5f9;
        color: #475569;
    }
    .tipo-badge {
        font-size: 0.75rem;
        padding: 0.2em 0.6em;
        border-radius: 4px;
        background-color: #e2e8f0;
        color: #334155;
        font-weight: 500;
    }
    .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 99999;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }
    .loading-content {
        text-align: center;
        color: white;
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 100000;
        width: 100%;
        max-width: 400px;
    }

    .spinner-white {
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top: 4px solid #758DA6;
        border-radius: 50%;
        width: 50px;
        height: 50px;
        animation: spin-dre 1s linear infinite;
        margin: 0 auto 20px auto;
    }

    .loading-text {
        font-size: 1.2rem;
        font-weight: 500;
        letter-spacing: 0.5px;
    }

    @keyframes spin-dre {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    body.loading { overflow: hidden; }
</style>

<div id="loading" class="loading-overlay" style="display: none;">
    <div class="loading-content">
        <div class="spinner-white"></div>
        <div class="loading-text">Carregando dados do DRE...</div>
    </div>
</div>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>DRE Gerencial</h1>
                <small class="text-muted">Demonstração do Resultado do Exercício consolidada por competência contábil</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dre-gerencial', 'o DRE gerencial') ?>
                <a <?= bloqueio_permissao('1005.01') ?> href="<?= base_url('financial/dre_models') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-layer-group mr-1"></i> Modelos de DRE
                </a>
                <a <?= bloqueio_permissao('1006.01') ?> href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-cubes mr-1"></i> Variáveis
                </a>
                <button class="btn btn-primary" id="btn-gerar">
                    <i class="fas fa-play mr-1"></i> Gerar DRE
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <!-- Card de Filtros -->
        <div class="card mb-3">
            <div class="card-header">
                <h2 class="card-title"><i class="fas fa-filter mr-1 text-muted"></i> Parâmetros de Apuração</h2>
            </div>
            <div class="card-body">
                <div class="row">
                    <div class="col-12 col-md-6 col-lg-3">
                        <div class="form-group mb-2">
                            <label for="modelo" class="obrigatorio">Modelo de DRE</label>
                            <select class="form-control select2" id="modelo" style="width: 100%;">
                                <option value="">Selecione um modelo</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-3">
                        <div class="form-group mb-2">
                            <label for="filial">Empresa / Filial</label>
                            <select class="form-control select2" id="filial" style="width: 100%;">
                                <option value="">Todas as filiais</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-2">
                        <div class="form-group mb-2">
                            <label for="projeto">Projeto</label>
                            <select class="form-control select2" id="projeto" style="width: 100%;">
                                <option value="">Todos os Projetos</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-2">
                        <div class="form-group mb-2">
                            <label for="centro_custo">Centro de Custo</label>
                            <select class="form-control select2" id="centro_custo" style="width: 100%;">
                                <option value="">Todos os Centros de Custos</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-2">
                        <div class="form-group mb-2">
                            <label for="mes">Período (Mês / Ano)</label>
                            <div class="input-group">
                                <select class="form-control" id="mes" style="width: 55%;">
                                    <?php
                                    $meses = ['01' => 'Jan','02' => 'Fev','03' => 'Mar','04' => 'Abr','05' => 'Mai','06' => 'Jun','07' => 'Jul','08' => 'Ago','09' => 'Set','10' => 'Out','11' => 'Nov','12' => 'Dez'];
                                    $mesAtual = date('m');
                                    foreach ($meses as $numero => $nome) {
                                        $selected = $numero == $mesAtual ? 'selected' : '';
                                        echo "<option value='$numero' $selected>$numero - $nome</option>";
                                    }
                                    ?>
                                </select>
                                <select class="form-control" id="ano" style="width: 45%;">
                                    <?php
                                    $anoAtual = date('Y');
                                    for ($i = $anoAtual - 4; $i <= $anoAtual + 2; $i++) {
                                        $selected = $i == $anoAtual ? 'selected' : '';
                                        echo "<option value='$i' $selected>$i</option>";
                                    }
                                    ?>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row align-items-center mt-2 pt-2 border-top">
                    <div class="col-12 col-md-auto mr-md-4 mb-2 mb-md-0">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="todos_planos">
                            <label class="custom-control-label font-weight-normal" for="todos_planos">
                                Trazer todos os Planos Financeiros Ativos
                            </label>
                        </div>
                    </div>
                    <div class="col-12 col-md-auto mb-2 mb-md-0">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="competencia_pagamento">
                            <label class="custom-control-label font-weight-normal" for="competencia_pagamento">
                                Considerar competência em Data de Pagamento
                            </label>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Card de Resultado -->
        <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h2 class="card-title"><i class="fas fa-chart-line mr-1 text-muted"></i> Demonstração de Resultado</h2>
            </div>
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table grid-padrao table-dre mb-0">
                        <thead>
                            <tr>
                                <th style="width: 50%;">Bloco / Descrição</th>
                                <th style="width: 15%; text-align: center;">Tipo</th>
                                <th style="width: 10%; text-align: center;">Sinal</th>
                                <th style="width: 25%; text-align: right;">Valor R$</th>
                            </tr>
                        </thead>
                        <tbody id="tabela-dre-body">
                            <tr>
                                <td colspan="4" class="text-center text-muted py-4">
                                    <i class="fas fa-info-circle mr-1"></i> Selecione um modelo de DRE e clique no botão <strong>"Gerar DRE"</strong> para apurar o resultado.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
