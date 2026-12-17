<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Movimentação de produtos</h1>
                <p>Entradas e saídas de estoque de cada produto no período, com o saldo anterior, o saldo movimento a movimento e o responsável</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-movimentacao-de-produtos', 'a movimentação de produtos') ?>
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
                <form id="filtros-movimentacao" class="tela-filtros" onsubmit="return false">
                    <div class="form-group mp-agrupar">
                        <label for="filtro_agrupar">Relatório</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group mp-data">
                        <label for="filtro_data_inicial">Movimento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" required>
                    </div>
                    <div class="form-group mp-data">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" required>
                    </div>
                    <div class="form-group mp-empresa">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group mp-setor">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control" data-placeholder="Todos os setores liberados"></select>
                    </div>
                    <div class="form-group mp-busca">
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
                            title="Movimento, entrada/saída, situação, nota, lote/série, fornecedor, grupos, unidade, custo e ordem">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="mp-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group mp-lista">
                            <label for="filtro_movimento">Movimento</label>
                            <select id="filtro_movimento" class="form-control" data-placeholder="Todos"></select>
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
                            <label for="filtro_situacao">Situação</label>
                            <select id="filtro_situacao" class="form-control"></select>
                        </div>
                        <div class="form-group mp-lista mp-nota">
                            <label for="filtro_transacao">Transação da nota</label>
                            <select id="filtro_transacao" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group mp-nota">
                            <label for="filtro_serie">Série da nota</label>
                            <select id="filtro_serie" class="form-control"></select>
                        </div>
                        <div class="form-group mp-lote">
                            <label for="filtro_lote" id="rotulo_lote">Lote/série</label>
                            <input type="text" id="filtro_lote" class="form-control" maxlength="60" placeholder="Todos" autocomplete="off">
                        </div>
                        <div class="form-group mp-busca">
                            <label for="filtro_fornecedor_texto">Fornecedor do produto</label>
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group">
                                <input type="text" id="filtro_fornecedor_texto" class="form-control" placeholder="Todos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar fornecedor" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparFornecedor" title="Todos os fornecedores" aria-label="Limpar fornecedor"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group mp-lista">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group mp-lista">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group mp-lista">
                            <label for="filtro_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group mp-lista">
                            <label for="filtro_categoria">Categoria</label>
                            <select id="filtro_categoria" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_unidade">Quantidades em</label>
                            <select id="filtro_unidade" class="form-control"></select>
                        </div>
                        <div class="form-group mp-custo d-none">
                            <label for="filtro_custo">Custo</label>
                            <select id="filtro_custo" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_ordem">Ordem dos produtos</label>
                            <select id="filtro_ordem" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Lotes e séries</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_somente_lote">
                                <label class="custom-control-label" for="filtro_somente_lote">Só produtos com controle de lote/série</label>
                            </div>
                            <div class="custom-control custom-switch mp-nao-sintetico">
                                <input type="checkbox" class="custom-control-input" id="filtro_lotes">
                                <label class="custom-control-label" for="filtro_lotes">Exibir os lotes/séries de cada movimento</label>
                            </div>
                        </div>
                        <div class="form-group mp-situacao-lote d-none">
                            <label for="filtro_situacao_lote">Situação do lote/série</label>
                            <select id="filtro_situacao_lote" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Movimentação de produtos">
            <div class="card-body">
                <div id="aviso_movimentacao" class="mp-aviso d-none" role="status"></div>
                <div id="totais_movimentacao" class="mp-totais" aria-live="polite"></div>
                <div id="datatable-list-movimentacao"></div>
                <p class="mp-notas" id="notas_movimentacao"></p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", totais e os movimentos de cada produto */
    .mp-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .mp-mais-filtros .tela-filtros { align-items: flex-start; }
    body.tela-nova .tela .tela-filtros .mp-agrupar { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 16rem; }
    body.tela-nova .tela .tela-filtros .mp-data { flex: 0 1 10rem; min-width: 9.5rem; }
    body.tela-nova .tela .tela-filtros .mp-empresa { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 18rem; }
    body.tela-nova .tela .tela-filtros .mp-setor { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .mp-busca { flex: 2 1 15rem; min-width: min(14rem, 100%); max-width: 24rem; }
    body.tela-nova .tela .tela-filtros .mp-lista { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .mp-lote { flex: 1 1 10rem; min-width: min(9rem, 100%); max-width: 14rem; }
    .mp-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .mp-totais b { color: #1f2937; }
    .mp-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    .mp-notas { margin: .75rem 0 0; font-size: .78rem; color: #64748b; }
    /* max-width 0: a tabela dos movimentos rola dentro da célula em vez de alargar a grid */
    #datatable-movimentacao tr.mp-movimentos > td { background: #fbfcfe; padding: 0 .5rem .75rem 1.25rem; max-width: 0; }
    .mp-tabela-mov { width: 100%; font-size: .8rem; border-collapse: collapse; }
    .mp-tabela-mov th { color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0; padding: .3rem .4rem; white-space: nowrap; }
    .mp-tabela-mov td { border-bottom: 1px dotted #e2e8f0; padding: .25rem .4rem; vertical-align: top; }
    .mp-tabela-mov .num { text-align: right; white-space: nowrap; }
    .mp-tabela-mov tr.mp-saldo-anterior td { color: #475569; font-style: italic; }
    .mp-tabela-mov tr.mp-sem-estoque td { color: #94a3b8; }
    .mp-tabela-mov tr.mp-total td { font-weight: 600; border-top: 1px solid #94a3b8; border-bottom: 0; }
    .mp-lotes { font-size: .75rem; color: #64748b; }
    .mp-rolagem { overflow-x: auto; max-width: 100%; }
    @media (max-width: 767.98px) {
        body.tela-nova .tela .tela-filtros .mp-agrupar,
        body.tela-nova .tela .tela-filtros .mp-empresa,
        body.tela-nova .tela .tela-filtros .mp-setor,
        body.tela-nova .tela .tela-filtros .mp-busca,
        body.tela-nova .tela .tela-filtros .mp-lista,
        body.tela-nova .tela .tela-filtros .mp-lote { flex-basis: 100%; max-width: none; }
        #datatable-movimentacao tr.mp-movimentos > td { padding-left: .25rem; padding-right: .25rem; }
    }
</style>
<?= $this->endSection() ?>
