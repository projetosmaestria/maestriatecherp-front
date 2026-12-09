<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Prévia do produto: sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Planilha do estoque geral</h1>
                <p>Estoques, pedidos, movimentos e vendas do período e o valor do estoque de cada produto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-planilha-do-estoque-geral', 'a planilha do estoque geral') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('061.01') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar <span class="qtd-selecionados"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros (ou só os marcados)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('009.11', 'data-aviso-custos') ?> <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-planilha" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto, código ou código de barras">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setores">Setores</label>
                        <select id="filtro_setores" class="form-control" multiple data-placeholder="Todos os liberados"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estoque">Situação do estoque</label>
                        <select id="filtro_estoque" class="form-control" data-segmentos>
                            <option value="todas" selected>Todas</option>
                            <option value="positivo">Positivo</option>
                            <option value="negativo">Negativo</option>
                            <option value="zerado">Zerado</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_tipo_estoque" title="Qual estoque decide a situação">Pelo estoque</label>
                        <select id="filtro_tipo_estoque" class="form-control">
                            <option value="atual" selected>Atual</option>
                            <option value="real">Real</option>
                            <option value="inventario">Inventariado</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Empresa, unidade, tabela de preço, período, cadastro, tipos, grupos e vendas">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do produto, estoques, movimentos e vendas">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="pe-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_filial">Empresa</label>
                            <select id="filtro_filial" class="form-control">
                                <option value="">Todas as liberadas</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_unidade">Unidade das quantidades</label>
                            <select id="filtro_unidade" class="form-control" data-segmentos>
                                <option value="saida" data-rotulo="Saída" selected>Padrão de saída</option>
                                <option value="entrada" data-rotulo="Entrada">Padrão de entrada</option>
                                <option value="base" data-rotulo="Base">Unidade base</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_tabela">Tabela de preço</label>
                            <select id="filtro_tabela" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_cadastro">Cadastro do produto</label>
                            <select id="filtro_cadastro" class="form-control" data-segmentos>
                                <option value="todos" selected>Todos</option>
                                <option value="ativos">Ativos</option>
                                <option value="inativos">Inativos</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_tipos">Tipos de produto</label>
                            <select id="filtro_tipos" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group">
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
                    </div>
                    <h6 class="pe-subtitulo">Movimentos e vendas do período</h6>
                    <div class="tela-filtros">
                        <div class="form-group filtro-curto">
                            <label for="filtro_data_inicial">De</label>
                            <input type="date" id="filtro_data_inicial" class="form-control">
                        </div>
                        <div class="form-group filtro-curto">
                            <label for="filtro_data_final">Até</label>
                            <input type="date" id="filtro_data_final" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="filtro_tipo_mvto">Movimentos gerados por</label>
                            <select id="filtro_tipo_mvto" class="form-control">
                                <option value="">Todos</option>
                            </select>
                            <small class="ajuda">Vale para saldo anterior, entradas e saídas.</small>
                        </div>
                        <div class="form-group">
                            <label for="filtro_somente_movimentados">Produtos</label>
                            <select id="filtro_somente_movimentados" class="form-control" data-segmentos>
                                <option value="" selected>Todos</option>
                                <option value="S" data-rotulo="Com movimento">Só os que movimentaram</option>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_transacoes">Transações das vendas</label>
                            <select id="filtro_transacoes" class="form-control" multiple data-placeholder="Padrão: as marcadas para o BI (ou as de venda)"></select>
                            <small class="ajuda">Notas de saída somam e de entrada (devolução) subtraem na venda, no custo e no lucro.</small>
                        </div>
                        <div class="form-group">
                            <label for="filtro_series">Séries</label>
                            <select id="filtro_series" class="form-control" multiple data-placeholder="Todas"></select>
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Planilha do estoque geral">
            <div class="card-body">
                <div id="grupo_aberto" class="pe-grupo-aberto d-none"></div>
                <div id="totais_planilha" class="pe-totais" aria-live="polite"></div>
                <div id="datatable-list-planilha"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", grupo aberto, linha de totais e rodapé de totais da grid */
    .pe-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .pe-mais-filtros .tela-filtros { align-items: flex-start; }
    .pe-subtitulo { font-size: .8rem; font-weight: 600; color: #1e1d3f; text-transform: uppercase; letter-spacing: .03em; margin: .75rem 0 .25rem; }
    .pe-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .pe-totais b { color: #1f2937; }
    .pe-grupo-aberto { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .5rem; }
    #datatable-planilha-lista tfoot td { font-weight: 600; border-top: 2px solid #cbd5e1; background: #f8fafc; }
</style>
<?= $this->endSection() ?>
