<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Projetos > Tarefas > Cronograma (dist/js/project/schedule/index.js, Gantt em dist/js/helpers/gantt.js e dist/css/gantt.css).
// Dados de GET /projeto_cronograma/:projeto (tarefas, dependências, caminho crítico, linha de base, feriados) e
// /projeto_cronograma/:projeto/equipe (capacidade e carga por pessoa e dia). Arrastar a barra: simular → prévia → aplicar.
?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Cronograma do projeto</h1>
                <p>Tarefas no tempo, com dependências, caminho crítico e linha de base, e a carga de cada pessoa da equipe.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cronograma-do-projeto', 'o cronograma do projeto') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1045.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Projeto e linha de base escolhidos</h6>
                        <a class="dropdown-item cr-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item cr-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('1023.07') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnLinhaBase">
                        <i class="fas fa-camera mr-1"></i> Linha de base
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item" href="#" id="btnGravarBase"><i class="fas fa-camera mr-2"></i>Gravar linha de base agora</a>
                        <a class="dropdown-item text-danger" href="#" id="btnExcluirBase"><i class="fas fa-trash-alt mr-2"></i>Excluir a linha de base escolhida</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" id="cr_tela" data-inicial="<?= esc(json_encode($inicial), 'attr') ?>"
    <?= bloqueio_permissao('1045.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('1023.07', 'data-aviso-linha-base') ?>
    <?= bloqueio_permissao('1045.05', 'data-aviso-relatorios') ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Projeto e visão">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="filtro_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_projeto_texto" class="form-control" readonly placeholder="Escolha o projeto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProjeto" title="Escolher o projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Visão</label>
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="tarefas" selected>Tarefas</option>
                            <option value="equipe">Equipe</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_escala">Escala</label>
                        <select id="filtro_escala" class="form-control" data-segmentos>
                            <option value="dia" selected>Dia</option>
                            <option value="semana">Semana</option>
                            <option value="mes">Mês</option>
                        </select>
                    </div>
                    <div class="form-group cr-so-tarefas">
                        <label for="filtro_base">Comparar com</label>
                        <select id="filtro_base" class="form-control">
                            <option value="0">Sem linha de base</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="cr_resumo" aria-live="polite"></div>
                    <div class="filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary cr-so-tarefas" id="btnCritico" aria-pressed="false" title="Destaca as tarefas sem folga: atrasar qualquer uma atrasa o projeto">
                            <i class="fas fa-route mr-1"></i> Caminho crítico
                        </button>
                        <button type="button" class="btn btn-outline-secondary" id="btnHoje" title="Rolar até hoje"><i class="far fa-calendar-check mr-1"></i> Hoje</button>
                        <a class="btn btn-outline-secondary" id="btnPainel" href="#" title="Painel do projeto"><i class="fas fa-chart-pie mr-1"></i> Painel</a>
                    </div>
                </form>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Cronograma">
            <div class="card-body p-3">
                <div id="cr_vazio" class="text-center text-muted py-5">
                    <i class="fas fa-project-diagram fa-2x mb-2 d-block" aria-hidden="true"></i>
                    Escolha o projeto para ver o cronograma.
                </div>
                <div id="cr_dica" class="ajuda mb-2" hidden></div>
                <div id="cr_gantt" hidden></div>
                <div id="cr_legenda" class="gantt-legenda" hidden></div>
            </div>
        </section>
    </div>
</div>
<?= $this->endSection() ?>
