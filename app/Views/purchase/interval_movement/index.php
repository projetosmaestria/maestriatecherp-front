<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Movimentação por intervalo</h1>
                <p>Entradas e saídas de faturamento de cada produto em até seis intervalos de datas, com o saldo e o estoque atual</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-movimentacao-de-produtos', 'a movimentação por intervalo') ?>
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
                <fieldset class="mi-intervalos">
                    <legend>Intervalos <small class="text-muted">(em ordem e sem sobreposição)</small></legend>
                    <div id="lista_intervalos" class="mi-lista"></div>
                    <div class="mi-acoes">
                        <button type="button" id="btnAdicionarIntervalo" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Intervalo</button>
                        <button type="button" id="btnIntervalosPadrao" class="btn btn-sm btn-light border" title="O mês atual e os três anteriores">
                            <i class="fas fa-calendar-alt mr-1"></i> Últimos 4 meses
                        </button>
                    </div>
                </fieldset>
                <form id="filtros-intervalos" class="tela-filtros" onsubmit="return false">
                    <div class="form-group mi-empresa">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group mi-busca">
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
                    <div class="form-group mi-curto">
                        <label for="filtro_identificacao">Identificar e ordenar por</label>
                        <select id="filtro_identificacao" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Transações, fornecedor, grupos, marca, categoria e unidade">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="mi-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group mi-largo">
                            <label for="filtro_transacoes">Transações da nota</label>
                            <select id="filtro_transacoes" class="form-control" multiple data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group mi-busca">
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
                        <div class="form-group mi-lista">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group mi-lista">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group mi-lista">
                            <label for="filtro_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group mi-lista">
                            <label for="filtro_categoria">Categoria</label>
                            <select id="filtro_categoria" class="form-control" data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group mi-curto">
                            <label for="filtro_unidade">Quantidades em</label>
                            <select id="filtro_unidade" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Movimentação por intervalo">
            <div class="card-body">
                <div id="aviso_intervalos" class="mi-aviso d-none" role="status"></div>
                <div id="totais_intervalos" class="mi-totais" aria-live="polite"></div>
                <div id="datatable-list-intervalos"></div>
                <p class="mi-notas">Faturamento que movimentou o estoque, sem notas canceladas, pela data do movimento. Estoque atual dos setores da empresa que compõem o estoque atual.</p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: intervalos, painel "Mais filtros", totais e as entradas/saídas por intervalo */
    .mi-intervalos { border: 1px solid #e5e9f0; border-radius: 12px; padding: .5rem 1rem .75rem; margin-bottom: .75rem; }
    .mi-intervalos legend { width: auto; font-size: .9rem; font-weight: 600; padding: 0 .35rem; margin-bottom: .25rem; }
    .mi-lista { display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
    .mi-intervalo { display: flex; align-items: center; gap: .35rem; }
    .mi-intervalo .mi-numero { font-weight: 600; color: #475569; min-width: 1.4rem; }
    .mi-intervalo input { width: 9.5rem; }
    .mi-acoes { margin-top: .5rem; display: flex; gap: .5rem; flex-wrap: wrap; }
    .mi-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .mi-mais-filtros .tela-filtros { align-items: flex-start; }
    body.tela-nova .tela .tela-filtros .mi-empresa { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 18rem; }
    body.tela-nova .tela .tela-filtros .mi-busca { flex: 2 1 15rem; min-width: min(14rem, 100%); max-width: 24rem; }
    body.tela-nova .tela .tela-filtros .mi-lista { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .mi-largo { flex: 3 1 20rem; min-width: min(16rem, 100%); max-width: 36rem; }
    body.tela-nova .tela .tela-filtros .mi-curto { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 16rem; }
    .mi-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .mi-totais b { color: #1f2937; }
    .mi-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    .mi-notas { margin: .75rem 0 0; font-size: .78rem; color: #64748b; }
    .mi-es { display: block; white-space: nowrap; line-height: 1.25; }
    .mi-es .mi-e { color: #166534; }
    .mi-es .mi-s { color: #9a3412; }
    .mi-es .mi-zero { color: #cbd5e1; }
    @media (max-width: 767.98px) {
        body.tela-nova .tela .tela-filtros .mi-empresa,
        body.tela-nova .tela .tela-filtros .mi-busca,
        body.tela-nova .tela .tela-filtros .mi-lista,
        body.tela-nova .tela .tela-filtros .mi-largo,
        body.tela-nova .tela .tela-filtros .mi-curto { flex-basis: 100%; max-width: none; }
        .mi-lista { gap: .5rem; }
        .mi-intervalo { width: 100%; gap: .25rem; }
        .mi-intervalo input { flex: 1 1 0; width: auto; min-width: 0; padding-left: .4rem; padding-right: .25rem; }
        .mi-intervalo .mi-remover { padding-left: .25rem; padding-right: .25rem; }
    }
</style>
<?= $this->endSection() ?>
