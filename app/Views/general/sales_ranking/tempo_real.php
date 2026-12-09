<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Ranqueamento de Vendas em Tempo Real (TFRM_DashboardRanqueVendasTempoReal do desktop): o ranking de hoje, da semana
 * ou do mês (ou da meta) por vendedor ou por departamento, com meta, média por dia útil, estimativa, pedidos e clientes,
 * atualização automática e tela cheia para TV. Montado por tempo_real.js; as travas das permissões 394 valem na API.
 * Classes do ranking (posição, selo do departamento, mínimo) iguais às do Ranqueamento de Vendas (index.php).
 */
?>

<style>
    .ranking-resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: .75rem; margin-bottom: 1rem; }
    .ranking-resumo .card { margin: 0; }
    .ranking-resumo .valor { font-size: 1.35rem; font-weight: 600; }
    .tabela-ranking td, .tabela-ranking th { vertical-align: middle; }
    .tabela-ranking tr.abaixo-minimo td.col-vendas { background: #fdecea; color: #a93226; font-weight: 600; }
    .tabela-ranking tr.linha-depto td { background: #f4f6f8; font-weight: 600; border-top: 2px solid #d5dbe1; }
    .posicao-rk { display: inline-flex; align-items: center; justify-content: center; min-width: 1.9rem; height: 1.9rem; border-radius: 50%; font-weight: 700; background: #eef0f2; color: #5f6b76; }
    .posicao-rk.p1 { background: #f7e7a1; color: #7a5a00; }
    .posicao-rk.p2 { background: #e3e6ea; color: #4b5563; }
    .posicao-rk.p3 { background: #f2d3b6; color: #7a3f12; }
    .selo-depto { display: flex; align-items: center; gap: .35rem; font-size: .8rem; color: #5f6b76; }
    .bolinha { display: inline-block; width: .7rem; height: .7rem; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .15); }
    .selo-minimo { font-size: .72rem; color: #a93226; font-weight: 600; }
    .barra-meta { height: .35rem; background: #eef0f2; border-radius: .2rem; overflow: hidden; margin-top: .2rem; min-width: 4rem; }
    .barra-meta > span { display: block; height: 100%; background: #1e1d3f; }
    .barra-meta > span.atingida { background: #2e7d32; }
    .situacao-tr { font-size: .85rem; color: #5f6b76; }
    #area_ranking:fullscreen { background: #fff; padding: 1.5rem; overflow: auto; }
    #area_ranking:fullscreen .tabela-ranking { font-size: 1.2rem; }
    #area_ranking:fullscreen .ranking-resumo .valor { font-size: 1.8rem; }
    @media (max-width: 767.98px) { .tabela-ranking .col-detalhe { display: none; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Ranqueamento em Tempo Real</h1>
                <p>As vendas de hoje, da semana ou do mês, com a meta e a estimativa, atualizando sozinho na TV da equipe.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ranqueamento-de-vendas-em-tempo-real', 'o ranqueamento de vendas em tempo real') ?>
                <a href="<?= base_url('general/sales_ranking') ?>" class="btn btn-outline-secondary" title="Ranking de um período escolhido (com a permissão 394.05)"><i class="fas fa-trophy mr-1"></i> Por período</a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnTelaCheia" class="btn btn-primary" title="Mostrar o ranking em tela cheia (TV ou monitor da equipe)"><i class="fas fa-expand mr-1"></i> Tela cheia</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_periodo">Período</label>
                        <select id="filtro_periodo" class="custom-select" data-segmentos>
                            <option value="dia" selected>Hoje</option>
                            <option value="semana" data-rotulo="Semana">Esta semana</option>
                            <option value="mes" data-rotulo="Mês">Este mês</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Mostrar</label>
                        <select id="filtro_agrupar" class="custom-select" data-segmentos>
                            <option value="vendedor" selected>Vendedores</option>
                            <option value="departamento" data-rotulo="Por departamento">Departamentos</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="grupo_meta">
                        <label for="filtro_meta">Meta</label>
                        <select id="filtro_meta" class="custom-select"><option value="">Mês corrente</option></select>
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
                        <label for="filtro_departamento">Departamento</label>
                        <select id="filtro_departamento" class="custom-select"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_intervalo">Atualizar sozinho</label>
                        <select id="filtro_intervalo" class="custom-select">
                            <option value="0">Não</option>
                            <option value="1">A cada 1 minuto</option>
                            <option value="2">A cada 2 minutos</option>
                            <option value="5" selected>A cada 5 minutos</option>
                            <option value="10">A cada 10 minutos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_alternar">Alternar períodos</label>
                        <select id="filtro_alternar" class="custom-select" title="Na TV: a cada atualização passa para o próximo período (hoje, semana, mês)">
                            <option value="N" selected>Não</option>
                            <option value="S">Sim, a cada atualização</option>
                        </select>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="submit" id="btnAtualizar" class="btn btn-primary"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1" id="ajuda_parametros"></p>
            </div>
        </div>

        <div id="area_ranking">
            <div class="d-flex flex-wrap justify-content-between align-items-baseline mb-2">
                <h2 class="h4 mb-1" id="titulo_ranking">Ranking</h2>
                <span class="situacao-tr" id="situacao" aria-live="polite"></span>
            </div>
            <div class="ranking-resumo" id="resumo"></div>
            <div class="card tn-card-grid">
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table class="table table-sm tabela-ranking mb-0">
                            <thead id="cabecalho_ranking"></thead>
                            <tbody id="linhas_ranking"><tr><td class="text-muted p-3">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
