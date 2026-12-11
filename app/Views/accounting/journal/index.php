<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório diário</h1>
                <p>O livro diário: todos os lançamentos do período em ordem de data, com a conta a débito, a conta a crédito, o histórico e o valor.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-diario', 'o relatório diário') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Livro diário em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-diario" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial" id="rotulo_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_periodo">Período por</label>
                        <select id="filtro_periodo" class="form-control" data-segmentos>
                            <option value="competencia">Competência</option>
                            <option value="datas">Datas</option>
                            <option value="ambos" data-rotulo="As duas">Competência e datas</option>
                        </select>
                    </div>
                    <div class="form-group campo-competencia">
                        <label for="filtro_competencia" class="obrigatorio">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group campo-datas">
                        <label for="filtro_data_inicial" class="obrigatorio">Lançamentos de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group campo-datas">
                        <label for="filtro_data_final" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_conta_texto">Conta</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_conta">
                            <button type="button" id="filtro_conta_texto" class="form-control text-left text-truncate" title="Escolher a conta"><span class="text-muted">Todas as contas</span></button>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default" id="filtro_conta_buscar" title="Buscar a conta"><i class="fa fa-search"></i></button>
                                <button type="button" class="btn btn-default d-none" id="filtro_conta_limpar" title="Voltar para todas as contas"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Histórico, documento, conta, lote, valor (1.234,56) ou data">
                        </div>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_livro">Livro nº</label>
                        <input type="number" id="filtro_livro" class="form-control" min="1" max="999999" step="1" inputmode="numeric" title="Número do livro impresso no cabeçalho do PDF (opcional)">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_diario" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-3 mx-0 px-2 pt-3" id="cabecalho_diario">
                    <div class="col-12 col-lg-5 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="dia_periodo">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Lançamentos</div>
                        <div id="dia_lancamentos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Total do período</div>
                        <div id="dia_total" class="grid-numero">—</div>
                    </div>
                    <div class="col-12 col-lg-3 mb-2">
                        <div class="text-muted small">Competência</div>
                        <div id="dia_situacao">—</div>
                    </div>
                </div>
                <div id="datatable-diario"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
