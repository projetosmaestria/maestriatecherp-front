<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$avisos = [bloqueio_permissao('1071.02', 'data-aviso-novo'), bloqueio_permissao('1071.03', 'data-aviso-alterar'),
    bloqueio_permissao('1071.04', 'data-aviso-excluir'), bloqueio_permissao('1071.06', 'data-aviso-compartilhar'), bloqueio_permissao('1071.07', 'data-aviso-agendar')];
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1 id="titulo_relatorio">Relatório</h1>
                <p id="subtitulo_relatorio">&nbsp;</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-meus-relatorios', 'Meus relatórios') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                    </button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_relatorio"></div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-primary dropdown-toggle" id="btn_exportar" data-toggle="dropdown" aria-expanded="false" disabled>
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1071.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1071.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1071.05') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id, 'attr') ?>">
        <div class="card d-none" id="card_perguntas">
            <div class="card-body pb-3">
                <form id="form-perguntas" novalidate>
                    <div id="pergunta_periodo"></div>
                    <div id="pergunta_filtro" class="filtro-avancado"></div>
                    <button type="submit" id="btn_gerar" class="btn btn-primary"><i class="fas fa-sync-alt mr-1"></i> Gerar relatório</button>
                </form>
            </div>
        </div>
        <div class="card">
            <div class="card-body" id="resultado_relatorio" aria-live="polite">
                <p class="cr-vazio">Carregando…</p>
            </div>
        </div>
        <div class="secoes-recolhiveis mt-3">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>
        <div class="barra-acoes">
            <a href="<?= base_url('general/custom_reports') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
