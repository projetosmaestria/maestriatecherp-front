<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** Campo com busca do relatório (responsável, transportadora, região, sub-região): texto só de leitura + lupa + limpar. */
$busca = fn(string $id, string $rotulo) => '<div class="col-12 col-md-6"><div class="form-group">
    <label for="rel_' . $id . '_texto">' . $rotulo . '</label>
    <div class="input-group">
        <input type="text" id="rel_' . $id . '_texto" class="form-control campo-busca" readonly placeholder="Todos" data-busca-rel="' . $id . '">
        <div class="input-group-append">
            <button type="button" class="btn btn-outline-secondary" data-busca-rel="' . $id . '" aria-label="Buscar ' . strtolower($rotulo) . '"><i class="fas fa-search"></i></button>
            <button type="button" class="btn btn-outline-secondary" data-limpar-rel="' . $id . '" aria-label="Limpar ' . strtolower($rotulo) . '"><i class="fas fa-times"></i></button>
        </div>
    </div>
</div></div>';
?>

<style>
    .situacao-mapa { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; }
    .situacao-A { background: #fff4e0; color: #9a5b00; }
    .situacao-E { background: #e6f4ea; color: #1e7b34; }
    .filtro-situacoes .custom-control { margin-right: 1rem; }
    .campo-busca { background: #fff !important; cursor: pointer; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Mapa de carga</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-mapa-de-carga', 'os mapas de carga') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled <?= bloqueio_permissao('356.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionados</span>
                </button>
                <button type="button" class="btn btn-outline-secondary" id="btnRelatorio" <?= bloqueio_permissao('356.05') ?>>
                    <i class="fas fa-chart-bar mr-1"></i> Relatório
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('356.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('356.02') ?> href="<?= base_url('general/load_maps/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Novo mapa
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('356.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('356.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('356.06', 'data-aviso-entregar') ?> <?= bloqueio_permissao('356.06', 'data-aviso-aguardar') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Mapa, responsável, transportadora ou placa">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições: situação, cadastro, responsável, transportadora, placa e vendedor">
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
                <div class="filtro-situacoes d-flex flex-wrap align-items-center mb-1" id="filtro_situacoes" aria-label="Situações dos mapas"></div>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">O mapa de carga junta os pedidos de uma entrega, com o responsável, a transportadora, o veículo e a ordem de entrega. Clique na linha para ver os pedidos do mapa.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<!-- Relatório de mapas de carga (TRel_MapaCarga) -->
<div class="modal fade" id="modal_relatorio" tabindex="-1" role="dialog" aria-labelledby="titulo_relatorio" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_relatorio">Relatório de mapas de carga</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-12 col-md-6"><div class="form-group"><label for="rel_filial">Empresa</label><select id="rel_filial" class="form-control"><option value="">Todas</option></select></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label for="rel_de">Cadastro do mapa de</label><input type="date" id="rel_de" class="form-control"></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label for="rel_ate">até</label><input type="date" id="rel_ate" class="form-control"></div></div>
                </div>
                <div class="row">
                    <?= $busca('responsavel', 'Responsável') ?>
                    <?= $busca('transportadora', 'Transportadora') ?>
                    <?= $busca('regiao', 'Região') ?>
                    <?= $busca('subregiao', 'Sub-região') ?>
                </div>
                <div class="row">
                    <div class="col-6"><div class="form-group"><label for="rel_situacao">Situação</label>
                        <select id="rel_situacao" class="form-control"><option value="">Todas</option><option value="A">Aguardando entrega</option><option value="E">Entregue</option></select></div></div>
                    <div class="col-6"><div class="form-group"><label for="rel_agrupar">Agrupar por</label>
                        <select id="rel_agrupar" class="form-control"><option value="pedido">Pedido</option><option value="produto">Produto</option></select></div></div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_relatorio"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
