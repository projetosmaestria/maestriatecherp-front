<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Roteiros de produção</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-roteiros-de-producao', 'o cadastro de roteiros de produção') ?>
                <button type="button" class="btn btn-outline-danger" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1007.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1007.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1007.02') ?> href="<?= base_url('ppcp/routings/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo roteiro
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1007.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1007.02', 'data-aviso-novo') ?> data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-roteiros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto, grupo, referência, etapa ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Roteiro para</label>
                        <select id="filtro_tipo" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="P">Produto</option>
                            <option value="G" data-rotulo="Grupo">Grupo de produtos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo de produtos</label>
                        <select id="filtro_grupo" class="form-control" title="Roteiros do grupo e dos produtos do grupo">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor de estoque</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_celula">Célula de trabalho</label>
                        <select id="filtro_celula" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_uso">Uso em OPs</label>
                        <select id="filtro_uso" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <?php foreach ($usos as $valor => $nome): ?>
                                <option value="<?= esc($valor, 'attr') ?>" data-rotulo="<?= $valor === 'abertas' ? 'Com OP aberta' : 'Nunca usados' ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do roteiro, inclusive os que não aparecem na grid">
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
            <div class="card-body pt-0">
                <div id="datatable-list-routings"></div>
            </div>
        </div>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) roteiro(s) selecionado(s) e as etapas deles?</p>
        <p class="text-muted small mb-0">Roteiros com ordem de produção em aberto ou com apontamento nas operações geradas a partir deles não podem ser removidos; nesse caso nenhum dos selecionados é removido. As OPs já geradas guardam uma cópia das etapas. Ao remover um roteiro de grupo, os produtos do grupo sem roteiro próprio passam a usar outro roteiro do grupo ou ficam sem roteiro (o aviso aparece antes de confirmar).</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
