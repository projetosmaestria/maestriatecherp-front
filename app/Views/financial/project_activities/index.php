<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Atividades do projeto</h1>
                <p>Etapas de cada projeto (obra), com prazos, esforço, custos e o movimento financeiro.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-atividades-do-projeto', 'o cadastro de atividades do projeto') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1033.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1033.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <a <?= bloqueio_permissao('1033.02') ?> href="<?= base_url($rota . '/create') ?>" class="btn btn-primary tn-novo" id="btnNovaAtividade">
                    <i class="fas fa-plus mr-1"></i> Nova atividade
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-rota="<?= esc($rota, 'attr') ?>" <?= bloqueio_permissao('1033.03', 'data-aviso-alterar') ?> data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Atividade, projeto ou código (12* = código exato)">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_projeto_texto">Projeto (obra)</label>
                        <div class="input-group">
                            <input type="text" id="filtro_projeto_texto" class="form-control" readonly placeholder="Todos os projetos">
                            <input type="hidden" id="filtro_projeto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProjeto" title="Escolher o projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProjeto" title="Todos os projetos" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_andamento">Andamento</label>
                        <select id="filtro_andamento" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="N" data-rotulo="Não iniciadas">Não iniciadas</option>
                            <option value="A" data-rotulo="Em andamento">Em andamento</option>
                            <option value="C" data-rotulo="Concluídas">Concluídas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da atividade (prazos, esforço, custos, projeto, movimento...), inclusive os que não aparecem na grid">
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
        <section class="card tn-card-grid" aria-label="Atividades do projeto">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) atividade(s) selecionada(s)?</p>
        <p class="text-muted small mb-0">Atividades usadas em contas a pagar/receber, rateios, pedidos, compras, fornecedores, produtos ou outros cadastros não podem ser removidas. Se alguma selecionada estiver em uso, nenhuma é removida.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
