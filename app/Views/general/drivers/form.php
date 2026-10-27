<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo motorista', 'edit' => 'Editar motorista', 'view' => 'Motorista'][$method] ?? 'Motorista';
$categorias = ['A', 'B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-motorista" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="cpf" class="obrigatorio">CPF</label>
                                <input type="text" class="form-control" id="cpf" name="cpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" <?= $bloqueio ?>>
                                <div class="campo-alerta d-none" id="alerta_cpf">CPF inválido.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- CNH -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Carteira de habilitação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="cnh" class="obrigatorio">Número da CNH</label>
                                <input type="text" class="form-control" id="cnh" name="cnh" maxlength="11" inputmode="numeric" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Número de registro, com 9 a 11 dígitos.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="categoria" class="obrigatorio">Categoria</label>
                                <select class="form-control" id="categoria" name="categoria" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($categorias as $categoria): ?>
                                        <option value="<?= $categoria ?>"><?= $categoria ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="validade" class="obrigatorio">Validade</label>
                                <input type="date" class="form-control" id="validade" name="validade" <?= $bloqueio ?>>
                                <div class="campo-alerta d-none" id="alerta_validade"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Veículos -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h2 class="card-title">Veículos que dirige <small class="text-muted ml-1" id="resumo_veiculos"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btn_adicionar_veiculo" class="btn btn-sm btn-outline-primary ml-auto">
                            <i class="fas fa-plus mr-1"></i> Adicionar veículo
                        </button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <table class="table grid-padrao mb-0" id="tabela_veiculos">
                        <thead>
                            <tr><th>Placa</th><th>Marca / modelo</th><th>Ano</th><th>Frota</th><?= $leitura ? '' : '<th></th>' ?></tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                    <p class="ajuda mb-0 mt-2" id="veiculos_vazio">Nenhum veículo vinculado.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/drivers') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar']): ?>
                        <a href="<?= base_url('general/drivers/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/drivers') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
