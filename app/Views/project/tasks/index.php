<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $minhas ? 'Minhas tarefas' : 'Tarefas dos projetos' ?></h1>
                <p><?= $minhas
                    ? 'Tarefas em que você é o responsável ou auxiliar, dos projetos, do CRM, dos recebimentos e dos pagamentos, com prazo, situação e prioridade.'
                    : 'Tarefas, subtarefas e marcos dos projetos de que você participa, com responsável, auxiliares, prazos e situação.' ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-tarefas-de-projeto', 'as tarefas de projeto') ?>
                <div class="btn-group tn-exportar">
                    <button <?= $pode_exportar ? '' : bloqueio_permissao('1045.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao('1045.04') ?>>
                    <i class="fas fa-trash-alt mr-1"></i> Remover selecionadas
                </button>
                <a <?= bloqueio_permissao('1045.02') ?> href="<?= base_url('project/tasks/create') ?>" class="btn btn-primary tn-novo" id="btnNovaTarefa">
                    <i class="fas fa-plus mr-1"></i> Nova tarefa
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-minhas="<?= $minhas ? 1 : 0 ?>"
    <?= bloqueio_permissao('1045.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('1045.02', 'data-aviso-novo') ?>
    <?= bloqueio_permissao('1023.01', 'data-aviso-projeto') ?>
    data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_visao">Visão</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="lista" selected>Lista</option>
                            <option value="quadro">Quadro</option>
                            <option value="calendario">Calendário</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Tarefa, projeto ou código (12* = código exato)">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_projeto_texto" class="form-control" readonly placeholder="Todos os projetos">
                            <input type="hidden" id="filtro_projeto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProjeto" title="Escolher o projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProjeto" title="Todos os projetos" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <?php if ($minhas): ?>
                        <div class="form-group">
                            <label for="filtro_origem">Origem</label>
                            <select id="filtro_origem" class="form-control">
                                <option value="" selected>Todas</option>
                                <?php foreach ($origens as $valor => $texto): ?>
                                    <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_papel">Meu papel</label>
                            <select id="filtro_papel" class="form-control" data-segmentos>
                                <option value="" selected data-rotulo="Responsável ou auxiliar">Responsável ou auxiliar</option>
                                <option value="R" data-rotulo="Responsável">Sou o responsável</option>
                                <option value="A" data-rotulo="Auxiliar">Sou auxiliar</option>
                                <option value="I" data-rotulo="Acompanho">Acompanho (interessado)</option>
                            </select>
                        </div>
                    <?php else: ?>
                        <div class="form-group">
                            <label for="filtro_responsavel_texto">Responsável</label>
                            <div class="input-group">
                                <input type="text" id="filtro_responsavel_texto" class="form-control" readonly placeholder="Todos">
                                <input type="hidden" id="filtro_responsavel">
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarResponsavel" title="Escolher o responsável" aria-label="Escolher o responsável"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparResponsavel" title="Todos" aria-label="Todos os responsáveis"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="abertas" selected>Abertas</option>
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $valor => $texto): ?>
                                <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_prazo">Prazo</label>
                        <select id="filtro_prazo" class="form-control">
                            <option value="" selected>Todos</option>
                            <option value="vencidas">Vencidas</option>
                            <option value="hoje">Vencem hoje</option>
                            <option value="semana">Próximos 7 dias</option>
                            <option value="sem_prazo">Sem prazo</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_prioridade">Prioridade</label>
                        <select id="filtro_prioridade" class="form-control">
                            <option value="" selected>Todas</option>
                            <?php foreach (array_reverse($prioridades, true) as $valor => $texto): ?>
                                <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da tarefa (pessoas, prazos, atraso, dependências...), inclusive os que não aparecem na grid">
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
        <section class="card tn-card-grid" aria-label="Tarefas">
            <div class="card-body">
                <div id="opcoes_visao" class="pq-opcoes d-none" aria-label="Opções da visão">
                    <div class="custom-control custom-switch" data-visoes="quadro">
                        <input type="checkbox" class="custom-control-input" id="opcao_canceladas">
                        <label class="custom-control-label" for="opcao_canceladas">Mostrar canceladas</label>
                    </div>
                    <div class="custom-control custom-switch" data-visoes="quadro calendario">
                        <input type="checkbox" class="custom-control-input" id="opcao_principais">
                        <label class="custom-control-label" for="opcao_principais">Só tarefas principais</label>
                    </div>
                    <div class="pq-opcao-raias" data-visoes="quadro">
                        <label for="opcao_raias" class="mb-0">Raias</label>
                        <select id="opcao_raias" class="form-control form-control-sm">
                            <option value="" selected>Nenhuma</option>
                            <option value="projeto">Por projeto</option>
                            <option value="responsavel">Por responsável</option>
                        </select>
                    </div>
                    <span class="pq-dica text-muted small" data-visoes="quadro"><span class="d-none d-md-inline">Arraste o cartão para outra coluna para mudar a situação.</span><span class="d-md-none">Toque no cartão e mude a situação pela prévia ou por "Mais ações".</span> Concluídas: só as dos últimos 30 dias.</span>
                    <span class="pq-dica text-muted small" data-visoes="calendario">Arraste a barra para mudar as datas ou estique a ponta para mudar o prazo.</span>
                </div>
                <div id="grid-lista"></div>
                <div id="quadro-tarefas" class="d-none"></div>
                <div id="calendario-tarefas" class="d-none"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2">Remover definitivamente a(s) tarefa(s) selecionada(s)?</p>
        <p class="text-muted small mb-0">As subtarefas, as pessoas, as predecessoras e a linha do tempo das tarefas saem junto. Você só remove tarefas em que é o responsável, auxiliar ou quem criou, ou dos projetos de que é o responsável; se não puder remover alguma das selecionadas, nenhuma é removida.</p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
