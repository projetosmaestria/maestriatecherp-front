<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** @var array $cadastro configuração de App\Controllers\Ppcp\Cadastros::CADASTROS */
$c = $cadastro;
$leitura = $modo === 'view';
$bloqueio = $leitura ? 'disabled' : '';
$base = 'ppcp/cadastros/' . $c['chave'];
$nomeTitulo = mb_strtoupper(mb_substr($c['singular'], 0, 1)) . mb_substr($c['singular'], 1);
$titulo = ['create' => $c['novo'], 'edit' => 'Editar ' . $c['singular'], 'view' => $nomeTitulo][$modo];

// Campo de busca (modal): código no hidden, texto exibido ao lado e botão de busca
$busca = function (string $campo, string $rotulo, bool $obrigatorio = false, string $ajuda = '') use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '-texto" id="rotulo_' . $campo . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group">'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<span id="' . $campo . '-texto" class="form-control span_input campo-busca" data-campo="' . $campo . '" style="cursor: pointer;" title="Clique para selecionar" tabindex="0"></span>'
        . '<div class="input-group-append"><button type="button" class="btn btn-default campo-busca" data-campo="' . $campo . '" title="Buscar" ' . $bloqueio . '><i class="fa fa-search"></i></button></div>'
        . '</div>' . ($ajuda !== '' ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
};
// Lista editável (ferramentas/conjuntos da máquina, ferramentas do conjunto): montada por form.js
$lista = function (string $id, string $botao) use ($leitura) {
    return '<div id="lista_' . $id . '" class="lista-cadastro" data-lista="' . $id . '"></div>'
        . ($leitura ? '' : '<button type="button" class="btn btn-outline-primary btn-sm mt-2 btn-adicionar-lista" id="btn_adicionar_' . $id . '" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>');
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($titulo) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch" title="Inativo: continua nos registros que já o usam, mas não é oferecido em novos vínculos">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo"><?= esc($nomeTitulo) ?> <?= $c['artigo'] === 'a' ? 'ativa' : 'ativo' ?></label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_cadastro" data-cadastro="<?= esc($c['chave'], 'attr') ?>" data-modo="<?= esc($modo, 'attr') ?>"
    data-tabela="<?= esc($c['tabela'], 'attr') ?>"<?= isset($duplicar) ? ' data-duplicar="' . (int) $duplicar . '"' : '' ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <?= view('ppcp/cadastros/campos/' . $c['chave'], ['bloqueio' => $bloqueio, 'busca' => $busca, 'lista' => $lista, 'leitura' => $leitura]) ?>

            <div class="secoes-recolhiveis">
                <?php if ($modo !== 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($base) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao($c['item'] . '.03') ?> href="<?= base_url($base . '/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url($base) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
