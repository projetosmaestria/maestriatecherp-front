<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Transferências entre setores</h1>
                <p>Produtos que saem do estoque de um setor e entram em outro: em aberto, efetuadas, canceladas e estornadas</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-transferencias-entre-setores', 'as transferências entre setores') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('053.04') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Relatório de cada transferência (selecionadas, até 10)</h6>
                        <a class="dropdown-item btn-imprimir-selecionadas" href="#"><i class="fas fa-print text-danger mr-2"></i>Imprimir as selecionadas</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('053.02') ?> href="<?= base_url('purchase/stock_transfers/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Nova transferência
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('053.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('053.02', 'data-aviso-copiar') ?>
    <?= bloqueio_permissao('053.04', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('053.05', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('053.05', 'data-aviso-estornar') ?>
    <?= bloqueio_permissao(['053.06', '053.11'], 'data-aviso-efetuar') ?> <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?>
    <?= bloqueio_permissao('051.01', 'data-aviso-movimentacao') ?> <?= bloqueio_permissao('052.01', 'data-aviso-relatorio-op') ?>>
    <div class="container-fluid">
        <div class="card mb-3">
            <div class="card-body py-2">
                <form id="form_bipar" class="d-flex flex-wrap align-items-center" style="gap:.5rem" onsubmit="return false" autocomplete="off">
                    <label for="campo_bipar" class="mb-0 font-weight-bold"><i class="fas fa-barcode mr-1" aria-hidden="true"></i>Receber pelo código de barras</label>
                    <input type="text" id="campo_bipar" class="form-control" style="max-width:14rem"
                        inputmode="numeric" maxlength="10" placeholder="Bipe a requisição" aria-describedby="bipar_ajuda">
                    <span id="bipar_status" class="small font-weight-bold" role="status" aria-live="polite"></span>
                    <small id="bipar_ajuda" class="text-muted w-100">Bipe o código de barras da requisição impressa: a transferência em aberto é efetuada (o estoque sai da origem e entra no destino) e você fica registrado como quem recebeu.</small>
                </form>
            </div>
        </div>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº, requerente, responsável, setor, histórico ou produto">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="A" selected>Em aberto</option>
                            <option value="E" data-rotulo="Efetuadas">Efetuadas</option>
                            <option value="C" data-rotulo="Canceladas">Canceladas</option>
                            <option value="X" data-rotulo="Estornadas">Estornadas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setores_situacao">Setores</label>
                        <select id="filtro_setores_situacao" class="form-control" title="Quais setores aparecem em Origem e Destino">
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="" selected>Todos os setores</option>
                            <?php foreach ($setores as $codigo => $s): ?>
                                <option value="<?= esc($codigo) ?>" data-ativo="<?= esc($s['ativo']) ?>"><?= esc($codigo . ' - ' . $s['nome'] . ($s['ativo'] === 'N' ? ' (inativo)' : '')) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_destino">Destino</label>
                        <select id="filtro_destino" class="form-control">
                            <option value="" selected>Todos os setores</option>
                            <?php foreach ($setores as $codigo => $s): ?>
                                <option value="<?= esc($codigo) ?>" data-ativo="<?= esc($s['ativo']) ?>"><?= esc($codigo . ' - ' . $s['nome'] . ($s['ativo'] === 'N' ? ' (inativo)' : '')) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_requerente">Requerente</label>
                        <select id="filtro_requerente" class="form-control">
                            <option value="" selected>Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da transferência, inclusive os que não aparecem na grid">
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
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
