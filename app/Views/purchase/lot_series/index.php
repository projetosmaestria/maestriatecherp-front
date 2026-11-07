<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Lotes e séries</h1>
                <p>Saldo de cada lote e série por setor, validade e rastreio das entradas e saídas</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-lotes-e-series', 'os lotes e séries') ?>
                <button type="button" class="btn btn-outline-secondary" id="btnDivergencias" title="Produtos com lote em que o saldo do setor é diferente da soma dos lotes">
                    <i class="fas fa-balance-scale mr-1"></i> Divergências <span class="badge badge-danger d-none" id="qtd_divergencias"></span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('059.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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

<div class="content tela" <?= bloqueio_permissao('009.01', 'data-aviso-produto') ?> <?= bloqueio_permissao('051.01', 'data-aviso-movimentacao') ?>
    <?= bloqueio_permissao('033.01', 'data-aviso-nota') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Lote, série, produto, referência ou fornecedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="" selected>Todos os setores</option>
                            <?php foreach ($setores as $codigo => $nome): ?>
                                <option value="<?= esc($codigo) ?>"><?= esc($codigo . ' - ' . $nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_saldo">Saldo</label>
                        <select id="filtro_saldo" class="form-control" data-segmentos>
                            <?php foreach ($saldos as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>" <?= $valor === 'com_saldo' ? 'selected' : '' ?>><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_validade">Validade</label>
                        <select id="filtro_validade" class="form-control">
                            <option value="" selected>Todas</option>
                            <?php foreach ($validades as $valor => $rotulo): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_divergencia">Divergência</label>
                        <select id="filtro_divergencia" class="form-control" data-segmentos>
                            <option value="" selected data-rotulo="Todos">Todos</option>
                            <option value="S" data-rotulo="Só com">Só com divergência</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lote ou do produto, inclusive os que não aparecem na grid">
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
