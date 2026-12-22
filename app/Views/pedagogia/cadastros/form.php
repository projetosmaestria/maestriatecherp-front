<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** @var array $cadastro configuração de App\Controllers\Pedagogia\Cadastros::CADASTROS */
$c = $cadastro;
$leitura = $modo === 'view';
$bloqueio = $leitura ? 'disabled' : '';
$base = 'pedagogia/cadastros/' . $c['chave'];
$nomeTitulo = mb_strtoupper(mb_substr($c['singular'], 0, 1)) . mb_substr($c['singular'], 1);
$titulo = ['create' => $c['novo'], 'edit' => 'Editar ' . $c['singular'], 'view' => $nomeTitulo][$modo];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <?php if (empty($c['sem_ativo'])): ?>
            <div class="custom-control custom-switch" title="Inativo: continua nos registros que já o usam, mas não é oferecido em novos vínculos">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo"><?= esc($nomeTitulo) ?> <?= $c['artigo'] === 'a' ? 'ativa' : 'ativo' ?></label>
            </div>
            <?php else: ?>
            <div id="selos_cabecalho"></div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" id="tela_cadastro" data-cadastro="<?= esc($c['chave'], 'attr') ?>" data-modo="<?= esc($modo, 'attr') ?>"
    data-tabela="<?= esc($c['tabela'], 'attr') ?>"<?= $c['chave'] === 'turmas' ? ' ' . bloqueio_permissao('434.07', 'data-aviso-alunos') . ' ' . bloqueio_permissao('1062.02', 'data-aviso-transferir') : '' ?><?= isset($pacote) ? ' data-pacote="' . (int) $pacote . '"' : '' ?><?= isset($duplicar) ? ' data-duplicar="' . (int) $duplicar . '"' : '' ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <?= view('pedagogia/cadastros/campos/' . $c['chave'], ['bloqueio' => $bloqueio, 'leitura' => $leitura]) ?>

            <?php if ($modo !== 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($base) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao($c['permissoes']['03'] ?? $c['item'] . '.03') ?> href="<?= base_url($base . '/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url($base) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
