<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importação e antecipação (RS)</h1>
                <p>ICMS da importação e da compra de outro estado, com o débito e o crédito que o SPED Fiscal lança na apuração.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importacao-e-antecipacao-rs', 'a importação e a antecipação do RS') ?>
                <button type="button" class="btn btn-outline-danger" id="btnRemover" disabled <?= bloqueio_permissao('1068.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('1068.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('1068.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('1068.05') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnIncluir" <?= bloqueio_permissao('1068.02') ?>>
                    <i class="fas fa-plus mr-1"></i> Incluir notas
                </button>
            </div>
        </div>
    </div>
</div>

<?php
// Sem a permissão, o item do menu continua visível e o clique mostra o caminho (data-aviso-* lidos pelo JS)
$avisos = [bloqueio_permissao('1068.03', 'data-aviso-alterar'), bloqueio_permissao('1068.04', 'data-aviso-excluir')];
?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-icms-rs" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número ou chave da nota, fornecedor ou guia">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes_inicial">Mês de</label>
                        <input type="month" id="filtro_mes_inicial" class="form-control" min="2009-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes_final">Até</label>
                        <input type="month" id="filtro_mes_final" class="form-control" min="2009-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="ANTECIPACAO">Antecipação</option>
                            <option value="IMPORTACAO">Importação</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="PENDENTE">Falta informar</option>
                            <option value="COMPLETO">Completo</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-icms-rs"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
