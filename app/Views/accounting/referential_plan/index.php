<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Plano contábil Receita Federal</h1>
                <p>Plano de contas referencial da Receita Federal (SPED). Só consulta: a conta é escolhida em cada plano financeiro.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-plano-contabil-receita-federal', 'o plano contábil da Receita Federal') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('064.04') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Plano em PDF</a>
                    </div>
                </div>
                <a href="<?= base_url('financial/financial_plan') ?>" class="btn btn-primary" title="A conta da Receita é escolhida no cadastro de cada plano financeiro (Dados contábeis)">
                    <i class="fas fa-link mr-1"></i> Plano financeiro
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-receita" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código (3.01.01 ou 30101), descrição ou orientações">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Sintética/analítica</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Sintéticas</option>
                            <option value="A">Analíticas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_natureza">Natureza</label>
                        <select id="filtro_natureza" class="form-control">
                            <option value="">Todas</option>
                            <option value="1">Ativo</option>
                            <option value="2">Passivo</option>
                            <option value="3">Patrimônio líquido</option>
                            <option value="4">Resultado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ligada">Plano financeiro</label>
                        <select id="filtro_ligada" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Ligadas</option>
                            <option value="N" data-rotulo="Sem ligação">Sem ligação</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da conta, inclusive os que não aparecem na grid (nível, subcontas, orientações, validade...)">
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
                <div id="datatable-list-receita"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
