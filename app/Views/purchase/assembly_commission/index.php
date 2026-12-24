<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Comissão sobre montagem</h1>
                <p>Comissão de cada responsável pelos produtos dos lotes de montagem, com subtotal por grupo e total geral</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-comissao-sobre-montagem', 'o relatório de comissão sobre montagem') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todas as linhas dos filtros</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF (agrupado)</a>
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
                <form id="filtros-comissao-montagem" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_periodo">Período por</label>
                        <select id="filtro_periodo" class="form-control" data-segmentos>
                            <option value="finalizacao" selected>Finalização</option>
                            <option value="abertura">Abertura</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação do lote</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="todos" selected>Todos</option>
                            <option value="A">Aberto</option>
                            <option value="F">Finalizado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control" data-segmentos>
                            <option value="lote" selected>Lote</option>
                            <option value="produto">Produto</option>
                            <option value="responsavel">Responsável</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_insumos" title="Componentes usados em cada produto do lote">Insumos</label>
                        <select id="filtro_insumos" class="form-control" data-segmentos>
                            <option value="" selected>Ocultar</option>
                            <option value="1">Mostrar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_valores" title="Valor unitário e total da comissão, na tela e nos arquivos">Valores</label>
                        <select id="filtro_valores" class="form-control" data-segmentos>
                            <option value="1" selected>Mostrar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Setor, produto produzido, responsável e lote de montagem">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="cm-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group filtro-largo">
                            <label for="filtro_setor">Setor de origem</label>
                            <select id="filtro_setor" class="form-control" data-placeholder="Todos os setores">
                                <option value=""></option>
                            </select>
                        </div>
                        <div class="form-group filtro-produto">
                            <label for="filtro_produto_texto">Produto produzido</label>
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group">
                                <input type="text" id="filtro_produto_texto" class="form-control" placeholder="Todos os produtos" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarProduto" title="Buscar produto" aria-label="Buscar produto"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProduto" title="Todos os produtos" aria-label="Limpar produto"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group filtro-produto">
                            <label for="filtro_responsavel_texto">Responsável</label>
                            <input type="hidden" id="filtro_responsavel">
                            <div class="input-group">
                                <input type="text" id="filtro_responsavel_texto" class="form-control" placeholder="Todos os responsáveis" readonly>
                                <div class="input-group-append">
                                    <button type="button" class="btn btn-outline-secondary" id="btnBuscarResponsavel" title="Buscar responsável" aria-label="Buscar responsável"><i class="fas fa-search"></i></button>
                                    <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparResponsavel" title="Todos os responsáveis" aria-label="Limpar responsável"><i class="fas fa-times"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_lote">Lote de montagem</label>
                            <input type="number" id="filtro_lote" class="form-control" min="1" step="1" inputmode="numeric" placeholder="Todos">
                            <small id="info_lote" class="form-text text-muted"></small>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Comissão sobre montagem">
            <div class="card-body">
                <div id="totais_comissao" class="cm-totais" aria-live="polite"></div>
                <div id="datatable-list-comissao"></div>
                <p class="cm-legenda" id="legenda_regra"></p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", totais, cabeçalho de grupo e legenda da regra do lote grande */
    .cm-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .cm-mais-filtros .tela-filtros { align-items: flex-start; }
    .cm-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .cm-totais b { color: #1f2937; }
    tr.cm-grupo td { white-space: normal !important; max-width: 1px; background: #eef2f6 !important; font-weight: 600; color: #1e1d3f; border-top: 2px solid #cbd5e1; cursor: default; }
    tr.cm-grupo .cm-grupo-totais { display: inline-block; font-weight: 400; color: #475569; font-size: .8rem; margin-left: .5rem; }
    .cm-insumos { margin: .25rem 0 0; padding-left: 1rem; font-size: .8rem; color: #64748b; white-space: normal; }
    .cm-marca { font-weight: 700; color: #b45309; margin-left: .25rem; }
    .cm-legenda { margin: .75rem 0 0; font-size: .8rem; color: #64748b; }
</style>
<?= $this->endSection() ?>
