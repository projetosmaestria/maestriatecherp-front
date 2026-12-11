<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Produtos nos setores</h1>
                <p>Saldo de cada produto nos setores, com subtotal por setor e total geral</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-produtos-nos-setores', 'o relatório de produtos nos setores') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os registros dos filtros</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF (agrupado por setor)</a>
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
                <form id="filtros-produtos-setores" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, identificação, código de barras ou local">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_setores">Setores</label>
                        <select id="filtro_setores" class="form-control" multiple data-placeholder="Todos os liberados"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estoque">Situação do estoque</label>
                        <select id="filtro_estoque" class="form-control" data-segmentos>
                            <option value="todas" selected>Todas</option>
                            <option value="positivo">Positivo</option>
                            <option value="zerado">Zerado</option>
                            <option value="negativo">Negativo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_lotes" class="d-block">Lotes/séries</label>
                        <div class="custom-control custom-switch mt-2">
                            <input type="checkbox" class="custom-control-input" id="filtro_lotes">
                            <label class="custom-control-label" for="filtro_lotes">Exibir lote/série</label>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Empresa, produto, situação do cadastro, marca, grupo, subgrupo, último fornecedor e tabela de preço">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="ps-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_filial">Empresa</label>
                            <select id="filtro_filial" class="form-control">
                                <option value="">Todas as liberadas</option>
                            </select>
                        </div>
                        <div class="form-group filtro-produto">
                            <label for="filtro_produto_texto">Produto</label>
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group">
                                <input type="text" id="filtro_produto_texto" class="form-control" placeholder="Todos os produtos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarProduto" title="Buscar produto" aria-label="Buscar produto"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProduto" title="Todos os produtos" aria-label="Limpar produto"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_cadastro">Cadastro do produto</label>
                            <select id="filtro_cadastro" class="form-control" data-segmentos>
                                <option value="ativos" selected>Ativos</option>
                                <option value="inativos">Inativos</option>
                                <option value="todos">Todos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_marca" id="rotulo_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" multiple data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group filtro-produto">
                            <label for="filtro_fornecedor_texto" title="Último fornecedor do cadastro do produto">Último fornecedor</label>
                            <input type="hidden" id="filtro_fornecedor">
                            <div class="input-group">
                                <input type="text" id="filtro_fornecedor_texto" class="form-control" placeholder="Todos os fornecedores" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar fornecedor" aria-label="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparFornecedor" title="Todos os fornecedores" aria-label="Limpar fornecedor"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group d-none" id="grupo_tabela">
                            <label for="filtro_tabela" title="Tabela do preço de venda (padrão: a sua)">Tabela de preço</label>
                            <select id="filtro_tabela" class="form-control"></select>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Produtos nos setores">
            <div class="card-body">
                <div id="totais_produtos_setores" class="ps-totais" aria-live="polite"></div>
                <div id="datatable-list-produtos-setores"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", totais, cabeçalho de setor e lotes/séries na grid */
    .ps-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .ps-mais-filtros .tela-filtros { align-items: flex-start; }
    .ps-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .ps-totais b { color: #1f2937; }
    tr.ps-setor td { white-space: normal !important; max-width: 1px; background: #eef2f6 !important; font-weight: 600; color: #1e1d3f; border-top: 2px solid #cbd5e1; cursor: default; }
    tr.ps-setor .ps-setor-totais { display: inline-block; font-weight: 400; color: #475569; font-size: .8rem; margin-left: .5rem; }
    .ps-lotes { margin: .25rem 0 0; padding: 0; list-style: none; font-size: .78rem; color: #475569; }
    .ps-lotes li { display: inline-block; margin: 0 .75rem .15rem 0; }
</style>
<?= $this->endSection() ?>
