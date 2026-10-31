<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Posição do cliente: só o que é exclusivo desta tela */
    .pc-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .pc-linha > .card { margin-bottom: 0; min-width: 0; }
    .pc-grafico { position: relative; height: 260px; }
    .pc-tabela td, .pc-tabela th { white-space: nowrap; }
    .pc-tabela td:first-child { white-space: normal; }
    .pc-aberto { display: grid; grid-template-columns: repeat(3, 1fr); gap: .5rem; }
    @media (max-width: 576px) { .pc-aberto { grid-template-columns: 1fr; } .pc-grafico { height: 220px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1 id="pc_titulo">Posição do cliente</h1>
                <small class="text-muted" id="pc_subtitulo">Carregando…</small>
            </div>
            <div class="tela-acoes">
                <a href="<?= base_url('general/clients') ?>" class="btn btn-light border"><i class="fas fa-arrow-left mr-1"></i> Clientes</a>
                <a href="<?= base_url('general/clients/view/' . $id) ?>" class="btn btn-outline-primary"><i class="fas fa-external-link-alt mr-1"></i> Abrir cadastro</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-cliente="<?= (int) $id ?>"
    <?= bloqueio_permissao('017.03', 'data-aviso-orcamentos') ?> <?= bloqueio_permissao('017.04', 'data-aviso-os') ?>
    <?= !has_permission('019.03') && !has_permission('019.04') ? bloqueio_permissao('019.03', 'data-aviso-pedidos') : '' ?>>
    <div class="container-fluid">
        <div id="pc_erro" class="alert alert-warning d-none" role="alert"></div>
        <div id="pc_painel">
            <div class="kpis mb-3" id="pc_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Compras por mês <small class="text-muted">· últimos 12 meses, notas de venda</small></h2></div>
                <div class="card-body"><div class="pc-grafico"><canvas id="pc_grafico" role="img" aria-label="Valor comprado pelo cliente em cada mês"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title">Em aberto</h2></div>
                <div class="card-body"><div class="pc-aberto" id="pc_aberto"></div></div>
            </div>

            <div class="pc-linha mb-3">
                <div class="card" style="flex: 3 1 520px">
                    <div class="card-header"><h2 class="card-title">Produtos mais comprados <small class="text-muted">· 12 meses</small></h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="pc_produtos"></div></div>
                </div>
                <div class="card" style="flex: 2 1 340px">
                    <div class="card-header"><h2 class="card-title">Últimas notas</h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="pc_notas"></div></div>
                </div>
            </div>
            <p class="text-muted small">Compras: notas de venda não canceladas do cliente. Em aberto: orçamentos e ordens de serviço em aberto e pedidos aprovados ainda não faturados por inteiro. Financeiro: títulos do contas a receber em aberto (exige a permissão de consultar recebimentos).</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
