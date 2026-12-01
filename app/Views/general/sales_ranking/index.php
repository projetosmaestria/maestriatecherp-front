<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Ranqueamento de Vendas (TFRM_DashboardRanqueamentoVendas do desktop): filtros, ranking por vendedor ou departamento
 * (tabela e gráfico) e tela cheia. Montado por index.js; as travas das permissões 394 valem na API.
 */
?>

<style>
    .ranking-resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: .75rem; margin-bottom: 1rem; }
    .ranking-resumo .card { margin: 0; }
    .ranking-resumo .valor { font-size: 1.35rem; font-weight: 600; }
    .tabela-ranking td, .tabela-ranking th { vertical-align: middle; }
    .tabela-ranking tr.abaixo-minimo td.col-vendas { background: #fdecea; color: #a93226; font-weight: 600; }
    .posicao-rk { display: inline-flex; align-items: center; justify-content: center; min-width: 1.9rem; height: 1.9rem; border-radius: 50%; font-weight: 700; background: #eef0f2; color: #5f6b76; }
    .posicao-rk.p1 { background: #f7e7a1; color: #7a5a00; }
    .posicao-rk.p2 { background: #e3e6ea; color: #4b5563; }
    .posicao-rk.p3 { background: #f2d3b6; color: #7a3f12; }
    .selo-depto { display: inline-flex; align-items: center; gap: .35rem; font-size: .8rem; color: #5f6b76; }
    .selo-depto .bolinha { width: .7rem; height: .7rem; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .15); }
    .selo-minimo { font-size: .72rem; color: #a93226; font-weight: 600; }
    #area_ranking:fullscreen { background: #fff; padding: 1.5rem; overflow: auto; }
    #area_ranking:fullscreen .tabela-ranking { font-size: 1.15rem; }
    .grafico-ranking { position: relative; min-height: 18rem; }
    @media (max-width: 767.98px) { .tabela-ranking .col-detalhe { display: none; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Ranqueamento de Vendas</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ranqueamento-de-vendas', 'o ranqueamento de vendas') ?>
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
                <button type="button" id="btnTelaCheia" class="btn btn-outline-secondary" title="Mostrar o ranking em tela cheia (TV ou monitor da equipe)"><i class="fas fa-expand mr-1"></i> Tela cheia</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_visao">Ranquear por</label>
                        <select id="filtro_visao" class="custom-select">
                            <option value="vendedor" selected>Vendedores</option>
                            <option value="departamento">Departamentos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Saída de</label>
                        <input type="date" id="filtro_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control">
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
                    <div class="form-group filtro-botoes">
                        <button type="submit" id="btnFiltrar" class="btn btn-primary"><i class="fas fa-filter mr-1"></i> Filtrar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1" id="ajuda_parametros"></p>
            </div>
        </div>

        <div id="area_ranking">
            <h2 class="h4 d-none" id="titulo_tela_cheia"></h2>
            <div class="ranking-resumo" id="resumo"></div>
            <div class="row">
                <div class="col-12 col-xl-7">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_tabela">Ranking</h2></div>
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
                <div class="col-12 col-xl-5" id="coluna_grafico">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Vendas</h2></div>
                        <div class="card-body"><div class="grafico-ranking"><canvas id="grafico_ranking" aria-label="Gráfico das vendas do ranking" role="img"></canvas></div></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
