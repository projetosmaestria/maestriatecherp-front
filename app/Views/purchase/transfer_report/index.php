<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório de transferências</h1>
                <p>Transferências entre setores e requisições do período, com os produtos e o valor de cada movimentação</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-transferencias', 'o relatório de transferências') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todas as movimentações do filtro</h6>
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
                <form id="filtros-relatorio-transferencias" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="T">Transferências</option>
                            <option value="Q">Requisições</option>
                            <option value="TODOS">Transferências e requisições</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Movimento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem" id="rotulo_origem">Setor de origem</label>
                        <select id="filtro_origem" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_destino" id="rotulo_destino">Setor de destino</label>
                        <select id="filtro_destino" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_centro_custo">Centro de custo</label>
                        <select id="filtro_centro_custo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-produto">
                        <label for="filtro_requerente_texto">Requerente</label>
                        <input type="hidden" id="filtro_requerente">
                        <div class="input-group">
                            <input type="text" id="filtro_requerente_texto" class="form-control" placeholder="Todos" readonly>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarRequerente" title="Buscar requerente" aria-label="Buscar requerente"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparRequerente" title="Todos os requerentes" aria-label="Limpar requerente"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_producao">Ordem de produção (OP)</label>
                        <div class="input-group">
                            <input type="text" id="filtro_producao" class="form-control" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="Todas">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProducao" title="Buscar ordem de produção" aria-label="Buscar ordem de produção"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProducao" title="Todas as ordens de produção" aria-label="Limpar ordem de produção"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_pedido">Pedido</label>
                        <div class="input-group">
                            <input type="text" id="filtro_pedido" class="form-control" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarPedido" title="Buscar pedido" aria-label="Buscar pedido"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparPedido" title="Todos os pedidos" aria-label="Limpar pedido"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group rt-produtos">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="filtro_com_producao">
                            <label class="custom-control-label" for="filtro_com_producao">Só com OP</label>
                        </div>
                    </div>
                    <div class="form-group rt-produtos">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="filtro_produtos">
                            <label class="custom-control-label" for="filtro_produtos">Exibir produtos</label>
                        </div>
                    </div>
                    <div class="form-group rt-com-produtos d-none">
                        <label for="filtro_valor">Valor</label>
                        <select id="filtro_valor" class="form-control">
                            <option value="nenhum">Só a quantidade</option>
                        </select>
                    </div>
                    <div class="form-group rt-com-preco d-none">
                        <label for="filtro_tabela">Tabela de preços</label>
                        <select id="filtro_tabela" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Movimentações">
            <div class="card-body">
                <div id="totais_transferencias" class="rt-totais" aria-live="polite"></div>
                <div id="datatable-list-transferencias"></div>
                <p class="rt-legenda d-none" id="legenda_valor">
                    Valor na unidade base: quantidade × fator da unidade do item × <span id="legenda_valor_origem"></span>.
                </p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: totais e a lista de produtos dentro da linha da movimentação */
    .rt-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .rt-totais b { color: #1f2937; }
    .rt-produtos { align-self: end; padding-bottom: .4rem; }
    .rt-lista { list-style: none; margin: 0; padding: 0; font-size: .8rem; }
    .rt-lista li { padding: .15rem 0; border-bottom: 1px dotted #e2e8f0; display: flex; justify-content: space-between; gap: .75rem; }
    .rt-lista li:last-child { border-bottom: 0; }
    .rt-lista .rt-valor { white-space: nowrap; color: #334155; }
    .rt-lista .rt-total { font-weight: 600; color: #1f2937; }
    .rt-legenda { margin: .75rem 0 0; font-size: .8rem; color: #64748b; }
</style>
<?= $this->endSection() ?>
