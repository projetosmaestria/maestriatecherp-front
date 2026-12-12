<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Apuração do PIS/PASEP e da COFINS</h1>
                <p>Base e valor dos dois impostos nos itens das notas do período, por CST ou por CFOP.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apuracao-do-pis-pasep-e-cofins', 'a apuração do PIS/PASEP e da COFINS') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os itens dos filtros aplicados</h6>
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
                <form id="filtros-pis-cofins" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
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
                            <option value="S">Saídas</option>
                            <option value="E">Entradas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control" data-segmentos>
                            <option value="cst">CST</option>
                            <option value="cfop">CFOP</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_transacoes">Transações</label>
                        <select id="filtro_transacoes" class="form-control" multiple></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_series">Séries</label>
                        <select id="filtro_series" class="form-control" multiple></select>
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

        <div class="alert alert-warning d-none mb-3" id="alerta_pis_cofins" role="alert"></div>
        <p class="ajuda mb-3" id="ajuda_datas"><i class="fas fa-info-circle mr-1"></i>Como no desktop, as saídas entram pela data de emissão e as entradas pela data de entrada. Só os itens de produto das notas não canceladas, de série que gera livro fiscal.</p>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-3 mx-0 px-2 pt-3" id="cabecalho_pis_cofins">
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Base do PIS</div>
                        <div id="pc_base_pis" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">PIS/PASEP</div>
                        <div id="pc_valor_pis" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">Base da COFINS</div>
                        <div id="pc_base_cofins" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-3">
                        <div class="text-muted small">COFINS</div>
                        <div id="pc_valor_cofins" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-pis-cofins"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
