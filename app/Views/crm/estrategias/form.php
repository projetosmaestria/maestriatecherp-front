<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Cadastro de CRM e BI > Cadastros > Estratégias (App\Controllers\Crm\Estrategias, 194)
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova estratégia', 'edit' => 'Editar estratégia', 'view' => 'Estratégia'][$method] ?? 'Estratégia';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Estratégia ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="estrategia" data-rota="<?= esc($rota) ?>" data-tabela="<?= esc($tabela) ?>"
    <?= bloqueio_permissao('194.05', 'data-aviso-inativar') ?>>
    <div class="container-fluid">
        <div id="aviso_inativa" class="alert alert-secondary d-none" role="status">
            <i class="fas fa-info-circle mr-1"></i>
            Estratégia inativa: continua nos leads e oportunidades que já a usam, mas não aparece para os novos.
        </div>

        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: Venda consultiva, Obras e construtoras. Não pode repetir outra estratégia da mesma empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="empresa" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="empresa" name="empresa" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você. Os leads e as oportunidades da empresa usam as estratégias dela.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Fases <small class="text-muted" id="qtd_fases"></small></h2></div>
                <div class="card-body pb-2">
                    <p class="ajuda mt-0">
                        A ordem das fases é o caminho do lead e da oportunidade. As fases são os Status marcados como
                        "CRM: fase" em Cadastros &gt; Status; a fase marcada como "CRM: encerra a estratégia" fecha a oportunidade.
                    </p>
                    <?php if (!$leitura): ?>
                        <div class="form-row align-items-end mb-2">
                            <div class="col-12 col-md-8 form-group mb-2">
                                <label for="nova_fase">Incluir fase</label>
                                <select class="form-control" id="nova_fase">
                                    <option value="">Escolha um status marcado como fase</option>
                                </select>
                            </div>
                            <div class="col-12 col-md-4 form-group mb-2">
                                <button type="button" class="btn btn-outline-primary btn-block" id="btn_incluir_fase"><i class="fas fa-plus mr-1"></i> Incluir no fim</button>
                            </div>
                        </div>
                    <?php endif ?>
                    <ol id="lista_fases" class="list-group list-group-flush mb-2 pl-0" aria-label="Fases em ordem"></ol>
                    <div id="sem_fases" class="campo-alerta d-none">Inclua pelo menos uma fase.</div>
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
