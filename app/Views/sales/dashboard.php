<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Tela inicial de Vendas (painel "Visão comercial"): só o que é exclusivo desta tela */
    .pv-atalhos { display: flex; flex-wrap: wrap; gap: .6rem; }
    .pv-atalhos .btn { min-height: 46px; display: inline-flex; align-items: center; font-weight: 600; }
    .pv-filtros { display: flex; flex-wrap: wrap; align-items: flex-end; gap: .75rem 1rem; }
    .pv-filtros .form-group { margin-bottom: 0; flex: 1 1 170px; }
    .pv-filtros .pv-escopo { flex: 2 1 330px; }
    .pv-linha { display: flex; flex-wrap: wrap; gap: 1rem; }
    .pv-linha > .card { margin-bottom: 0; min-width: 0; }
    .pv-grafico { position: relative; height: 270px; }
    .pv-grafico-meio { position: relative; height: 170px; }
    .pv-grafico-rotulo { font-size: .8rem; font-weight: 600; color: #4b5563; margin: 0 0 .25rem; }
    .pv-hoje { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .6rem; }
    .pv-hoje a { display: flex; align-items: center; gap: .75rem; min-height: 56px; padding: .6rem .85rem; border: 1px solid #e2e7ee; border-radius: .5rem; background: #f8fafc; color: #1f2937; text-decoration: none; }
    .pv-hoje a:hover { background: #eef5ff; }
    .pv-hoje .pv-num { flex: 0 0 auto; min-width: 44px; height: 44px; padding: 0 .5rem; border-radius: .5rem; color: #fff; font-size: 1.2rem; font-weight: 700; display: flex; align-items: center; justify-content: center; }
    .pv-tabela td, .pv-tabela th { white-space: nowrap; }
    .pv-tabela td:first-child { white-space: normal; }
    @media (max-width: 576px) {
        .pv-grafico { height: 230px; }
        .pv-grafico-meio { height: 150px; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= empty($crm) ? 'Vendas' : 'Dashboard de vendas' ?></h1>
                <small class="text-muted">Visão comercial · faturamento das notas emitidas</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-tela-inicial-de-vendas', 'a tela inicial de Vendas') ?>
            </div>
        </div>
        <?php if (empty($crm)): // No CRM e BI só o painel, sem os atalhos de cadastro de vendas ?>
        <nav class="pv-atalhos mt-3" aria-label="Atalhos de vendas">
            <a <?= bloqueio_permissao('017.05') ?> href="<?= base_url('sales/budget') ?>" class="btn btn-primary"><i class="fas fa-plus mr-2"></i>Novo orçamento</a>
            <a <?= bloqueio_permissao('017.05') ?> href="<?= base_url('sales/budget?tipo=3') ?>" class="btn btn-primary"><i class="fas fa-plus mr-2"></i>Nova OS</a>
            <a <?= bloqueio_permissao(['017.05', '017.11']) ?> href="<?= base_url('sales/budget') ?>" class="btn btn-primary" title="Lance os itens e use Salvar e finalizar"><i class="fas fa-plus mr-2"></i>Novo pedido</a>
            <a <?= bloqueio_permissao('019.03') ?> href="<?= base_url('general/sales') ?>" class="btn btn-outline-secondary bg-white">Pedidos</a>
            <a <?= bloqueio_permissao('017.03') ?> href="<?= base_url('general/quotes') ?>" class="btn btn-outline-secondary bg-white">Orçamentos</a>
            <a <?= bloqueio_permissao('017.04') ?> href="<?= base_url('general/work_orders') ?>" class="btn btn-outline-secondary bg-white">Ordens de serviço</a>
            <a <?= bloqueio_permissao('001.01') ?> href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary bg-white">Clientes</a>
            <a <?= bloqueio_permissao('721.01') ?> href="<?= base_url('sales/dashboard_sellers') ?>" class="btn btn-outline-secondary bg-white">Dashboard vendedores</a>
        </nav>
        <?php endif ?>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body">
                <form id="pv-filtros" class="pv-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="pv_periodo">Período</label>
                        <select id="pv_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="pv_datas">
                        <label for="pv_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="pv_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="pv_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="pv_filial">Empresa</label>
                        <select id="pv_filial" class="form-control"><option value="">Todas as minhas</option></select>
                    </div>
                    <div class="form-group pv-escopo">
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Vendas de</span>
                        <div class="pilulas" role="group" aria-label="Escopo das vendas">
                            <button type="button" class="btn btn-outline-secondary pv-escopo-btn" data-escopo="minhas">Minhas vendas</button>
                            <button type="button" class="btn btn-outline-secondary pv-escopo-btn" data-escopo="departamento" <?= bloqueio_permissao(['394.02'], 'data-aviso') ?>>Meu departamento</button>
                            <button type="button" class="btn btn-outline-secondary pv-escopo-btn" data-escopo="todos" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                        </div>
                    </div>
<div class="form-group">
                        <span class="d-block font-weight-bold mb-1" style="font-size:.85rem;color:#4b5563">Indicadores de</span>
                        <div class="pilulas" role="group" aria-label="Base dos indicadores">
                            <button type="button" class="btn btn-outline-secondary pv-base-btn" data-base="tudo" title="Total das notas: produtos, serviços, frete e impostos">Tudo</button>
                            <button type="button" class="btn btn-outline-secondary pv-base-btn" data-base="produtos" title="Só os itens de produto das notas, com o desconto do item, sem serviços, frete e impostos">Só produtos</button>
                        </div>
                    </div>
                    <button type="button" id="pv_atualizar" class="btn btn-light border" title="Atualizar os números"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                </form>
                <div class="tela-resumo" id="pv_resumo" aria-live="polite"></div>
            </div>
        </div>

        <div id="pv_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="pv_painel">
            <div class="kpis mb-3" id="pv_kpis"></div>

            <div class="pv-linha mb-3">
                <div class="card" style="flex: 3 1 560px">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="card-title">Evolução do faturamento</h2>
                        <div class="pilulas" role="group" aria-label="Agrupar por">
                            <button type="button" class="btn btn-outline-secondary btn-sm pv-agrupar" data-agrupar="dias" aria-pressed="false" title="Dias do período">Dia</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm pv-agrupar" data-agrupar="meses" aria-pressed="true" title="12 meses até o fim do período">Mês</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm pv-agrupar" data-agrupar="anos" aria-pressed="false" title="5 anos até o do fim do período">Ano</button>
                        </div>
                    </div>
                    <div class="card-body">
                        <p class="pv-grafico-rotulo">Faturado</p>
                        <div class="pv-grafico-meio"><canvas id="pv_grafico_evolucao" role="img" aria-label="Faturamento por período"></canvas></div>
                        <p class="pv-grafico-rotulo mt-2">Notas</p>
                        <div class="pv-grafico-meio" style="height:120px"><canvas id="pv_grafico_evolucao_notas" role="img" aria-label="Notas emitidas por período"></canvas></div>
                    </div>
                </div>
                <div class="card" style="flex: 2 1 380px">
                    <div class="card-header"><h2 class="card-title">Faturado nos últimos 7 dias</h2></div>
                    <div class="card-body"><div class="pv-grafico"><canvas id="pv_grafico_7dias" role="img" aria-label="Faturamento por dia nos últimos 7 dias"></canvas></div></div>
                </div>
            </div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title"><span id="pv_titulo_comparativo">Faturamento × ano anterior</span> <small class="text-muted">· mês a mês, jan a dez</small></h2></div>
                <div class="card-body"><div class="pv-grafico"><canvas id="pv_grafico_comparativo" role="img" aria-label="Faturamento de cada mês do ano comparado com o mesmo mês do ano anterior"></canvas></div></div>
            </div>

            <div class="pv-linha mb-3">
                <div class="card" style="flex: 1 1 520px">
                    <div class="card-header"><h2 class="card-title">Por marca <small class="text-muted">· produtos das notas</small></h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="pv_tabela_marcas"></div></div>
                </div>
                <div class="card" style="flex: 1 1 520px">
                    <div class="card-header"><h2 class="card-title">Por grupo / subgrupo <small class="text-muted">· produtos das notas</small></h2></div>
                    <div class="card-body p-0"><div class="table-responsive" id="pv_tabela_grupos"></div></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Para hoje</h2></div>
                <div class="card-body"><div class="pv-hoje" id="pv_hoje"></div></div>
            </div>

            <p class="text-muted small" id="pv_rodape">Faturado: notas fiscais não canceladas de transações com "Gerar BI". Tudo: total das notas (produtos, serviços, frete e impostos). Só produtos: valor dos itens de produto menos o desconto do item, sem serviços, frete e impostos; notas, ticket e clientes contam só as notas com produto. Lucro e margem pelo custo médio dos itens. Cada indicador é comparado com o mesmo período do mês anterior e do ano anterior. Marca e grupo: valor dos itens de produto com o desconto do item, nas duas opções.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
