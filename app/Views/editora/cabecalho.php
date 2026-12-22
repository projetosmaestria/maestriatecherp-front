<?php
/**
 * Cabeçalho das telas da Editora: título, ajuda (wiki), exportação e os botões da tela.
 * @var string $titulo    título da tela
 * @var string $descricao o que a tela faz
 * @var string $ajuda     página da wiki
 * @var array  $formatos  formatos da exportação (vazio = sem o menu Exportar)
 * @var string $bloqueio  atributo de permissão do Exportar ('' = liberado)
 * @var string $botoes    HTML dos botões próprios da tela
 */
$itensExportar = [
    'xlsx' => ['fa-file-excel text-success', 'Planilha Excel (XLSX)'],
    'csv'  => ['fa-file-csv text-secondary', 'CSV'],
    'pdf'  => ['fa-file-pdf text-danger', 'Relatório em PDF'],
];
$formatos ??= [];
?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($titulo) ?></h1>
                <p><?= esc($descricao) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda, 'esta tela') ?>
                <?php if ($formatos): ?>
                    <div class="btn-group tn-exportar">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" <?= ($bloqueio ?? '') ?: 'data-toggle="dropdown"' ?> aria-expanded="false">
                            <i class="fas fa-file-export mr-1"></i> Exportar
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <h6 class="dropdown-header">Com os filtros aplicados</h6>
                            <?php foreach ($formatos as $formato): ?>
                                <a class="dropdown-item btn-exportar" href="#" data-formato="<?= $formato ?>"><i class="fas <?= $itensExportar[$formato][0] ?> mr-2"></i><?= $itensExportar[$formato][1] ?></a>
                            <?php endforeach ?>
                        </div>
                    </div>
                <?php endif ?>
                <?= $botoes ?? '' ?>
            </div>
        </header>
    </div>
</div>
