<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações em lote e "Mais ações" (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a API confere de novo
$avisosAcoes = [
    'solicitacoes' => '343.02', 'cotacao' => '029.02', 'orcamentos' => '027.02', 'transferir' => ['060.02', '053.02'],
    'ver-produto' => '009.01', 'movimentacao' => '051.01', 'custos' => '009.11',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Necessidade de compra</h1>
                <p>O que comprar para cobrir o consumo, com a conta explicada produto a produto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-necessidade-de-compra', 'a necessidade de compra') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros e as quantidades da grid</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Relatório em PDF</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-agrupar="fornecedor"><i class="fas fa-file-pdf text-danger mr-2"></i>Por fornecedor</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-agrupar="grupo"><i class="fas fa-file-pdf text-danger mr-2"></i>Por grupo</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" data-agrupar="marca"><i class="fas fa-file-pdf text-danger mr-2"></i>Por marca</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" id="btnLote" class="btn btn-primary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" disabled
                        title="Gerar solicitações, cotação, orçamentos ou transferência com os produtos marcados">
                        <i class="fas fa-cart-plus mr-1"></i> Comprar marcados <span id="qtd_lote"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_lote"></div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-necessidade" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, descrição, referência ou código de barras">
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_setores">Setores</label>
                        <select id="filtro_setores" class="form-control" multiple data-placeholder="Setores do estoque atual"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Mostrar</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <option value="falta" selected>Com falta</option>
                            <option value="abaixo_minimo" data-rotulo="Abaixo do mín.">Abaixo do mínimo</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_fornecedor_texto">Fornecedor</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_fornecedor">
                            <span id="filtro_fornecedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o fornecedor">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="filtro_fornecedor_buscar" class="btn btn-default" title="Escolher o fornecedor"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_modo_fornecedor">Fornecedor é o</label>
                        <select id="filtro_modo_fornecedor" class="form-control" data-segmentos>
                            <option value="ultimo" selected data-rotulo="Último">Último fornecedor</option>
                            <option value="produto" data-rotulo="Do produto">Fornecedor do produto</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_grupo">Grupo</label>
                        <select id="filtro_grupo" class="form-control" multiple data-placeholder="Todos"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_marca">Marca</label>
                        <select id="filtro_marca" class="form-control" multiple data-placeholder="Todas"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo do produto</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade">Quantidades na</label>
                        <select id="filtro_unidade" class="form-control" data-segmentos>
                            <option value="compra" selected data-rotulo="Un. de compra">Unidade de compra</option>
                            <option value="base" data-rotulo="Un. base">Unidade base</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnComoCalcular" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_como_calcular"
                            title="Meses de consumo, dias para cobrir, segurança e acertos">
                            <i class="fas fa-calculator mr-1"></i> Como calcular
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do produto e números da conta (falta, consumo, prazo...)">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros, a conta e as quantidades editadas">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_como_calcular" class="nc-como-calcular d-none" aria-label="Como calcular">
                    <p class="ajuda mb-2">
                        <b>Falta = estoque alvo − disponível.</b> Estoque alvo = o maior entre o estoque mínimo e o consumo diário × (prazo do fornecedor + dias para cobrir), mais a segurança;
                        o estoque máximo, quando há, é o teto. Disponível = estoque real pela fórmula de Parâmetros (<span id="texto_formula">estoque e reservas</span>).
                        A sugestão sai na unidade de compra, arredondada para cima.
                    </p>
                    <div class="tela-filtros">
                        <div class="form-group filtro-curto">
                            <label for="conta_meses">Meses de consumo</label>
                            <select id="conta_meses" class="form-control"></select>
                            <small class="ajuda" id="ajuda_meses">Média dos meses completos (o mês atual fica de fora).</small>
                        </div>
                        <div class="form-group filtro-curto">
                            <label for="conta_dias">Dias para cobrir</label>
                            <input type="number" id="conta_dias" class="form-control" min="0" max="365" step="1" value="30">
                            <small class="ajuda">Somados ao prazo de entrega do fornecedor.</small>
                        </div>
                        <div class="form-group filtro-curto">
                            <label for="conta_seguranca">Segurança (%)</label>
                            <input type="number" id="conta_seguranca" class="form-control" min="0" max="300" step="1" value="0">
                            <small class="ajuda">Acrescenta ao estoque alvo.</small>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Consumo</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="conta_acertos">
                                <label class="custom-control-label" for="conta_acertos">Incluir acertos de saída</label>
                            </div>
                            <small class="ajuda">Faturamento, produção e requisições sempre entram.</small>
                        </div>
                    </div>
                </div>
                <div id="etiquetas_conta" class="fa-etiquetas"></div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Necessidade de compra">
            <div class="card-body">
                <div id="aviso_editados" class="alert alert-info py-2 small d-none" role="status"></div>
                <div id="datatable-list-necessidade"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: "Comprar" editável na grid, painel "Como calcular" e a conta/gráfico da prévia */
    .nc-comprar .input-group { min-width: 130px; max-width: 170px; margin-left: auto; }
    .nc-comprar.nc-alterado .form-control { border-color: #375265; font-weight: 600; }
    .nc-como-calcular { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .nc-como-calcular .tela-filtros { align-items: flex-start; } /* campos na mesma linha mesmo com dicas de tamanhos diferentes */
    .nc-como-calcular .custom-switch { min-height: 2.5rem; display: flex; align-items: center; }
    .nc-conta td { border-top: 1px dashed #e5e9f0; padding: .3rem .25rem; }
    .nc-secao summary { cursor: pointer; list-style-position: inside; }
    .nc-secao.nc-destaque { background: #fff7e0; transition: background .4s; }
    .nc-grafico { display: flex; align-items: flex-end; gap: .5rem; height: 82px; margin-bottom: .5rem; }
    .nc-barra { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; flex: 1; }
    .nc-barra > div { width: 100%; max-width: 34px; background: #375265; border-radius: 4px 4px 0 0; }
    .nc-barra small { font-size: .65rem; color: #64748b; }
</style>
<?= $this->endSection() ?>
