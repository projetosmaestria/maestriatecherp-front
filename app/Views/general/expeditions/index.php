<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** Campo com busca (responsável, transportadora, região, sub-região): texto só de leitura + lupa + limpar. */
$busca = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-6', string $prefixo = 'rel_') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $prefixo . $id . '_texto">' . $rotulo . '</label>
    <div class="input-group">
        <input type="text" id="' . $prefixo . $id . '_texto" class="form-control campo-busca" readonly placeholder="Todos" data-busca-' . rtrim($prefixo, '_') . '="' . $id . '">
        <div class="input-group-append">
            <button type="button" class="btn btn-outline-secondary" data-busca-' . rtrim($prefixo, '_') . '="' . $id . '" aria-label="Buscar ' . strtolower($rotulo) . '"><i class="fas fa-search"></i></button>
            <button type="button" class="btn btn-outline-secondary" data-limpar-' . rtrim($prefixo, '_') . '="' . $id . '" aria-label="Limpar ' . strtolower($rotulo) . '"><i class="fas fa-times"></i></button>
        </div>
    </div>
</div></div>';
?>

<style>
    .situacao-exp { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; }
    .situacao-A { background: #e6f4ea; color: #1e7b34; }
    .situacao-E { background: #eceff3; color: #4b5563; }
    .filtro-situacoes .custom-control { margin-right: 1rem; }
    .campo-busca { background: #fff !important; cursor: pointer; }
    .filtro-periodo { display: flex; gap: .5rem; }
    .filtro-periodo input { min-width: 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Expedição</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-expedicao', 'as expedições') ?>
                <button type="button" class="btn btn-outline-danger" id="btnExcluirSelecionados" disabled <?= bloqueio_permissao('356.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> <span>Excluir selecionadas</span>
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
                <a <?= bloqueio_permissao('356.02') ?> href="<?= base_url('general/expeditions/create') ?>" class="btn btn-primary" id="btnNovo">
                    <i class="fas fa-plus mr-1"></i> Nova expedição
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('356.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('356.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('356.06', 'data-aviso-entregar') ?> <?= bloqueio_permissao('356.06', 'data-aviso-aguardar') ?> <?= bloqueio_permissao('356.05', 'data-aviso-canhotos') ?> <?= bloqueio_permissao('033.20', 'data-aviso-recuperar-xml') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Expedição, responsável, transportadora, placa, cliente, pedido ou nota">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Cadastro de / até</label>
                        <div class="filtro-periodo">
                            <input type="date" id="filtro_de" class="form-control" aria-label="Cadastro de">
                            <input type="date" id="filtro_ate" class="form-control" aria-label="Cadastro até">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_responsavel_texto">Responsável</label>
                        <div class="input-group">
                            <input type="text" id="filtro_responsavel_texto" class="form-control campo-busca" readonly placeholder="Todos" data-busca-filtro="responsavel">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" data-busca-filtro="responsavel" aria-label="Buscar responsável"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" data-limpar-filtro="responsavel" aria-label="Limpar responsável"><i class="fas fa-times"></i></button>
                            </div>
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
                <div class="filtro-situacoes d-flex flex-wrap align-items-center mb-1" id="filtro_situacoes" aria-label="Situações das expedições"></div>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <p class="ajuda mb-0 mt-1">A expedição junta as notas de uma entrega, com o responsável, a transportadora, o veículo e a ordem de entrega. Clique na linha para ver as notas.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('general/expeditions/modal_entrega') ?>

<!-- Relatório de expedições (TRel_Expedicoes) -->
<div class="modal fade" id="modal_relatorio" tabindex="-1" role="dialog" aria-labelledby="titulo_relatorio" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_relatorio">Relatório de expedições</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-12 col-md-6"><div class="form-group"><label for="rel_filial">Empresa</label><select id="rel_filial" class="form-control"><option value="">Todas</option></select></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label for="rel_de">Cadastro da expedição de</label><input type="date" id="rel_de" class="form-control"></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label for="rel_ate">até</label><input type="date" id="rel_ate" class="form-control"></div></div>
                </div>
                <div class="row">
                    <?= $busca('responsavel', 'Responsável') ?>
                    <?= $busca('transportadora', 'Transportadora') ?>
                    <?= $busca('regiao', 'Região') ?>
                    <?= $busca('subregiao', 'Sub-região') ?>
                </div>
                <div class="row">
                    <div class="col-12 col-md-4"><div class="form-group"><label for="rel_situacao">Situação</label>
                        <select id="rel_situacao" class="form-control"><option value="">Todas</option><option value="A">Aguardando entrega</option><option value="E">Entregue</option></select></div></div>
                    <div class="col-6 col-md-4"><div class="form-group"><label for="rel_agrupar">Agrupar por</label>
                        <select id="rel_agrupar" class="form-control"><option value="produto">Produto</option><option value="faturamento">Faturamento</option></select></div></div>
                    <div class="col-6 col-md-4"><div class="form-group"><label for="rel_formato">Gerar em</label>
                        <select id="rel_formato" class="form-control"><option value="pdf">PDF</option><option value="xlsx">Planilha Excel (XLSX)</option></select></div></div>
                </div>
                <p class="ajuda mb-0">O PDF vai até 2.000 linhas; para períodos maiores, gere a planilha.</p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_relatorio"><i class="fas fa-file-export mr-1"></i> Gerar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
