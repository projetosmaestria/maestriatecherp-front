<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Orçamentos de compra</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-orcamentos-de-compra', 'os orçamentos de compra') ?>
                <button <?= bloqueio_permissao('027.05') ?> type="button" id="btnAnaliseCompras" class="btn btn-outline-secondary" data-limite="<?= $limite_analise ?>"
                    title="Preço e histórico de compras de cada item dos orçamentos selecionados (ou dos primeiros filtrados), até <?= $limite_analise ?> por vez">
                    <i class="fas fa-chart-line mr-1"></i> Análise de compras <span id="qtd_analise"></span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('027.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('027.02') ?> href="<?= base_url('purchase/purchase_quotes/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo orçamento
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('027.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-orcamentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, comprador, número ou pedido do fornecedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="EA" selected>Em aberto</option>
                            <option value="AI,AP">Aprovados</option>
                            <option value="FP,FI">Faturados</option>
                            <option value="RE">Reprovados</option>
                            <option value="BM,CA">Baixados e cancelados</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Cadastro de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-orcamentos"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
