<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Estoque de abertura da CBS</h1>
                <p>Crédito sobre o estoque de 31/12/2026, em 12 parcelas: o sistema sugere e você confere cada produto.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-estoque-de-abertura-da-cbs', 'o estoque de abertura da CBS') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Itens, com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Memória de cálculo, com as notas de compra</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" data-memoria="1"><i class="fas fa-file-excel text-success mr-2"></i>Memória em Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-memoria="1"><i class="fas fa-file-pdf text-danger mr-2"></i>Memória em PDF</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary" id="btnConferir" disabled><i class="fas fa-check mr-1"></i> Conferir selecionados</button>
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle dropdown-toggle-split" id="btnConferirMais" style="flex:0 0 3rem;width:3rem" data-toggle="dropdown" aria-expanded="false" disabled><span class="sr-only">Conferir todos os filtrados</span></button>
                    <div class="dropdown-menu dropdown-menu-right"><a class="dropdown-item" href="#" id="btnConferirFiltrados">Conferir todos os filtrados</a></div>
                </div>
                <button type="button" class="btn btn-primary" id="btnCalcular" disabled><i class="fas fa-calculator mr-1"></i> Calcular</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card" id="cartao_estoque">
            <div class="card-body">
                <div class="d-flex flex-wrap align-items-end justify-content-between" style="gap:.75rem">
                    <div class="form-group mb-0" style="flex:1 1 280px;max-width:480px">
                        <label for="pessoa">CNPJ</label>
                        <select id="pessoa" class="form-control"></select>
                    </div>
                    <div class="d-flex flex-wrap" style="gap:.5rem" id="acoes_estoque"></div>
                </div>
                <div id="resumo_estoque" class="mt-3" aria-live="polite"><span class="text-muted">Carregando…</span></div>
            </div>
        </div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-estoque-abertura" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto, código ou NCM">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="CONFERIR">Para conferir</option>
                            <option value="SUGERIDO">Sugeridos</option>
                            <option value="CONFERIDO">Conferidos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_direito">Direito ao crédito</label>
                        <select id="filtro_direito" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="S">Com</option>
                            <option value="N">Sem</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_descricao">Descrição do estoque</label>
                        <select id="filtro_descricao" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do item, inclusive os que não aparecem na grid">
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
                <div id="datatable-list-estoque-abertura"></div>
            </div>
        </div>
    </div>
</div>
<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
