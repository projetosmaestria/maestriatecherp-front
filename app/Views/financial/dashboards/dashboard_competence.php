<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Dashboards > Dashboard Competência (722). Montado por public/dist/js/financial/dashboards/dashboard_competence.js
 * com GET /dashboard_competence, o mesmo cálculo do DRE Gerencial e das Competências anuais.
 */
$mesAtual = (int) date('n');
$anoAtual = (int) date('Y');
?>

<style>
    /* Dashboard Competência: só o que é exclusivo desta tela */
    .dc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .dc-linha > .card { margin-bottom: 0; min-width: 0; }
    .dc-grafico { position: relative; height: 360px; }
    .dc-arvore td { vertical-align: middle; }
    .dc-arvore td.dc-valor { white-space: nowrap; }
    .dc-plano { display: flex; align-items: center; gap: .35rem; }
    .dc-alternar { border: 0; background: transparent; width: 1.6rem; height: 1.6rem; padding: 0; border-radius: .3rem; color: var(--tn-texto-2); flex: none; }
    .dc-alternar:hover, .dc-alternar:focus-visible { background: rgba(55, 82, 101, .1); color: inherit; }
    .dc-espaco { display: inline-block; width: 1.6rem; flex: none; }
    .dc-codigo { font-variant-numeric: tabular-nums; color: var(--tn-texto-2); font-size: .82rem; margin-right: .25rem; }
    .dc-nivel-1 .grid-titulo { font-weight: 700; }
    .dc-negativo { color: var(--tn-erro); }
    @media (max-width: 576px) { .dc-grafico { height: 280px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard Competência</h1>
                <p>Receitas, despesas e resultado do mês por plano financeiro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-competencia', 'o Dashboard Competência') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('723.01') ?> href="<?= base_url('financial/annual_competent') ?>" class="btn btn-outline-secondary"><i class="fas fa-calendar-alt mr-1"></i> Visão anual</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="dc_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="dc_mes">Mês</label>
                        <select id="dc_mes" class="form-control">
                            <?php foreach ($meses as $numero => $nome) : ?>
                                <option value="<?= str_pad((string) $numero, 2, '0', STR_PAD_LEFT) ?>" <?= $numero === $mesAtual ? 'selected' : '' ?>><?= ucfirst($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="dc_ano">Ano</label>
                        <select id="dc_ano" class="form-control">
                            <?php for ($ano = $anoAtual + 1; $ano >= $anoAtual - 6; $ano--) : ?>
                                <option value="<?= $ano ?>" <?= $ano === $anoAtual ? 'selected' : '' ?>><?= $ano ?></option>
                            <?php endfor ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="dc_filial">Empresa</label>
                        <select id="dc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="dc_projeto_texto">Projeto</label>
                        <div class="input-group">
                            <input type="hidden" id="dc_projeto">
                            <input type="text" id="dc_projeto_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="dc_buscar_projeto" aria-label="Buscar projeto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="dc_limpar_projeto" aria-label="Todos os projetos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="dc_regime">Considerar</label>
                        <select id="dc_regime" class="form-control" data-segmentos>
                            <option value="N" selected>Competência</option>
                            <option value="S" data-rotulo="Pagamento">Data do pagamento</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="dc_planos">Planos</label>
                        <select id="dc_planos" class="form-control" data-segmentos>
                            <option value="N" selected>Com valor</option>
                            <option value="S">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="dc_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="dc_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="dc_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="dc_painel">
            <div class="kpis mb-3" id="dc_kpis"></div>

            <div class="dc-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                        <h2 class="card-title">Planos financeiros</h2>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Níveis do plano financeiro">
                            <button type="button" class="btn btn-outline-secondary" id="dc_expandir"><i class="fas fa-plus-square mr-1"></i> Expandir todos</button>
                            <button type="button" class="btn btn-outline-secondary" id="dc_recolher"><i class="fas fa-minus-square mr-1"></i> Recolher</button>
                        </div>
                    </div>
                    <div class="card-body p-0"><div class="table-responsive" id="dc_arvore"></div></div>
                </div>
                <div class="card" style="flex: 2 1 340px">
                    <div class="card-header"><h2 class="card-title">Maiores despesas</h2></div>
                    <div class="card-body"><div class="dc-grafico"><canvas id="dc_grafico_despesas" role="img" aria-label="Planos financeiros com as maiores despesas do mês"></canvas></div></div>
                </div>
            </div>

            <p class="text-muted small">
                O mesmo cálculo do DRE Gerencial e das Competências anuais: títulos a receber (receitas) e a pagar (despesas) do mês, pela competência do título
                ou, em "Data do pagamento", pelo valor pago no mês. Título com rateio conta pelo plano de cada rateio. Cancelamentos e devoluções abatem a receita.
                Cada plano soma os planos abaixo dele.
            </p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
