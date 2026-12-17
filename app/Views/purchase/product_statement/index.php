<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Extrato de produtos</h1>
                <p>Saldo anterior, entradas, saídas e saldo de cada produto no setor, movimento a movimento ou resumido no mapa</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-extrato-de-produtos', 'o extrato de produtos') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os produtos dos filtros</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-extrato" class="tela-filtros" onsubmit="return false">
                    <div class="form-group xp-modo">
                        <label for="filtro_modo">Relatório</label>
                        <select id="filtro_modo" class="form-control"></select>
                    </div>
                    <div class="form-group xp-data">
                        <label for="filtro_data_inicial">Movimento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" required>
                    </div>
                    <div class="form-group xp-data">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" required>
                    </div>
                    <div class="form-group xp-empresa">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group xp-setor">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control" data-placeholder="Todos os setores liberados"></select>
                    </div>
                    <div class="form-group xp-busca">
                        <label for="filtro_produto_texto">Produto</label>
                        <input type="hidden" id="filtro_produto">
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" placeholder="Todos" readonly>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProduto" title="Buscar produto" aria-label="Buscar produto"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProduto" title="Todos os produtos" aria-label="Limpar produto"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Tipo de movimento, notas, pessoas, grupos, unidade, custo, agrupamento, pedidos e financeiro real">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="xp-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_tipo">Movimentos gerados por</label>
                            <select id="filtro_tipo" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_ent_sai">Entrada/saída</label>
                            <select id="filtro_ent_sai" class="form-control">
                                <option value="">Entradas e saídas</option>
                                <option value="E">Só entradas</option>
                                <option value="S">Só saídas</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_estoque">Movimentação de estoque</label>
                            <select id="filtro_estoque" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_situacao">Situação da nota</label>
                            <select id="filtro_situacao" class="form-control"></select>
                        </div>
                        <div class="form-group xp-transacao">
                            <label for="filtro_transacao">Transação</label>
                            <select id="filtro_transacao" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_serie">Série</label>
                            <select id="filtro_serie" class="form-control"></select>
                        </div>
                        <div class="form-group xp-cfop">
                            <label for="filtro_cfop">CFOP</label>
                            <input type="text" id="filtro_cfop" class="form-control" inputmode="numeric" maxlength="5" placeholder="Todos" autocomplete="off">
                        </div>
                        <div class="form-group xp-busca">
                            <label for="filtro_vendedor_texto">Vendedor</label>
                            <input type="hidden" id="filtro_vendedor">
                            <div class="input-group">
                                <input type="text" id="filtro_vendedor_texto" class="form-control" placeholder="Todos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Buscar vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparVendedor" title="Todos os vendedores" aria-label="Limpar vendedor"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group xp-busca">
                            <label for="filtro_cliente_texto">Cliente</label>
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group">
                                <input type="text" id="filtro_cliente_texto" class="form-control" placeholder="Todos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Buscar cliente" aria-label="Buscar cliente"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparCliente" title="Todos os clientes" aria-label="Limpar cliente"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group xp-busca xp-fornecedor d-none">
                            <label for="filtro_fornecedor_texto">Fornecedor</label>
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group">
                                <input type="text" id="filtro_fornecedor_texto" class="form-control" placeholder="Todos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar fornecedor" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparFornecedor" title="Todos os fornecedores" aria-label="Limpar fornecedor"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group xp-lista">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group xp-lista">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group xp-lista">
                            <label for="filtro_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_unidade">Quantidades em</label>
                            <select id="filtro_unidade" class="form-control"></select>
                        </div>
                        <div class="form-group xp-custo d-none">
                            <label for="filtro_custo">Custo das entradas</label>
                            <select id="filtro_custo" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_agrupar">Agrupar por</label>
                            <select id="filtro_agrupar" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Exibir</label>
                            <div class="custom-control custom-switch xp-so-extrato">
                                <input type="checkbox" class="custom-control-input" id="filtro_pedidos">
                                <label class="custom-control-label" for="filtro_pedidos">Pedidos de venda a entregar</label>
                            </div>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_financeiro_real">
                                <label class="custom-control-label" for="filtro_financeiro_real" title="No faturamento ligado a um pedido, usa o valor médio das notas do pedido que geraram financeiro">Financeiro real</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Extrato de produtos">
            <div class="card-body">
                <div id="aviso_extrato" class="xp-aviso d-none" role="status"></div>
                <div id="totais_extrato" class="xp-totais" aria-live="polite"></div>
                <div id="datatable-list-extrato"></div>
                <p class="xp-notas" id="notas_extrato"></p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", totais, títulos de setor/grupo e os movimentos de cada produto */
    .xp-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .xp-mais-filtros .tela-filtros { align-items: flex-start; }
    body.tela-nova .tela .tela-filtros .xp-modo { flex: 1 1 13rem; min-width: min(12rem, 100%); max-width: 17rem; }
    body.tela-nova .tela .tela-filtros .xp-data { flex: 0 1 10rem; min-width: 9.5rem; }
    body.tela-nova .tela .tela-filtros .xp-empresa { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 18rem; }
    body.tela-nova .tela .tela-filtros .xp-setor { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .xp-busca { flex: 2 1 15rem; min-width: min(14rem, 100%); max-width: 24rem; }
    body.tela-nova .tela .tela-filtros .xp-transacao,
    body.tela-nova .tela .tela-filtros .xp-lista { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .xp-cfop { flex: 0 1 7rem; min-width: 6.5rem; }
    .xp-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .xp-totais b { color: #1f2937; }
    .xp-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    .xp-notas { margin: .75rem 0 0; font-size: .78rem; color: #64748b; }
    #datatable-extrato tr.xp-grupo td { background: #e8eef5; color: #1e1d3f; font-weight: 600; }
    /* max-width 0: a tabela dos movimentos rola dentro da célula em vez de alargar a grid */
    #datatable-extrato tr.xp-movimentos > td { background: #fbfcfe; padding: 0 .5rem .75rem 1.25rem; max-width: 0; }
    .xp-tabela-mov { width: 100%; font-size: .8rem; border-collapse: collapse; }
    .xp-tabela-mov th { color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0; padding: .3rem .4rem; white-space: nowrap; }
    .xp-tabela-mov td { border-bottom: 1px dotted #e2e8f0; padding: .25rem .4rem; vertical-align: top; }
    .xp-tabela-mov .num { text-align: right; white-space: nowrap; }
    .xp-tabela-mov tr.xp-saldo-anterior td { color: #475569; font-style: italic; }
    .xp-tabela-mov tr.xp-sem-estoque td { color: #94a3b8; }
    .xp-tabela-mov tr.xp-pedido td { color: #1e40af; }
    .xp-tabela-mov tr.xp-total td { font-weight: 600; border-top: 1px solid #94a3b8; border-bottom: 0; }
    .xp-rolagem { overflow-x: auto; max-width: 100%; }
    @media (max-width: 767.98px) {
        body.tela-nova .tela .tela-filtros .xp-modo,
        body.tela-nova .tela .tela-filtros .xp-empresa,
        body.tela-nova .tela .tela-filtros .xp-setor,
        body.tela-nova .tela .tela-filtros .xp-busca,
        body.tela-nova .tela .tela-filtros .xp-transacao,
        body.tela-nova .tela .tela-filtros .xp-lista { flex-basis: 100%; max-width: none; }
        #datatable-extrato tr.xp-movimentos > td { padding-left: .25rem; padding-right: .25rem; }
    }
</style>
<?= $this->endSection() ?>
