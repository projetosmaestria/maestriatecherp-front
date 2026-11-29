<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// "Mais ações" (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$avisosAcoes = ['ver-produto' => '009.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Produtos pendentes</h1>
                <p>Itens de pedidos de venda que ainda faltam entregar, com o estoque e o que ele atende</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-produtos-pendentes', 'o relatório de produtos pendentes') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-pendentes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Produto, código, pedido ou cliente">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_atendimento">Atendimento</label>
                        <select id="filtro_atendimento" class="form-control">
                            <option value="">Todos os itens</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_data">Período pela</label>
                        <select id="filtro_tipo_data" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_situacoes">Situação do pedido</label>
                        <select id="filtro_situacoes" class="form-control" multiple data-placeholder="Todas"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="hidden" id="filtro_cliente">
                            <span id="filtro_cliente_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o cliente">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="filtro_cliente_buscar" class="btn btn-default" title="Escolher o cliente"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor">Vendedor</label>
                        <select id="filtro_vendedor" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Empresa, setor do estoque, transportadora, último fornecedor, grupo, marca e pedidos destacados">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com campos do pedido, do produto e do atendimento">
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

                <div id="painel_mais_filtros" class="pp-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_filial">Empresa</label>
                            <select id="filtro_filial" class="form-control">
                                <option value="">Todas as liberadas</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_setor">Estoque do setor</label>
                            <select id="filtro_setor" class="form-control">
                                <option value="">Setores do estoque atual</option>
                            </select>
                            <small class="ajuda">Escolhendo um setor, só aparecem os produtos dele.</small>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_transportadora_texto">Transportadora</label>
                            <div class="input-group">
                                <input type="hidden" id="filtro_transportadora">
                                <span id="filtro_transportadora_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher a transportadora">Todas</span>
                                <div class="input-group-append">
                                    <button type="button" id="filtro_transportadora_buscar" class="btn btn-default" title="Escolher a transportadora"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="filtro_ult_fornecedor_texto" title="Último fornecedor do cadastro do produto">Último fornecedor</label>
                            <div class="input-group">
                                <input type="hidden" id="filtro_ult_fornecedor">
                                <span id="filtro_ult_fornecedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o último fornecedor">Todos</span>
                                <div class="input-group-append">
                                    <button type="button" id="filtro_ult_fornecedor_buscar" class="btn btn-default" title="Escolher o último fornecedor"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_grupo">Grupo</label>
                            <select id="filtro_grupo" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_marca" id="rotulo_marca">Marca</label>
                            <select id="filtro_marca" class="form-control" multiple data-placeholder="Todas"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_destacados">Pedidos destacados</label>
                            <select id="filtro_destacados" class="form-control"></select>
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Produtos pendentes">
            <div class="card-body">
                <div id="totais_pendentes" class="pp-totais" aria-live="polite"></div>
                <div id="datatable-list-pendentes"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", linha de totais e cabeçalho dos grupos na grid */
    .pp-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .pp-mais-filtros .tela-filtros { align-items: flex-start; }
    .pp-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .pp-totais b { color: #1f2937; }
    tr.pp-grupo td { white-space: normal !important; max-width: 1px; background: #eef2f6 !important; font-weight: 600; color: #375265; border-top: 2px solid #cbd5e1; cursor: default; }
    tr.pp-grupo .pp-grupo-totais { display: inline-block; font-weight: 400; color: #475569; font-size: .8rem; margin-left: .5rem; }
</style>
<?= $this->endSection() ?>
