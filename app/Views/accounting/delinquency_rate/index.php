<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Taxa de inadimplência</h1>
                <p>Mês a mês, quanto do faturamento dos últimos 12 meses está vencido e sem pagamento, com o faturamento de cada empresa e o vencido total.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-taxa-de-inadimplencia', 'a taxa de inadimplência') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('param/companies') ?>" <?= bloqueio_permissao('315.01') ?> title="As contas do faturamento ficam em Empresas > Parâmetros da empresa > Regras das telas">
                    <i class="fas fa-cog mr-1"></i> Contas do faturamento
                </a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Taxa em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?> <?= bloqueio_permissao('102.01', 'data-aviso-titulos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-taxa" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filiais" class="obrigatorio">Empresas</label>
                        <select id="filtro_filiais" class="form-control" multiple data-placeholder="Escolha as empresas"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicio" class="obrigatorio">Do mês</label>
                        <input type="month" id="filtro_inicio" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fim" class="obrigatorio">Até o mês</label>
                        <input type="month" id="filtro_fim" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão (as empresas com contas do faturamento e os últimos 12 meses)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_taxa" role="alert"></div>

        <div class="row" id="cartoes_taxa">
            <div class="col-6 col-lg-3 mb-3">
                <div class="card h-100 mb-0"><div class="card-body py-3">
                    <div class="text-muted small">Taxa no último mês</div>
                    <div class="h4 mb-0 grid-numero" id="res_taxa">—</div>
                    <div class="small text-muted" id="res_taxa_mes"></div>
                </div></div>
            </div>
            <div class="col-6 col-lg-3 mb-3">
                <div class="card h-100 mb-0"><div class="card-body py-3">
                    <div class="text-muted small">Média do período</div>
                    <div class="h4 mb-0 grid-numero" id="res_media">—</div>
                    <div class="small text-muted" id="res_maior"></div>
                </div></div>
            </div>
            <div class="col-6 col-lg-3 mb-3">
                <div class="card h-100 mb-0"><div class="card-body py-3">
                    <div class="text-muted small">Vencido total no último mês</div>
                    <div class="h4 mb-0 grid-numero" id="res_vencido">—</div>
                    <div class="small text-muted" id="res_indice"></div>
                </div></div>
            </div>
            <div class="col-6 col-lg-3 mb-3">
                <div class="card h-100 mb-0"><div class="card-body py-3">
                    <div class="text-muted small">Faturamento no período</div>
                    <div class="h4 mb-0 grid-numero" id="res_faturamento">—</div>
                    <div class="small" id="res_situacao"></div>
                </div></div>
            </div>
        </div>

        <div class="card">
            <div class="card-body">
                <div class="text-muted small mb-2">Taxa de inadimplência mês a mês (%)</div>
                <div style="position: relative; height: 220px"><canvas id="grafico_taxa" aria-label="Gráfico da taxa de inadimplência mês a mês" role="img"></canvas></div>
            </div>
        </div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-taxa"></div>
                <div class="small text-muted px-2 mt-3">
                    <strong>Faturamento</strong>: lançamentos contábeis a débito nas contas do faturamento de cada empresa (Empresas &gt; Parâmetros da empresa), pela competência do lote.
                    <strong>12 meses</strong>: os 12 meses que terminam no mês da linha. <strong>Vencido 12 meses</strong>: títulos a receber com competência nesses 12 meses
                    vencidos e sem pagamento no fim do mês (o título pago depois conta como vencido naquele mês). <strong>Taxa</strong> = vencido 12 meses ÷ faturamento 12 meses.
                    <strong>Vencido total</strong>: todos os títulos vencidos e sem pagamento no fim do mês, de qualquer competência; o percentual ao lado é o vencido total
                    sobre o faturamento médio de um mês (100% = um mês inteiro de faturamento em atraso). Meses com <i class="fas fa-lock-open text-warning"></i> não estão encerrados
                    em alguma das empresas. Clique no faturamento para abrir o Relatório razão do mês e no vencido para ver os títulos.
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
