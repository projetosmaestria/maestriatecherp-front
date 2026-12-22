<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php /* Editora > Direitos autorais > Apuração: telas em dist/js/editora/copyright_calculations/. */ ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Apuração de direitos autorais',
    'descricao' => 'Base de cálculo dos autores nas notas emitidas em cada período',
    'ajuda'     => 'saxweb-apuracao-de-direitos-autorais',
    'formatos'  => ['xlsx', 'csv', 'pdf'],
    'bloqueio'  => $aviso_exportar,
    'botoes'    => '<button type="button" class="btn btn-outline-secondary" id="btnRelatorio" ' . bloqueio_permissao('475.05') . '><i class="fas fa-print mr-1"></i> Itens apurados</button>'
        . '<button type="button" class="btn btn-outline-secondary" id="btnRepetidos"><i class="fas fa-clone mr-1"></i> Itens repetidos</button>'
        . '<button type="button" class="btn btn-primary" id="btnNova" ' . bloqueio_permissao('475.02') . '><i class="fas fa-plus mr-1"></i> Nova apuração</button>',
]) ?>
<?= parcial('editora/lista', ['busca' => 'Descrição, produto ou código', 'filtros' => 'editora/copyright_calculations/filtros', 'rotulo_periodo' => 'Apurada de', 'avisos' => $avisos, 'nome' => 'Apurações']) ?>
<?= parcial('editora/copyright_calculations/nova') ?>
<?= parcial('editora/copyright_calculations/relatorio') ?>
<?= $this->endSection() ?>
