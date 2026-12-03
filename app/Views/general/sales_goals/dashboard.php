<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Dashboard de metas (TFRM_DashboardMetasVendas do desktop, 393.06): a meta escolhida com o realizado de cada vendedor
 * e departamento, o ritmo até hoje (dias úteis), o gráfico acumulado × meta e as notas. Montado por
 * public/dist/js/general/sales_goals/dashboard.js; as travas (033.17, empresas liberadas) valem na API.
 */
?>

<style>
    .dm-resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(10.25rem, 1fr)); gap: .75rem; margin-bottom: 1rem; }
    .dm-resumo .card { margin: 0; }
    .dm-resumo .valor { font-size: clamp(1rem, 1.15vw, 1.3rem); font-weight: 600; line-height: 1.2; white-space: nowrap; }
    .dm-resumo .detalhe { font-size: .78rem; color: #6b7280; }
    .dm-info { display: flex; flex-wrap: wrap; gap: .35rem 1.25rem; font-size: .86rem; color: #4b5563; }
    .dm-info b { color: #1f2937; font-weight: 600; }
    .dm-info .dm-aviso { color: #8a4b00; }
    .dm-barra { position: relative; height: .55rem; border-radius: .3rem; background: #e5e7eb; overflow: hidden; min-width: 5rem; }
    .dm-barra > span { position: absolute; inset: 0 auto 0 0; border-radius: .3rem; background: #375265; }
    .dm-barra > i { position: absolute; top: -.15rem; bottom: -.15rem; width: 2px; background: #111827; opacity: .55; }
    .dm-barra.atingida > span, .dm-barra.no_ritmo > span { background: #2e8b57; }
    .dm-barra.abaixo > span, .dm-barra.nao_atingida > span { background: #d97706; }
    .dm-situacao { font-size: .72rem; font-weight: 600; border-radius: 1rem; padding: .1rem .55rem; white-space: nowrap; }
    .dm-situacao.atingida, .dm-situacao.no_ritmo { background: #e6f4ea; color: #1d6b3a; }
    .dm-situacao.abaixo { background: #fff4e0; color: #8a4b00; }
    .dm-situacao.nao_atingida { background: #fdecea; color: #a93226; }
    .dm-situacao.futura, .dm-situacao.sem_meta { background: #eef0f2; color: #5f6b76; }
    .dm-tabela tr.dm-linha { cursor: pointer; }
    .dm-tabela tr.dm-linha.selecionada td { background: #e8eef3; }
    .dm-tabela tr.dm-sem-meta td { color: #6b7280; }
    .dm-tabela td, .dm-tabela th { vertical-align: middle; }
    .dm-grafico { position: relative; height: 19rem; }
    #area_dashboard:fullscreen { background: #fff; padding: 1.5rem; overflow: auto; }
    .dm-tabela .so-celular { display: none; }
    .dm-tabela span.so-celular { margin-top: .2rem; }
    @media (max-width: 767.98px) {
        .dm-tabela .col-detalhe, .dm-tabela .col-detalhe-bloco, .dm-tabela .col-detalhe-texto { display: none; }
        .dm-tabela div.so-celular { display: block; }
        .dm-tabela span.so-celular { display: inline-block; }
        .dm-grafico { height: 16rem; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Dashboard de metas</h1>
                <p>O realizado de cada vendedor e departamento, o ritmo até hoje e a projeção</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dashboard-de-metas', 'o dashboard de metas') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com a meta e os filtros da tela</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnTelaCheia" class="btn btn-outline-secondary" title="Mostrar o dashboard em tela cheia (TV ou monitor da equipe)"><i class="fas fa-expand mr-1"></i> Tela cheia</button>
                <a <?= bloqueio_permissao('393.01') ?> href="<?= base_url('general/sales_goals') ?>" class="btn btn-primary" id="btnMetas"><i class="fas fa-bullseye mr-1"></i> Metas de vendas</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" data-meta="<?= (int) ($meta_id ?? 0) ?>" <?= bloqueio_permissao('393.01', 'data-aviso-ver') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="filtro_meta">Meta</label>
                        <select id="filtro_meta" class="custom-select"><option value="">Carregando...</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_vendedor">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="btnLimparVendedor" aria-label="Limpar vendedor"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Ver por</label>
                        <select id="filtro_visao" class="custom-select" data-segmentos>
                            <option value="vendedor" selected>Vendedores</option>
                            <option value="departamento">Departamentos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnAtualizar" class="btn btn-outline-secondary" title="Atualizar com as vendas mais recentes"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                    </div>
                </form>
                <div class="dm-info mt-1" id="info_meta"></div>
            </div>
        </div>

        <div id="area_dashboard">
            <h2 class="h4 d-none" id="titulo_tela_cheia"></h2>
            <div class="dm-resumo" id="resumo"></div>
            <div class="row">
                <div class="col-12">
                    <div class="card">
                        <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                            <h2 class="card-title" id="titulo_tabela">Vendedores</h2>
                            <small class="text-muted">Clique na linha para ver no gráfico; "Notas" mostra o que compõe o realizado</small>
                        </div>
                        <div class="card-body p-0">
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao dm-tabela mb-0">
                                    <thead id="cabecalho_tabela"></thead>
                                    <tbody id="linhas_tabela"><tr><td class="text-muted p-3">Carregando...</td></tr></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12">
                    <div class="card">
                        <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                            <h2 class="card-title" id="titulo_grafico">Acumulado × meta</h2>
                            <button type="button" class="btn btn-sm btn-light border d-none" id="btnSerieTodos"><i class="fas fa-users mr-1"></i>Ver todos</button>
                        </div>
                        <div class="card-body">
                            <div class="dm-grafico"><canvas id="grafico_meta" role="img" aria-label="Gráfico do faturamento acumulado comparado com a meta acumulada"></canvas></div>
                            <p class="ajuda mb-0 mt-2">A meta acumulada sobe só nos dias úteis (segunda a sexta). O realizado vai até hoje.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
