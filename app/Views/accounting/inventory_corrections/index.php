<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Correção inventário SPED</h1>
                <p>Diferenças de quantidade dos inventários encerrados que vão para o bloco K280 do SPED: as geradas em Inventários e as lançadas à mão.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-correcao-inventario-sped', 'a correção do inventário SPED') ?>
                <button type="button" class="btn btn-outline-danger" data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled <?= bloqueio_permissao('096.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relação em PDF</a>
                    </div>
                </div>
                <a href="<?= base_url('accounting/inventory_corrections/create') ?>" class="btn btn-primary" <?= bloqueio_permissao('096.02') ?>>
                    <i class="fas fa-plus mr-1"></i> Nova correção
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('096.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-correcoes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto (código, descrição ou referência), número do inventário ou data">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_inventario">Inventário</label>
                        <input type="number" id="filtro_inventario" class="form-control" min="1" step="1" inputmode="numeric" placeholder="Número">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Entrada/Saída</label>
                        <select id="filtro_ent_sai" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Data da correção de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control" min="1901-01-01" max="2099-12-31">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento, do inventário e do produto, inclusive os que não aparecem na grid (fatores, tipo do produto, quantidade no inventário...)">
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
                <div id="datatable-list-corrections"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->section('delete_content') ?>
<div class="row col-sm-12">
    <p class="mb-2">Remover definitivamente o(s) lançamento(s) selecionado(s)?</p>
    <p class="text-muted small mb-0">Lançamentos já usados no bloco K do SPED não podem ser removidos; se algum selecionado estiver nessa situação, nenhum é removido.</p>
</div>
<?= $this->endSection() ?>
<?= $this->include('includes/modals/delete') ?>

<?= $this->endSection() ?>
