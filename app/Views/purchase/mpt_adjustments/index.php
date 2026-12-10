<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Acertos MPT</h1>
                <p>Mercadoria em poder de terceiros: movimentos e saldos por produto de cada cliente ou fornecedor, com os acertos manuais</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-acertos-mpt', 'os acertos MPT') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('324.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('324.02') ?> href="<?= base_url('purchase/mpt_adjustments/create') ?>" id="btn_novo_acerto" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo acerto
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo-inicial="<?= esc($tipo ?? '') ?>" <?= bloqueio_permissao('324.02', 'data-aviso-estornar') ?> <?= bloqueio_permissao('001.01', 'data-aviso-cliente') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?> <?= bloqueio_permissao('033.01', 'data-aviso-nota') ?> <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_cli_for">Mercadoria de</label>
                        <select id="filtro_cli_for" class="form-control" data-segmentos>
                            <?php foreach (\App\Controllers\Purchase\Mpt_adjustments::TIPOS as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Ver</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="movimentos">Movimentos</option>
                            <option value="saldos">Saldos por produto</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente/fornecedor, produto, código, nota ou histórico">
                        </div>
                    </div>
                    <div class="form-group so-movimentos">
                        <label for="filtro_origem">Origem</label>
                        <select id="filtro_origem" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <?php foreach ($origens as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>" data-rotulo="<?= esc($valor === 'acerto' ? 'Acertos' : 'Notas') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group so-movimentos">
                        <label for="filtro_ent_sai">Entrada/saída</label>
                        <select id="filtro_ent_sai" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group so-movimentos">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="" selected>Todas</option>
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group so-movimentos">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group so-movimentos">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group so-saldos d-none">
                        <label for="filtro_saldo">Mostrar</label>
                        <select id="filtro_saldo" class="form-control" data-segmentos>
                            <option value="" selected>Só com saldo</option>
                            <option value="todos">Inclusive zerados</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group so-movimentos">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do movimento, do cliente/fornecedor ou do produto, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary so-movimentos" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado so-movimentos"></div>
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
