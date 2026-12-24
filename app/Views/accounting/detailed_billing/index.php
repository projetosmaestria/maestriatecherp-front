<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Faturamento detalhado</h1>
                <p>Notas de entrada e de saída do período, com os valores e os impostos de cada uma.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-faturamento-detalhado', 'o faturamento detalhado') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header" id="exportar_quais">Notas dos filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('033.01', 'data-aviso-abrir') ?> <?= bloqueio_permissao('001.01', 'data-aviso-cliente') ?> <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-faturamento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número da nota, nome ou CPF/CNPJ">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial" class="obrigatorio">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final" class="obrigatorio">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_operacao">Notas</label>
                        <select id="filtro_operacao" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo da transação</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cancelada">Canceladas</label>
                        <select id="filtro_cancelada" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Mostrar">Mostrar</option>
                            <option value="N" data-rotulo="Ocultar">Sem as canceladas</option>
                            <option value="S" data-rotulo="Só elas">Só canceladas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da nota, inclusive os que não aparecem na grid">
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
        <div class="alert alert-warning d-none" id="aviso_divergencia"></div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-faturamento"></div>
            </div>
        </div>
        <div class="card d-none" id="card_totais">
            <div class="card-body">
                <h2 class="h6 mb-1">Totais dos filtros</h2>
                <p class="ajuda mb-2">As notas canceladas aparecem na lista e não entram nos totais.</p>
                <div id="totais_faturamento"></div>
                <button type="button" class="btn btn-light border btn-sm mt-2" id="btnTodosTotais" aria-expanded="false"></button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
