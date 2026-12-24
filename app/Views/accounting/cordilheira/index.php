<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Cordilheira</h1>
                <p>Arquivos com os lançamentos contábeis para importar no sistema do escritório de contabilidade.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cordilheira', 'a exportação para o Cordilheira') ?>
                <button type="button" class="btn btn-outline-secondary" id="btnExcluir" disabled title="Exclui os lotes selecionados e devolve os lançamentos para a fila" <?= bloqueio_permissao('1070.03') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Excluir
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnBaixar" disabled title="Baixa os arquivos dos lotes selecionados; mais de um sai em ZIP">
                    <i class="fas fa-download mr-1"></i> Baixar
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Lista de lotes, com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1070.06') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnGerar" <?= bloqueio_permissao('1070.02') ?>>
                    <i class="fas fa-file-export mr-1"></i> Gerar arquivo
                </button>
            </div>
        </div>
    </div>
</div>

<?php
// Sem a permissão, o item do menu continua visível e o clique mostra o caminho (data-aviso-* lidos pelo JS)
$avisos = [bloqueio_permissao('1070.02', 'data-aviso-gerar'), bloqueio_permissao('1070.03', 'data-aviso-excluir'), bloqueio_permissao('1070.04', 'data-aviso-encerrar'),
    bloqueio_permissao('1070.05', 'data-aviso-reabrir'), bloqueio_permissao('1070.06', 'data-aviso-exportar')];
?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-cordilheira" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do lote, arquivo ou quem gerou">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Todos">Todas</option>
                            <option value="A" data-rotulo="Abertos">Aberto</option>
                            <option value="E" data-rotulo="Encerrados">Encerrado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Lançamentos de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lote, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-cordilheira"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
