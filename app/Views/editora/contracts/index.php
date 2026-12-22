<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php /* Editora > Vendas > Contrato: listagem, detalhe e ações em dist/js/editora/contracts/. */ ?>
<?= parcial('editora/cabecalho', [
    'titulo'    => 'Contratos da Editora',
    'descricao' => 'Contratos de assinatura: edições enviadas e a enviar, faturamento e cobrança',
    'ajuda'     => 'saxweb-contratos-da-editora',
    'formatos'  => ['xlsx', 'csv', 'pdf'],
    'bloqueio'  => $aviso_exportar,
    'botoes'    => '<a ' . $aviso_novo . ' href="' . base_url('sales/budget?tipo=4') . '" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo contrato</a>',
]) ?>
<?= parcial('editora/lista', ['busca' => 'Cliente ou número do contrato', 'filtros' => 'editora/contracts/filtros', 'rotulo_periodo' => 'De', 'avisos' => $avisos, 'nome' => 'Contratos']) ?>
<?= $this->include('includes/modals/separacao_pedido') ?>
<?= $this->endSection() ?>
