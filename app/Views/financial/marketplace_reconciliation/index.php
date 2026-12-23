<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    /* Exclusivo desta tela: conferência do arquivo e situações das vendas (contagem e valor, clicáveis) */
    .mkt-conferencia { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .5rem; margin-top: .75rem; }
    .mkt-kpi { border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); padding: .5rem .75rem; min-width: 0; background: var(--tn-cartao, #fff); }
    .mkt-kpi small { display: block; font-size: .75rem; color: var(--tn-texto-2, #5b6b7c); font-weight: 500; }
    .mkt-kpi strong { display: block; font-size: 1.05rem; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mkt-kpi.ok { border-color: #bbf7d0; background: #f0fdf4; }
    .mkt-kpi.ok strong { color: #15803d; }
    .mkt-kpi.erro { border-color: #fecaca; background: #fef2f2; }
    .mkt-kpi.erro strong { color: #b91c1c; }
    .mkt-situacoes { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .5rem; margin-top: .75rem; }
    .mkt-situacao { display: flex; flex-direction: column; align-items: flex-start; gap: .1rem; padding: .5rem .7rem; border: 1px solid var(--tn-borda, #e3e8ee); border-left: 4px solid var(--cor); border-radius: var(--tn-raio-campo, 10px); background: var(--tn-cartao, #fff); text-align: left; color: var(--tn-texto, #1f2a37); font-family: inherit; min-width: 0; }
    .mkt-situacao:hover { background: var(--tn-fundo, #f4f6f8); }
    .mkt-situacao.ativo { background: var(--tn-claro, #e3f5f4); box-shadow: 0 0 0 2px var(--tn-medio, #06afa8); }
    .mkt-situacao-titulo { font-size: .75rem; font-weight: 500; color: var(--tn-texto-2, #5b6b7c); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .mkt-situacao-qtd { font-size: 1.2rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .mkt-situacao-valor { font-size: .75rem; color: var(--tn-texto-3, #8796a5); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .mkt-selo { display: inline-block; font-size: .75rem; font-weight: 600; padding: .15rem .5rem; border-radius: 1rem; color: #fff; white-space: nowrap; }
    .mkt-negativo { color: var(--tn-erro, #b42318); }
    .mkt-movimentos { width: 100%; font-size: .8rem; }
    .mkt-movimentos td { padding: .2rem .25rem; border-top: 1px solid #eef1f5; vertical-align: top; }
    .mkt-movimentos th { padding: .2rem .25rem; font-size: .75rem; font-weight: 500; color: var(--tn-texto-3, #8796a5); }
    .mkt-movimentos td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .mkt-barra-selecao { position: sticky; bottom: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .6rem .75rem; margin-top: .5rem; background: var(--tn-cartao, #fff); border: 1px solid var(--tn-borda, #e3e8ee); border-radius: var(--tn-raio-campo, 10px); box-shadow: 0 -4px 12px rgba(15, 23, 42, .06); }
    .mkt-barra-selecao .resumo { flex: 1 1 200px; font-size: .85rem; }
    .mkt-parametros th, .mkt-parametros td { vertical-align: middle; font-size: .82rem; }
    .mkt-parametros .input-group { min-width: 170px; }
    @media (max-width: 1199.98px) { .mkt-situacoes { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 767.98px) { .mkt-conferencia { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mkt-situacoes { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mkt-barra-selecao .btn { flex: 1 1 45%; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Conciliação marketplace</h1>
                <p>Mercado Livre (relatório de liberações do Mercado Pago) e Shopee (repasses buscados na loja): confira, baixe as vendas e lance tarifas e outros movimentos.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conciliacao-marketplace', 'a conciliação marketplace') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnExportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados (ou os selecionados)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" id="btnLotes" class="btn btn-outline-secondary" title="Lotes gravados (estorno)">
                    <i class="fas fa-history mr-1"></i> Lotes
                </button>
                <button type="button" id="btnContas" class="btn btn-outline-secondary" <?= bloqueio_permissao('465.04') ?> title="Contas do Mercado Livre, lojas da Shopee e parâmetros por tipo">
                    <i class="fas fa-store mr-1"></i> Contas e parâmetros
                </button>
                <button type="button" id="btnBuscarShopee" class="btn btn-primary d-none" <?= bloqueio_permissao('465.02') ?> title="Busca na Shopee os repasses liberados no período (pedidos, taxas, devoluções, saques)">
                    <i class="fas fa-sync-alt mr-1"></i> Buscar na Shopee
                </button>
                <button type="button" id="btnImportar" class="btn btn-primary" <?= bloqueio_permissao('465.02') ?>>
                    <i class="fas fa-file-upload mr-1"></i> Importar arquivo
                </button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('465.02', 'data-aviso-processar') ?> <?= bloqueio_permissao('465.03', 'data-aviso-estornar') ?> <?= bloqueio_permissao('465.04', 'data-aviso-conectar') ?> <?= bloqueio_permissao('102.01', 'data-aviso-receber') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-marketplace" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Pedido do marketplace, pedido do Maestria ERP, cliente ou documento">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_conta">Conta</label>
                        <select id="filtro_conta" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Liberação de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div class="mkt-conferencia" id="conferencia" aria-label="Conferência do arquivo"></div>
                <div class="alert alert-warning small py-2 mt-2 mb-0 d-none" id="avisos_arquivos" role="alert"></div>
                <div class="mkt-situacoes" id="situacoes" role="group" aria-label="Situação das vendas"></div>
                <div class="alert alert-warning small py-2 mt-3 mb-0 d-none" id="aviso_conta" role="status"></div>
            </div>
        </div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="grid-marketplace"></div>
                <div class="mkt-barra-selecao d-none" id="barra_selecao" role="region" aria-label="Ações nas vendas selecionadas">
                    <span class="resumo" id="resumo_selecao"></span>
                    <button type="button" class="btn btn-outline-secondary" id="btnIgnorarSel" <?= bloqueio_permissao('465.02') ?>><i class="fas fa-eye-slash mr-1"></i> <span>Ignorar</span></button>
                    <button type="button" class="btn btn-outline-secondary" id="btnDevolucaoSel" <?= bloqueio_permissao('465.02') ?> title="Lança na conta do Mercado Pago a venda, o reembolso das tarifas e a devolução ao comprador (líquido zero), como no extrato, e liga ao pedido do Maestria ERP"><i class="fas fa-undo-alt mr-1"></i> <span>Conciliar devolução</span></button>
                    <button type="button" class="btn btn-outline-secondary" id="btnAvulsoSel" <?= bloqueio_permissao('465.02') ?>><i class="fas fa-receipt mr-1"></i> <span>Lançar avulso</span></button>
                    <button type="button" class="btn btn-primary" id="btnBaixarSel" <?= bloqueio_permissao('465.02') ?>><i class="fas fa-check-double mr-1"></i> <span>Baixar selecionadas</span></button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Histórico das contas, das vendas e dos lotes (permissão 065.01 do Log de usuário) -->
<?= $this->include('includes/modelo_historico') ?>

<?= $this->endSection() ?>
