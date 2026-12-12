<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Cadastro de CRM e BI > Configurações > Status de oportunidades (App\Controllers\Crm\StatusOportunidades, 1049)
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo status de oportunidade', 'edit' => 'Editar status de oportunidade', 'view' => 'Status de oportunidade'][$method] ?? 'Status de oportunidade';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="status_oportunidade" data-rota="<?= esc($rota) ?>" data-tabela="<?= esc($tabela) ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="55" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: Em andamento, Ganha, Perdida. Até 55 caracteres; não pode repetir outro status.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="cor" class="obrigatorio">Cor</label>
                                <input type="color" class="form-control p-1" id="cor" name="cor" value="#2e86de" <?= $bloqueio ?>>
                                <div class="ajuda">Cada status tem uma cor diferente.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label>Prévia</label>
                                <div><span id="previa" class="badge" style="font-size:.9rem;padding:.45em .75em">Status</span></div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="encerrado">Situação da oportunidade</label>
                        <select id="encerrado" class="form-control" data-segmentos <?= $bloqueio ?>>
                            <option value="N">Continua aberta</option>
                            <option value="S">Encerra a oportunidade</option>
                        </select>
                        <div class="ajuda">
                            Com "Encerra a oportunidade" (ex.: Ganha, Perdida, Cancelada), a oportunidade com este status sai das abertas.
                            O status usado quando a oportunidade chega à fase final da estratégia é escolhido em Empresas &gt; Parâmetros da empresa &gt; CRM.
                        </div>
                    </div>
                    <div id="aviso_padrao" class="alert alert-info d-none" role="status">
                        <i class="fas fa-info-circle mr-1"></i> Este é o status usado ao encerrar a estratégia nos parâmetros do CRM de alguma empresa.
                    </div>
                    <div id="aviso_uso" class="ajuda mb-3 d-none"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao($permissao . '.03') ?> href="<?= base_url($rota . '/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url($rota) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
