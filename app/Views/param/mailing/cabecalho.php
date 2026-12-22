<?php
/**
 * Cabeçalho das telas de mala direta: título, ajuda (wiki), exportação e impressão.
 * @var string $titulo    título da tela
 * @var string $descricao o que a tela faz
 * @var string $slug      página da wiki
 */
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($titulo) ?></h1>
                <p><?= esc($descricao) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($slug, 'a ' . mb_strtolower($titulo)) ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
                <button type="button" id="btnImprimirEtiquetas" class="btn btn-primary" disabled>
                    <i class="fas fa-tags mr-1"></i> Imprimir etiquetas
                </button>
            </div>
        </div>
    </div>
</div>
