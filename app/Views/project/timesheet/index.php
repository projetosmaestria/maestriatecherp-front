<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Apontamento de horas</h1>
                <p>Horas lançadas nas tarefas e atividades dos projetos, com aprovação, custo da mão de obra e fechamento do mês.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apontamento-de-horas', 'o apontamento de horas') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1046.06') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-outline-secondary" id="btnPeriodos" title="Fechar ou reabrir meses do apontamento">
                    <i class="fas fa-lock mr-1"></i> Períodos
                </button>
                <a href="<?= base_url('project/timesheet/week') ?>" class="btn btn-outline-secondary" title="Lançar horas na grade da semana e usar o cronômetro">
                    <i class="fas fa-calendar-week mr-1"></i> Minhas horas
                </a>
                <button <?= $pode['proprias'] || $pode['outros'] ? '' : bloqueio_permissao('1046.01') ?> type="button" class="btn btn-primary tn-novo" id="btnLancar">
                    <i class="fas fa-plus mr-1"></i> Lançar horas
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela"
    <?= bloqueio_permissao('1046.01', 'data-aviso-proprias') ?>
    <?= bloqueio_permissao('1046.02', 'data-aviso-outros') ?>
    <?= bloqueio_permissao('1046.03', 'data-aviso-aprovar') ?>
    <?= bloqueio_permissao('1046.04', 'data-aviso-custo') ?>
    <?= bloqueio_permissao('1046.05', 'data-aviso-reabrir') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="O que foi feito, projeto, tarefa ou pessoa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_inicio">De</label>
                        <input type="date" id="filtro_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_fim">Até</label>
                        <input type="date" id="filtro_fim" class="form-control">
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
                    <div class="form-group">
                        <label for="filtro_colaborador_texto">Colaborador</label>
                        <div class="input-group">
                            <input type="text" id="filtro_colaborador_texto" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_colaborador">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarColaborador" title="Escolher o colaborador" aria-label="Escolher o colaborador"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparColaborador" title="Todos" aria-label="Todos os colaboradores"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <?php foreach ($situacoes as $valor => $texto): ?>
                                <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_faturavel">Faturável</label>
                        <select id="filtro_faturavel" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do lançamento (origem, aprovação, custo...), inclusive os que não aparecem na grid">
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

        <section class="horas-totais" id="totais_horas" aria-label="Totais dos filtros" aria-live="polite"></section>

        <section class="card tn-card-grid" aria-label="Horas lançadas">
            <div class="card-body">
                <div class="horas-lote" id="barra_lote">
                    <span class="text-muted small" id="qtd_selecionados">Marque os lançamentos para aprovar, rejeitar ou remover vários de uma vez.</span>
                    <div class="horas-lote-botoes">
                        <button type="button" class="btn btn-sm btn-outline-success" id="btnAprovar" <?= $pode['aprovar'] ? 'disabled' : bloqueio_permissao('1046.03') ?>><i class="fas fa-check mr-1"></i> Aprovar</button>
                        <button type="button" class="btn btn-sm btn-outline-warning" id="btnRejeitar" <?= $pode['aprovar'] ? 'disabled' : bloqueio_permissao('1046.03') ?>><i class="fas fa-times mr-1"></i> Rejeitar</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btnVoltar" <?= $pode['aprovar'] ? 'disabled' : bloqueio_permissao('1046.03') ?> title="Voltar para lançado (desfaz a aprovação ou a rejeição)"><i class="fas fa-undo mr-1"></i> Voltar para lançado</button>
                        <button type="button" class="btn btn-sm btn-outline-danger" id="btnRemover" <?= $pode['proprias'] || $pode['outros'] ? 'disabled' : bloqueio_permissao('1046.01') ?>><i class="fas fa-trash-alt mr-1"></i> Remover</button>
                    </div>
                </div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
