<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Minhas horas</h1>
                <p>Lance as horas da semana por tarefa e dia, ou use o cronômetro enquanto trabalha.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-apontamento-de-horas', 'o apontamento de horas') ?>
                <a href="<?= base_url('project/timesheet') ?>" class="btn btn-outline-secondary"><i class="fas fa-list mr-1"></i> Todos os lançamentos</a>
                <button <?= $pode['proprias'] || $pode['outros'] ? '' : bloqueio_permissao('1046.01') ?> type="button" class="btn btn-primary tn-novo" id="btnLancar">
                    <i class="fas fa-plus mr-1"></i> Lançar horas
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela"
    <?= bloqueio_permissao('1046.01', 'data-aviso-proprias') ?>
    <?= bloqueio_permissao('1046.02', 'data-aviso-outros') ?>>
    <div class="container-fluid">
        <section class="card cronometro-card" id="cronometro" aria-label="Cronômetro" aria-live="polite"></section>

        <section class="card tn-card-filtros" aria-label="Semana">
            <div class="card-body">
                <div class="semana-barra">
                    <div class="btn-group" role="group" aria-label="Trocar de semana">
                        <button type="button" class="btn btn-outline-secondary" id="btnSemanaAnterior" title="Semana anterior" aria-label="Semana anterior"><i class="fas fa-chevron-left"></i></button>
                        <button type="button" class="btn btn-outline-secondary" id="btnSemanaAtual">Esta semana</button>
                        <button type="button" class="btn btn-outline-secondary" id="btnSemanaProxima" title="Próxima semana" aria-label="Próxima semana"><i class="fas fa-chevron-right"></i></button>
                    </div>
                    <h2 class="semana-titulo" id="semana_titulo"></h2>
                    <div class="semana-pessoa">
                        <label for="semana_colaborador_texto" class="sr-only">Colaborador</label>
                        <div class="input-group">
                            <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-user"></i></span></div>
                            <input type="text" id="semana_colaborador_texto" class="form-control" readonly>
                            <input type="hidden" id="semana_colaborador">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnSemanaColaborador" title="Ver a semana de outra pessoa" aria-label="Ver a semana de outra pessoa"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                </div>
                <div id="semana_grade" class="semana-grade"></div>
                <div class="semana-rodape">
                    <button type="button" class="btn btn-outline-primary btn-sm" id="btnAdicionarLinha"><i class="fas fa-plus mr-1"></i> Adicionar tarefa</button>
                    <small class="text-muted" id="semana_legenda">Digite as horas como 1:30, 1h30 ou 1,5. Os lançamentos com horário (cronômetro, início e fim) aparecem somados abaixo de cada célula e são alterados em Todos os lançamentos.</small>
                </div>
            </div>
        </section>
    </div>
</div>

<div class="barra-acoes" id="barra_semana">
    <span class="barra-acoes-info text-muted small" id="semana_situacao"></span>
    <button type="button" class="btn btn-light border" id="btnDescartarSemana" disabled>Descartar alterações</button>
    <button type="button" class="btn btn-primary" id="btnSalvarSemana" disabled><i class="fas fa-check mr-1"></i> Salvar semana</button>
</div>

<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
