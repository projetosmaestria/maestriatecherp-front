<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Transações</h1>
                <p>Operações fiscais de cada empresa (venda, compra, devolução, transferência…) usadas em notas, pedidos e PDV.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-transacoes', 'o cadastro de transações') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('035.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('035.02') ?> href="<?= base_url('general/transactions/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Nova transação
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('035.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('035.02', 'data-aviso-duplicar') ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-transacoes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, natureza da operação ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Entrada/Saída</label>
                        <!-- data-segmentos: vira seletor segmentado (dist/js/helpers/segmentos.js); o JS da listagem continua lendo este select -->
                        <select id="filtro_ent_sai" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                            <?php foreach ($tipos as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativa">Situação</label>
                        <select id="filtro_ativa" class="form-control" data-segmentos>
                            <option value="S" selected>Ativas</option>
                            <option value="N">Inativas</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da transação, inclusive os que não aparecem na grid">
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
        </section>

        <section class="card tn-card-grid" aria-label="Transações">
            <div class="card-body">
                <!-- Ações sobre as transações marcadas na primeira coluna da grid -->
                <div class="d-flex flex-wrap align-items-center justify-content-end px-3 pt-2 mb-2">
                    <button type="button" class="btn btn-sm btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('035.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                    </button>
                </div>
                <div id="datatable-list-transactions"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) transação(ões) selecionada(s)?</p>
        <p class="text-muted small mb-0">Transações usadas em notas, pedidos, MDF-e, PDV, integrações ou SPED não podem ser removidas: se alguma das selecionadas estiver em uso, nenhuma é removida. Nesses casos, inative o cadastro.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
