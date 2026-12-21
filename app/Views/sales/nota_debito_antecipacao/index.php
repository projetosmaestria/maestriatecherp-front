<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Notas de débito de antecipações</h1>
                <p>Recebimentos antecipados de clientes que precisam da NF-e de nota de débito (Reforma Tributária)</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-notas-de-debito-de-antecipacoes', 'as notas de débito de antecipações') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1053.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1053.02', 'data-aviso-emitir') ?> <?= bloqueio_permissao('1053.03', 'data-aviso-dispensar') ?> <?= bloqueio_permissao('1053.04', 'data-aviso-relatorios') ?> <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?> data-historico="<?= has_permission('065.01') ? 'S' : 'N' ?>">
    <div class="container-fluid">
        <div id="aviso_instalacao" class="alert alert-warning d-none" role="alert"></div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, CPF/CNPJ, pedido ou número da nota">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="PENDENTE" data-rotulo="Pendentes">Pendentes</option>
                            <option value="EMITIDA" data-rotulo="Emitidas">Emitidas</option>
                            <option value="DISPENSADA" data-rotulo="Dispen&shy;sadas">Dispensadas</option>
                            <option value="" data-rotulo="Todas">Todas</option>
                        </select>
                        <!-- Canceladas (estorno da baixa ou do crédito) aparecem em "Todas" e pelo filtro avançado (Situação) -->
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_prazo">Prazo para emitir</label>
                        <select id="filtro_prazo" class="form-control">
                            <option value="">Qualquer</option>
                            <option value="vencido">Vencido</option>
                            <option value="vencendo">Vence hoje ou amanhã</option>
                            <option value="no_prazo">No prazo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Recebimento de</label>
                        <input type="date" id="filtro_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: cliente, pedido, vendedor, valor, datas, notas de débito e de venda...">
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
                <div id="totais_grid" class="small text-muted mb-2" aria-live="polite"></div>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
