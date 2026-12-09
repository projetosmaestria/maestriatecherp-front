<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Projetos > Horas > Carga de trabalho (dist/js/project/workload/index.js, cores em dist/css/carga_trabalho.css).
// Dados de GET /projeto_carga (pessoa × semana ou dia, todos os projetos) e /projeto_carga/detalhe (tarefas da célula).
?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Carga de trabalho</h1>
                <p>Horas que faltam das tarefas de todos os projetos, por pessoa e semana, sobre a capacidade de cada um.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-carga-de-trabalho', 'a carga de trabalho da equipe') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item cg-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item cg-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" id="cg_tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_colaborador_texto">Colaborador</label>
                        <div class="input-group">
                            <input type="text" id="filtro_colaborador_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarColaborador" title="Escolher o colaborador" aria-label="Escolher o colaborador"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control" title="Empresa dos feriados da jornada do colaborador (Horas > Capacidade da equipe)">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProjeto" title="Só as pessoas das tarefas do projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button>
                            </div>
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
                    <div class="form-group">
                        <label for="filtro_escala">Escala</label>
                        <select id="filtro_escala" class="form-control" data-segmentos>
                            <option value="semana" selected>Semana</option>
                            <option value="dia">Dia</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="cg_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group" role="group" aria-label="Período">
                            <button type="button" class="btn btn-outline-secondary" id="btnAnterior" title="Período anterior" aria-label="Período anterior"><i class="fas fa-chevron-left"></i></button>
                            <button type="button" class="btn btn-outline-secondary" id="btnHoje" title="Voltar ao período padrão a partir de hoje">Hoje</button>
                            <button type="button" class="btn btn-outline-secondary" id="btnProximo" title="Próximo período" aria-label="Próximo período"><i class="fas fa-chevron-right"></i></button>
                        </div>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Carga de trabalho">
            <div class="card-body p-3">
                <div id="cg_dica" class="ajuda mb-2">
                    Cada célula mostra as horas que faltam das tarefas (previstas menos apontadas) sobre a capacidade da pessoa no período.
                    Clique na célula para ver as tarefas.
                </div>
                <div id="cg_quadro" class="cg-quadro" aria-live="polite">
                    <div class="text-center text-muted py-5"><i class="fas fa-spinner fa-spin mr-1"></i> Calculando a carga...</div>
                </div>
                <div id="cg_legenda" class="cg-legenda"></div>
            </div>
        </section>
    </div>
</div>
<?= $this->endSection() ?>
