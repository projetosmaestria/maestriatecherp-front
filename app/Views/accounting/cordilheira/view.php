<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Lote <?= (int) $id ?> do Cordilheira <span id="selo_situacao"></span></h1>
                <p id="subtitulo_lote">&nbsp;</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cordilheira', 'a exportação para o Cordilheira') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Lançamentos do lote</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                    </button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_lote"></div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
$avisos = [bloqueio_permissao('1070.02', 'data-aviso-gerar'), bloqueio_permissao('1070.03', 'data-aviso-excluir'), bloqueio_permissao('1070.04', 'data-aviso-encerrar'),
    bloqueio_permissao('1070.05', 'data-aviso-reabrir'), bloqueio_permissao('1070.06', 'data-aviso-exportar')];
?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= (int) $id ?>">
        <div id="avisos_lote"></div>
        <div class="card">
            <div class="card-body"><div class="row" id="resumo_lote"><div class="col-12 text-muted">Carregando...</div></div></div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Lançamentos</h2></div>
            <div class="card-body">
                <form class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="lancamento_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="lancamento_texto" class="form-control" autocomplete="off" placeholder="Número, histórico ou conta">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_lancamentos" aria-live="polite"></div>
                </form>
                <div id="lista_lancamentos"></div>
                <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none" id="btnMais">Carregar mais</button></div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <div class="card">
                <div class="card-header">
                    <a data-toggle="collapse" href="#secao_contas" role="button" aria-expanded="false" aria-controls="secao_contas">
                        <span>Resumo por conta <small class="d-none d-md-inline">· total a débito e a crédito de cada uma</small></span>
                        <i class="fas fa-angle-down"></i>
                    </a>
                </div>
                <div id="secao_contas" class="collapse"><div class="card-body"><div id="lista_contas" class="text-muted">Carregando...</div></div></div>
            </div>
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('accounting/cordilheira') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <button type="button" id="btnBaixar" class="btn btn-primary" disabled><i class="fas fa-download mr-1"></i> Baixar arquivo</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
