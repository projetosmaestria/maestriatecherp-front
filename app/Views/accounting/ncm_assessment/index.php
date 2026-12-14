<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Apuração do NCM</h1>
                <p>Quantidade e valores dos itens das notas do período, por NCM do produto e CFOP.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apuracao-do-ncm', 'a apuração do NCM') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-ncm" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicio" class="obrigatorio">De</label>
                        <input type="date" id="filtro_inicio" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fim" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_fim" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Notas</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="A" data-rotulo="Ambas">Entradas e saídas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="NCM, CFOP ou descrição do NCM">
                        </div>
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

        <div class="alert alert-warning d-none mb-3" id="alerta_ncm" role="alert"></div>
        <p class="ajuda d-none mb-3" id="ajuda_ambas"><i class="fas fa-info-circle mr-1"></i>Com entradas e saídas juntas ("Ambas"), as saídas somam e as entradas subtraem: o resultado é o saldo do período.</p>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-3 mx-0 px-2 pt-3" id="cabecalho_ncm">
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">NCMs</div>
                        <div id="ncm_ncms" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Quantidade</div>
                        <div id="ncm_qtde" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Descontos</div>
                        <div id="ncm_descontos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Total com desconto</div>
                        <div id="ncm_totliq" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-ncm"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
