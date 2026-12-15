<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório de produtos</h1>
                <p>Cadastro dos produtos com os campos escolhidos, estoque atual e, se quiser, composição, clientes e fornecedores</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-produtos', 'o relatório de produtos') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os produtos dos filtros</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX, uma aba por seção)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV (só os campos)</a>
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
                <form id="filtros-relatorio-produtos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código, identificação ou código de barras">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="ativos" selected>Ativos</option>
                            <option value="inativos">Inativos</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_campos">Campos</label>
                        <select id="filtro_campos" class="form-control" multiple data-placeholder="Descrição"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_exibir">Exibir</label>
                        <select id="filtro_exibir" class="form-control" multiple data-placeholder="Só os campos"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ordem">Ordem</label>
                        <select id="filtro_ordem" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Código, grupo, subgrupo, marca, categoria, fornecedor, classificação fiscal, setores, local, tipos, datas, promoção e integração">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_periodos" class="rp-painel d-none" aria-label="Períodos das notas">
                    <div class="tela-filtros">
                        <div class="form-group d-none" id="grupo_periodo_clientes">
                            <label>Clientes que compraram de / até <small class="text-muted">(até 2 anos)</small></label>
                            <div class="d-flex rp-periodo">
                                <input type="date" id="filtro_clientes_de" class="form-control" aria-label="Clientes: data inicial">
                                <input type="date" id="filtro_clientes_ate" class="form-control" aria-label="Clientes: data final">
                            </div>
                        </div>
                        <div class="form-group d-none" id="grupo_periodo_fornecedores">
                            <label>Fornecedores que venderam de / até <small class="text-muted">(até 2 anos)</small></label>
                            <div class="d-flex rp-periodo">
                                <input type="date" id="filtro_fornecedores_de" class="form-control" aria-label="Fornecedores: data inicial">
                                <input type="date" id="filtro_fornecedores_ate" class="form-control" aria-label="Fornecedores: data final">
                            </div>
                        </div>
                    </div>
                </div>

                <div id="painel_mais_filtros" class="rp-painel d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label>Código de / até</label>
                            <div class="d-flex rp-periodo">
                                <input type="number" min="1" id="filtro_codigo_de" class="form-control" aria-label="Código inicial" placeholder="Inicial">
                                <input type="number" min="1" id="filtro_codigo_ate" class="form-control" aria-label="Código final" placeholder="Final">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_subgrupo">Subgrupo</label>
                            <select id="filtro_subgrupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_marca" id="rotulo_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" multiple data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_categoria">Categoria</label>
                            <select id="filtro_categoria" class="form-control" multiple data-placeholder="Todas"></select>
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
                        <div class="form-group">
                            <label for="filtro_ncm" title="NCM da classificação fiscal; vale o começo (ex.: 8507)">NCM começa com</label>
                            <input type="text" id="filtro_ncm" class="form-control" inputmode="numeric" maxlength="10" placeholder="Todos">
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_setores" title="De onde vêm o estoque e o local. Sem escolha: os setores liberados que compõem o estoque atual">Setores do estoque</label>
                            <select id="filtro_setores" class="form-control" multiple data-placeholder="Os que compõem o estoque atual"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_local">Local do produto</label>
                            <select id="filtro_local" class="form-control">
                                <option value="">Todos</option>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_tipos">Tipos de produto</label>
                            <select id="filtro_tipos" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_indexado">Indexado</label>
                            <select id="filtro_indexado" class="form-control" data-sim-nao></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_site">No site</label>
                            <select id="filtro_site" class="form-control" data-sim-nao></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_fotos">Com foto</label>
                            <select id="filtro_fotos" class="form-control" data-sim-nao></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_observacoes">Com observações</label>
                            <select id="filtro_observacoes" class="form-control" data-sim-nao></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_data">Data de</label>
                            <div class="d-flex rp-periodo">
                                <select id="filtro_data" class="form-control" aria-label="Tipo de data">
                                    <option value="cadastro">Cadastro</option>
                                    <option value="recadastro">Recadastro</option>
                                </select>
                                <input type="date" id="filtro_data_de" class="form-control" aria-label="Data inicial">
                                <input type="date" id="filtro_data_ate" class="form-control" aria-label="Data final">
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Lançamento</label>
                            <div class="custom-control custom-switch mt-2">
                                <input type="checkbox" class="custom-control-input" id="filtro_lancamento">
                                <label class="custom-control-label" for="filtro_lancamento">Somente em lançamento</label>
                            </div>
                            <div class="d-flex rp-periodo mt-1 d-none" id="grupo_lancamento">
                                <input type="date" id="filtro_lancamento_de" class="form-control" aria-label="Lançamento: data inicial">
                                <input type="date" id="filtro_lancamento_ate" class="form-control" aria-label="Lançamento: data final">
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Promoção</label>
                            <div class="custom-control custom-switch mt-2">
                                <input type="checkbox" class="custom-control-input" id="filtro_promocao">
                                <label class="custom-control-label" for="filtro_promocao" title="Promoção vigente na sua tabela de preço padrão">Somente em promoção</label>
                            </div>
                        </div>
                        <div class="form-group d-none" id="grupo_canal">
                            <label for="filtro_canal">Integração</label>
                            <select id="filtro_canal" class="form-control">
                                <option value="">Nenhuma</option>
                            </select>
                            <div class="custom-control custom-switch mt-1">
                                <input type="checkbox" class="custom-control-input" id="filtro_nao_integrados">
                                <label class="custom-control-label" for="filtro_nao_integrados">Produtos não integrados</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Relatório de produtos">
            <div class="card-body">
                <div id="datatable-list-relatorio-produtos"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painéis de filtros, cabeçalho de agrupamento e seções de cada produto na grid */
    .rp-painel { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .rp-painel .tela-filtros { align-items: flex-start; }
    .rp-periodo { gap: .35rem; }
    .rp-periodo select { max-width: 9.5rem; }
    tr.rp-grupo td { white-space: normal !important; max-width: 1px; background: #eef2f6 !important; font-weight: 600; color: #375265; border-top: 2px solid #cbd5e1; cursor: default; }
    tr.rp-grupo .rp-grupo-qtd { font-weight: 400; color: #475569; font-size: .8rem; margin-left: .5rem; }
    .rp-secao { margin-top: .35rem; font-size: .78rem; color: #475569; }
    .rp-secao > b { display: block; color: #375265; font-weight: 600; }
    .rp-secao ul { margin: 0; padding-left: 1rem; }
    .rp-secao li { margin: 0 0 .1rem; }
    .rp-secao .rp-vazio { font-style: italic; }
</style>
<?= $this->endSection() ?>
