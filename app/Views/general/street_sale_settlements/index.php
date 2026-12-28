<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    #datatable-acertos tbody tr.situacao-I td:first-child { box-shadow: inset 4px 0 0 #2e86de; }
    #datatable-acertos tbody tr.situacao-F td:first-child { box-shadow: inset 4px 0 0 #2e9e4f; }
    .selo-acerto { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #fff4e5; color: #9a5b00; }
    .selo-acerto.I { background: #e6f0fa; color: #1f5f99; }
    .selo-acerto.F { background: #e6f4ea; color: #1e7b34; }
    .saldo-negativo { color: #c0392b; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Acerto de Venda Ambulante</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-acerto-de-venda-ambulante', 'o acerto de venda ambulante') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a href="<?= base_url('general/street_sale_settlements/create') ?>" class="btn btn-primary"><i class="fas fa-plus mr-1"></i> Novo acerto</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código do acerto, código ou nome do vendedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="d-block">Situação</label>
                        <div id="filtro_situacoes" class="d-flex flex-wrap" style="gap:.25rem 1rem"></div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do acerto, do vendedor, dos valores e dos produtos">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">O acerto confere o que o vendedor ambulante levou do setor, o que voltou (contagem) e as despesas, e chega ao saldo final. O faturamento do acerto finalizado é feito na nota fiscal do SAX desktop.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
