<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Endereços</h1>
                <p>Posições do estoque físico (prateleira, palete, gôndola) com os produtos guardados em cada uma, o endereço principal de cada produto e os pedidos de reposição.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-enderecos', 'os endereços do estoque') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1039.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('1039.02') ?> href="<?= base_url('purchase/addressing/create') ?>" class="btn btn-primary tn-novo">
                    <i class="fas fa-plus mr-1"></i> Novo endereço
                </a>
            </div>
        </header>
    </div>
</div>

<!-- Editar abre com Alterar (1039.03) ou só com Vincular produtos (1039.06), que altera só os produtos do endereço -->
<div class="content tela" <?= $permissoes['pode_alterar'] || $permissoes['pode_vincular'] ? '' : bloqueio_permissao('1039.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('1039.06', 'data-aviso-vincular') ?> <?= bloqueio_permissao('1039.07', 'data-aviso-repor') ?>
    <?= bloqueio_permissao('1040.01', 'data-aviso-abrir_area') ?> <?= bloqueio_permissao('1041.01', 'data-aviso-abrir_setor') ?>
    <?= bloqueio_permissao('1039.05', 'data-aviso-etiqueta') ?>
    data-pode-excluir="<?= $permissoes['pode_excluir'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-enderecos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome do endereço ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor_estoque">Setor de estoque</label>
                        <select id="filtro_setor_estoque" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_area">Área</label>
                        <select id="filtro_area" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor de endereçamento</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S">Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do endereço (inclusive produto vinculado e reposição), inclusive os que não aparecem na grid">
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

        <section class="card tn-card-grid" aria-label="Endereços">
            <div class="card-body">
                <!-- Ações sobre os endereços marcados na primeira coluna da grid (sem marcados, as etiquetas saem dos filtrados) -->
                <div class="d-flex flex-wrap align-items-center justify-content-end px-3 pt-2 mb-2" style="gap:.5rem">
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnEtiquetas" <?= bloqueio_permissao('1039.05') ?>
                        title="Etiquetas dos endereços marcados ou, sem marcados, dos filtrados (até 500 por vez; só os ativos)">
                        <i class="fas fa-tags mr-1"></i> <span>Imprimir etiquetas</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger tn-remover" <?= $permissoes['pode_excluir'] ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1039.04') ?>>
                        <i class="fas fa-trash-alt mr-1"></i> Remover selecionados
                    </button>
                </div>
                <div id="datatable-list-enderecos"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($permissoes['pode_excluir']): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente o(s) endereço(s) selecionado(s)?</p>
        <p class="text-muted small mb-0">Endereço com produtos ou com pedidos de reposição não pode ser removido: se algum dos selecionados estiver em uso, nenhum é removido. Nesse caso, inative o endereço.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
