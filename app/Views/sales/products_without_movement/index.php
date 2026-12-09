<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// "Mais ações" e prévia (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Produtos sem movimentação</h1>
                <p>Produtos que venderam pouco ou nada no período, com o estoque parado e o giro</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-produtos-sem-movimentacao', 'o relatório de produtos sem movimentação') ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1044.02') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar <span class="qtd-selecionados"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros (ou só os marcados)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF (agrupado como na tela)</a>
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
                <form id="filtros-sem-movimento" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto, código ou código de barras">
                        </div>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_dias" title="Dias até a data final; a data inicial é calculada">Dias</label>
                        <input type="number" id="filtro_dias" class="form-control" min="1" max="3660" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_giro_minimo" class="obrigatorio" title="Mostra os produtos com giro igual ou abaixo deste %. 0 = só os que não venderam nada">% mínimo de giro</label>
                        <input type="number" id="filtro_giro_minimo" class="form-control" min="0" max="100" step="0.01" inputmode="decimal" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estoque">Estoque atual</label>
                        <select id="filtro_estoque" class="form-control" data-segmentos>
                            <option value="todas" selected>Todas</option>
                            <option value="positivo">Positivo</option>
                            <option value="zerado">Zerado</option>
                            <option value="negativo">Negativo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Empresa, setor, situação do cadastro, marca, grupo e subgrupo">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do produto e números do período">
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

                <div id="painel_mais_filtros" class="sm-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_filial">Empresa</label>
                            <select id="filtro_filial" class="form-control">
                                <option value="">Todas as liberadas</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_setor">Setor</label>
                            <select id="filtro_setor" class="form-control">
                                <option value="">Todos os setores liberados</option>
                            </select>
                            <small class="ajuda">Vale para o estoque e para os movimentos.</small>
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
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Produtos sem movimentação">
            <div class="card-body">
                <div id="totais_sem_movimento" class="sm-totais" aria-live="polite"></div>
                <div id="datatable-list-sem-movimento"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", linha de totais e cabeçalho dos grupos na grid */
    .sm-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .sm-mais-filtros .tela-filtros { align-items: flex-start; }
    .sm-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .sm-totais b { color: #1f2937; }
    tr.sm-grupo td { white-space: normal !important; max-width: 1px; background: #eef2f6 !important; font-weight: 600; color: #1e1d3f; border-top: 2px solid #cbd5e1; cursor: default; }
    tr.sm-grupo .sm-grupo-totais { display: inline-block; font-weight: 400; color: #475569; font-size: .8rem; margin-left: .5rem; }
</style>
<?= $this->endSection() ?>
