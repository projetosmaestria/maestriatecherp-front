<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Contratos de locação vencidos</h1>
                <p>Contratos ativos cuja vigência terminou até a data escolhida: os que precisam ser renovados, reajustados ou encerrados.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-contratos-de-locacao-vencidos', 'os contratos de locação vencidos') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('453.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('449.01') ?> href="<?= base_url('realty/leases') ?>" class="btn btn-outline-secondary">
                    <i class="fas fa-list mr-1"></i> Lista de locações
                </a>
            </div>
        </div>
    </div>
</div>

<?php // O menu "Mais ações" e o Editar são os do contrato de locação (permissões 449), como na Lista de locações ?>
<div class="content tela" <?= bloqueio_permissao('449.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('449.06', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('449.06', 'data-aviso-ativar') ?>
    <?= bloqueio_permissao('449.06', 'data-aviso-desativar') ?> <?= bloqueio_permissao(['449.07', '449.02'], 'data-aviso-duplicar') ?>
    <?= bloqueio_permissao('449.08', 'data-aviso-observacao') ?> <?= bloqueio_permissao('449.09', 'data-aviso-observacoes') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-vencidos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do contrato, locatário, CPF/CNPJ ou imóvel">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencida_ate">Vencidos até</label>
                        <input type="date" id="filtro_vencida_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do contrato, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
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
                <div id="datatable-list-leases"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
