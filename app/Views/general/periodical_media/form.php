<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova mídia', 'edit' => 'Editar mídia', 'view' => 'Mídia'][$method] ?? '';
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
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Mídia</label>
                                <input type="text" class="form-control" id="nome" maxlength="255" autocomplete="off" placeholder="Ex.: Impresso, Digital (PDF)" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir o nome de outra mídia. Ela aparece na escolha da mídia dos planos de assinatura do periódico.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Onde é usada <small class="text-muted ml-1" id="resumo_lista"></small></h2></div>
                    <div class="card-body">
                        <p class="ajuda mb-0" id="lista_status">Carregando...</p>
                        <div id="lista_vinculos"></div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/periodical_media') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('404.03') ?> href="<?= base_url('general/periodical_media/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/periodical_media') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
