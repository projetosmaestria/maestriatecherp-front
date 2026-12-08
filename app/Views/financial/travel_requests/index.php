<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    /* Faixa da situação na primeira coluna, como as cores da grid do desktop */
    #datatable-viagens-lista tr.linha-aguardando > td:first-child { box-shadow: inset 3px 0 0 #ef6c00; }
    #datatable-viagens-lista tr.linha-aprovada > td:first-child { box-shadow: inset 3px 0 0 #2e7d32; }
    #datatable-viagens-lista tr.linha-rejeitada > td:first-child { box-shadow: inset 3px 0 0 #c62828; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Solicitação de viagem</h1>
                <p>Viagens pedidas pelos colaboradores, com as despesas previstas. Quem aprova gera o adiantamento no contas a pagar, já pago pela conta escolhida.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-solicitacao-de-viagem', 'a solicitação de viagem') ?>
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
                <a <?= bloqueio_permissao('201.04') ?> href="<?= base_url('financial/travel_requests/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Nova solicitação
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('201.01', 'data-aviso-aprovar') ?> <?= bloqueio_permissao('201.04', 'data-aviso-solicitar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Solicitante, destino, código ou empresa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_status">Situação</label>
                        <select id="filtro_status" class="form-control" data-segmentos>
                            <option value="AGUARDANDO">Aguardando</option>
                            <option value="APROVADA">Aprovadas</option>
                            <option value="REJEITADA">Rejeitadas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control"><option value="">(Todas)</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_saida_de">Saída de</label>
                        <input type="date" id="filtro_saida_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_saida_ate">até</label>
                        <input type="date" id="filtro_saida_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_adiantamento">Adiantamento</label>
                        <select id="filtro_adiantamento" class="form-control">
                            <option value="">Todos</option>
                            <option value="S">Com adiantamento</option>
                            <option value="N">Sem adiantamento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_veiculo">Veículo</label>
                        <select id="filtro_veiculo" class="form-control">
                            <option value="">Todos</option>
                            <option value="S">Com veículo</option>
                            <option value="N">Sem veículo</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="grupo_visao">
                        <label for="filtro_visao">Solicitações</label>
                        <select id="filtro_visao" class="form-control">
                            <option value="">De todos</option>
                            <option value="minhas">Só as minhas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da solicitação">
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
                        <button type="button" id="btnExcluirSelecionados" class="btn btn-outline-danger d-none" <?= bloqueio_permissao('201.04') ?>>
                            <i class="fas fa-trash-alt mr-1"></i> <span>Excluir</span>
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
