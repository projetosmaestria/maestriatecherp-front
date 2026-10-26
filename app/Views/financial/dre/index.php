<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    .filter-bar {
        background-color: white;
        border-radius: 10px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }

    .align-filter-items {
        display: flex;
        flex-wrap: wrap;
    }

    .dre-card {
        background-color: white;
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        overflow: hidden;
    }

    .dre-header {
        padding: 15px 20px;
        border-bottom: 1px solid #e9ecef;
        font-weight: 600;
        font-size: 1.2rem;
    }

    .table-dre {
        width: 100%;
        border-collapse: collapse;
        margin: 0;
    }

    .table-dre thead th {
        background-color: #f8f9fa;
        padding: 12px 16px;
        text-align: left;
        font-weight: 600;
        border-bottom: 1px solid #e9ecef;
    }

    .table-dre tbody td {
        padding: 10px 16px;
        border-bottom: 1px solid #e9ecef;
        vertical-align: middle;
    }

    .table-dre tr.destaque td {
        font-weight: 700;
        background-color: #f8f9fa;
    }

    .valor-dre {
        text-align: right;
        white-space: nowrap;
        font-weight: 500;
    }

    .valor-positivo { color: #2ecc71; }
    .valor-negativo { color: #e74c3c; }

    .variavel-input {
        max-width: 180px;
        text-align: right;
        display: inline-block;
    }

    .sinal-badge {
        display: inline-block;
        width: 22px;
        text-align: center;
        font-weight: 700;
        font-family: 'Courier New', monospace;
    }

    .tipo-badge {
        font-size: 0.7rem;
        padding: 0.25em 0.6em;
        border-radius: 0.25rem;
        background-color: #e9ecef;
        color: #495057;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">DRE Gerencial</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item active">DRE Gerencial</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <div class="row mb-3">
            <div class="col-md-12">
                <div class="filter-bar">
                    <div class="row align-filter-items">
                        <div class="col-md-3">
                            <div class="form-group mb-0">
                                <label for="modelo">Modelo de DRE</label>
                                <select class="form-control select2" id="modelo" style="width: 100%;">
                                    <option value="">Selecione um modelo</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-md-2">
                            <div class="form-group mb-0">
                                <label for="filial">Filial</label>
                                <select class="form-control select2" id="filial" style="width: 100%;">
                                    <option value="">Todas as filiais</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-md-2">
                            <div class="form-group mb-0">
                                <label for="projeto">Projeto</label>
                                <select class="form-control select2" id="projeto" style="width: 100%;">
                                    <option value="">Todos os Projetos</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-md-2">
                            <div class="form-group mb-0">
                                <label for="marca">Marca</label>
                                <select class="form-control select2" id="marca" multiple style="width: 100%;"></select>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="form-group mb-0">
                                <label for="mes-ano">Por Período</label>
                                <div class="input-group">
                                    <select class="form-control" id="mes" style="width: 50%;">
                                        <?php
                                        $meses = ['01' => 'Janeiro','02' => 'Fevereiro','03' => 'Março','04' => 'Abril','05' => 'Maio','06' => 'Junho','07' => 'Julho','08' => 'Agosto','09' => 'Setembro','10' => 'Outubro','11' => 'Novembro','12' => 'Dezembro'];
                                        $mesAtual = date('m');
                                        foreach ($meses as $numero => $nome) {
                                            $selected = $numero == $mesAtual ? 'selected' : '';
                                            echo "<option value='$numero' $selected>$nome</option>";
                                        }
                                        ?>
                                    </select>
                                    <select class="form-control" id="ano" style="width: 50%;">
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
                    <div class="row align-filter-items mt-3">
                        <div class="col-auto">
                            <div class="checkbox-container">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="todos_planos">
                                    Trazer todos os Planos Financeiros Ativos
                                </label>
                            </div>
                        </div>
                        <div class="col-auto">
                            <div class="checkbox-container">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="competencia_pagamento">
                                    Considerar competência em Data de Pagamento
                                </label>
                            </div>
                        </div>
                        <div class="col-auto ml-auto">
                            <button class="btn btn-primary" id="btn-gerar">
                                <i class="fas fa-play mr-1"></i> Gerar DRE
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="row">
            <div class="col-12">
                <div class="dre-card">
                    <div class="dre-header">
                        Demonstração de Resultado
                    </div>
                    <div class="table-responsive">
                        <table class="table-dre">
                            <thead>
                                <tr>
                                    <th style="width: 50%">Bloco</th>
                                    <th style="width: 15%; text-align: center;">Tipo</th>
                                    <th style="width: 10%; text-align: center;">Sinal</th>
                                    <th style="width: 25%; text-align: right;">Valor R$</th>
                                </tr>
                            </thead>
                            <tbody id="tabela-dre-body">
                                <tr>
                                    <td colspan="4" class="text-center text-muted py-4">
                                        Selecione um modelo e clique em "Gerar DRE" para apurar o resultado.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
