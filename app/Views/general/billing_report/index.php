<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Relatórios gerenciais > Relatório Gerenciador de Faturamento (TRel_NotasFiscais do desktop): os filtros do desktop,
 * grid com os totais, o relatório em PDF (com agrupamento e detalhes de cada nota) e as seis planilhas do desktop.
 */
?>

<style>
    #datatable-faturamentos tbody tr.cancelada td { color: #8b95a1; }
    #datatable-faturamentos tbody tr.cancelada td:first-child { box-shadow: inset 4px 0 0 #c0392b; }
    .selo-es { display: inline-block; min-width: 1.6rem; text-align: center; padding: .05rem .4rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; }
    .selo-es.S { background: #e6f4ea; color: #1e7b34; }
    .selo-es.E { background: #e6f0fa; color: #1f5f99; }
    .totais-faturamento { display: flex; flex-wrap: wrap; gap: .35rem 1.25rem; font-size: .85rem; }
    .totais-faturamento b { font-variant-numeric: tabular-nums; }
    #mais_filtros .select2-container { min-width: 100%; }
    .grupo-marcar { display: flex; flex-wrap: wrap; gap: .25rem 1.1rem; }
    .planilha-item { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .3rem 1rem; white-space: nowrap; }
    .planilha-item .btn { padding: .1rem .45rem; font-size: .75rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Relatório gerenciador de faturamento</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-gerenciador-de-faturamento', 'o relatório gerenciador de faturamento') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-excel mr-1"></i> Planilhas</button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_planilhas">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnRelatorio" title="O Imprimir do SAX desktop: agrupado, com os totais e os detalhes de cada nota"><i class="fas fa-print mr-1"></i> Relatório em PDF</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data">Período por</label>
                        <select id="filtro_data" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">De</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Entrada/saída</label>
                        <select id="filtro_ent_sai" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_clifor_texto">Cliente/fornecedor</label>
                        <div class="input-group">
                            <div class="input-group-prepend">
                                <select id="filtro_cli_for" class="custom-select" style="max-width:7.6rem" aria-label="Cliente ou fornecedor"><option value="C">Cliente</option><option value="F">Fornecedor</option></select>
                            </div>
                            <input type="text" id="filtro_clifor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_clifor">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnBuscarCliFor" aria-label="Escolher o cliente ou fornecedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor/comprador</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnBuscarVendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ordem">Ordenar por</label>
                        <select id="filtro_ordem" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_nome_clifor">Nome do cliente/fornecedor</label>
                        <select id="filtro_nome_clifor" class="custom-select filtro-recarrega"></select>
                    </div>

                    <div class="collapse w-100" id="mais_filtros">
                        <div class="tela-filtros p-0">
                            <div class="form-group">
                                <label for="filtro_numero_de">Número de</label>
                                <input type="number" min="0" id="filtro_numero_de" class="form-control filtro-recarrega" placeholder="Início">
                            </div>
                            <div class="form-group">
                                <label for="filtro_numero_ate">Até</label>
                                <input type="number" min="0" id="filtro_numero_ate" class="form-control filtro-recarrega" placeholder="Fim">
                            </div>
                            <div class="form-group filtro-largo">
                                <label for="filtro_transacoes">Transações <button type="button" class="btn btn-link btn-sm p-0 ml-2 align-baseline" id="btnVendasBi" title="Marca só as transações de vendas BI (que geram BI e têm série)">Só vendas BI</button></label>
                                <select id="filtro_transacoes" multiple class="form-control"></select>
                            </div>
                            <div class="form-group filtro-largo">
                                <label for="filtro_series">Séries</label>
                                <select id="filtro_series" multiple class="form-control"></select>
                            </div>
                            <div class="form-group">
                                <label for="filtro_plano_texto">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="text" id="filtro_plano_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_plano">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border btn-busca" data-busca="plano" aria-label="Escolher o plano financeiro"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="filtro_centro_custo_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="text" id="filtro_centro_custo_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_centro_custo">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border btn-busca" data-busca="centro_custo" aria-label="Escolher o centro de custo"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="filtro_projeto_texto">Projeto</label>
                                <div class="input-group">
                                    <input type="text" id="filtro_projeto_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_projeto">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border btn-busca" data-busca="projeto" aria-label="Escolher o projeto"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="filtro_atividade_texto">Atividade</label>
                                <div class="input-group">
                                    <input type="text" id="filtro_atividade_texto" class="form-control" readonly placeholder="Todas"><input type="hidden" id="filtro_atividade">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border btn-busca" data-busca="atividade" aria-label="Escolher a atividade do projeto"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="filtro_nome_vendedor">Nome do vendedor</label>
                                <select id="filtro_nome_vendedor" class="custom-select filtro-recarrega"></select>
                            </div>
                            <fieldset class="form-group filtro-largo mb-1">
                                <legend class="col-form-label pt-0 pb-1" style="font-size:inherit">Notas</legend>
                                <div class="grupo-marcar">
                                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_sem_compartilhadas"><label class="custom-control-label" for="filtro_sem_compartilhadas">Desconsiderar vendas compartilhadas</label></div>
                                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_divergencia"><label class="custom-control-label" for="filtro_divergencia">Só com parcelas em divergência</label></div>
                                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_filtrar_status"><label class="custom-control-label" for="filtro_filtrar_status">Filtrar os itens pela situação</label></div>
                                </div>
                                <div class="grupo-marcar mt-1 d-none" id="grupo_status"></div>
                            </fieldset>
                            <fieldset class="form-group filtro-largo mb-1">
                                <legend class="col-form-label pt-0 pb-1" style="font-size:inherit">Produtos das notas</legend>
                                <div class="d-flex flex-wrap" style="gap:.5rem 1rem">
                                    <div style="min-width:14rem">
                                        <div class="input-group">
                                            <input type="text" id="filtro_grupo_texto" class="form-control" readonly placeholder="Grupo: todos" aria-label="Grupo de produtos"><input type="hidden" id="filtro_grupo">
                                            <div class="input-group-append"><button type="button" class="btn btn-light border btn-busca" data-busca="grupo" aria-label="Escolher o grupo de produtos"><i class="fas fa-search"></i></button></div>
                                        </div>
                                    </div>
                                    <select id="filtro_subgrupo" class="custom-select filtro-recarrega" style="max-width:16rem" aria-label="Subgrupo" disabled><option value="">Subgrupo: todos</option></select>
                                    <select id="filtro_marca" class="custom-select filtro-recarrega" style="max-width:16rem" aria-label="Marca"></select>
                                </div>
                            </fieldset>
                        </div>
                    </div>

                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" data-toggle="collapse" data-target="#mais_filtros" aria-expanded="false" aria-controls="mais_filtros"><i class="fas fa-sliders-h mr-1"></i> Mais filtros <span class="badge badge-primary ml-1 d-none" id="qtd_mais_filtros"></span></button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div class="totais-faturamento mt-1" id="totais"></div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<!-- Opções do relatório em PDF (o Imprimir do desktop) -->
<div class="modal fade" id="modalRelatorio" tabindex="-1" aria-labelledby="modalRelatorioTitulo" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalRelatorioTitulo">Relatório em PDF</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="rel_agrupar">Agrupar por</label>
                    <select id="rel_agrupar" class="custom-select"></select>
                </div>
                <fieldset class="form-group">
                    <legend class="col-form-label pt-0" style="font-size:inherit">Mostrar abaixo de cada nota</legend>
                    <div class="grupo-marcar" id="rel_detalhes"></div>
                </fieldset>
                <div class="form-group d-none" id="grupo_codigo_produto">
                    <label for="rel_codigo_produto">Código do produto</label>
                    <select id="rel_codigo_produto" class="custom-select"></select>
                </div>
                <div class="form-group">
                    <label for="rel_contato">Coluna de contato</label>
                    <select id="rel_contato" class="custom-select"></select>
                </div>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="rel_custos"><label class="custom-control-label" for="rel_custos">Exibir custo e total (no lugar dos valores de produtos e serviços)</label>
                </div>
                <p class="ajuda mt-2 mb-0" id="rel_limite"></p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGerarRelatorio"><i class="fas fa-print mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
