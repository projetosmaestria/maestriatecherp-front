<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php /* Editora > Direitos autorais > Comissão: telas em dist/js/editora/copyright_commissions/. */ ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Comissão de direitos autorais',
    'descricao' => 'Comissões dos autores por lote, com as retenções, e os pagamentos gerados',
    'ajuda'     => 'saxweb-comissao-de-direitos-autorais',
    'formatos'  => ['xlsx', 'csv', 'pdf'],
    'bloqueio'  => $aviso_exportar,
    'botoes'    => '<button type="button" class="btn btn-outline-secondary" id="btnRelatorioDetalhado" ' . $aviso_exportar . '><i class="fas fa-print mr-1"></i> Relatório detalhado</button>'
        . '<button type="button" class="btn btn-primary" id="btnNova" ' . bloqueio_permissao('476.02') . '><i class="fas fa-plus mr-1"></i> Nova comissão</button>',
]) ?>
<?= parcial('editora/lista', ['busca' => 'Autor, produto, documento ou código', 'filtros' => 'editora/copyright_commissions/filtros', 'rotulo_periodo' => 'Vencimento de', 'avisos' => $avisos, 'nome' => 'Comissões']) ?>
<?= parcial('editora/copyright_commissions/nova') ?>
<?= parcial('editora/copyright_commissions/finalizar') ?>
<?= $this->endSection() ?>
