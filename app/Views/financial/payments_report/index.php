<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da linha (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$avisosAcoes = ['ver-titulo' => '115.01', 'ver-fornecedor' => '002.01', 'ver-pagamentos' => '115.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Relatório de pagamentos: só o que é exclusivo desta tela (painel "Mais filtros", quadros, gráfico, grupos do analítico) */
    .rp-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .rp-mais-filtros .tela-filtros { align-items: flex-start; }
    .rp-situacoes { display: flex; flex-wrap: wrap; gap: .25rem 1rem; padding-top: .35rem; }
    #rp_kpis { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
    #rp_tabela tfoot td { font-weight: 700; border-top: 2px solid var(--tn-principal, #1e1d3f); background: var(--tn-claro, #f3f6f9); }
    #rp_tabela td.rp-largo { min-width: 220px; }
    #rp_tabela tr.rp-grupo td { background: #e8eef3; font-weight: 600; cursor: default; white-space: normal; }
    #rp_tabela thead th { white-space: normal; }
    #rp_tabela tr.rp-grupo .rp-grupo-totais { font-weight: 400; font-size: .85rem; color: #475569; }
    .rp-grafico-area { position: relative; height: 320px; }
    #rp_selecao { font-size: .85rem; margin: .25rem 0 .5rem; }
    .rp-atraso { color: var(--tn-erro, #b91c1c); font-weight: 600; }
    @media (max-width: 576px) { #rp_kpis { grid-template-columns: 1fr 1fr; } #rp_tabela td.rp-largo { min-width: 0; } .rp-grafico-area { height: 260px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório de pagamentos</h1>
                <p>Títulos do contas a pagar totalizados como você escolher, com juros e multa até hoje ou até uma data.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-pagamentos', 'o relatório de pagamentos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar <span class="qtd-selecionados"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros (ou só as linhas marcadas)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="rp_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="rp_tipo">Tipo</label>
                        <select id="rp_tipo" class="form-control" data-segmentos>
                            <option value="sintetico">Sintético</option>
                            <option value="analitico">Analítico</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="rp_agrupar">Totalizar por</label>
                        <select id="rp_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label id="rotulo_situacoes">Situação</label>
                        <div class="rp-situacoes" id="rp_situacoes" role="group" aria-labelledby="rotulo_situacoes">
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="rp_situacao_<?= $valor ?>" value="<?= $valor ?>">
                                    <label class="custom-control-label" for="rp_situacao_<?= $valor ?>"><?= esc($nome) ?></label>
                                </div>
                            <?php endforeach ?>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rp_tipo_data">Data</label>
                        <select id="rp_tipo_data" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rp_periodo">Período</label>
                        <select id="rp_periodo" class="form-control">
                            <option value="">Qualquer data</option>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="ano">Este ano</option>
                            <option value="ate_hoje">Até hoje</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="rp_datas">
                        <label for="rp_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="rp_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="rp_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rp_filial">Empresa</label>
                        <select id="rp_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rp_tipo_pagamento">Tipo de pagamento</label>
                        <select id="rp_tipo_pagamento" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rp_fornecedor_texto">Fornecedor</label>
                        <div class="input-group">
                            <input type="hidden" id="rp_fornecedor">
                            <span id="rp_fornecedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o fornecedor">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="rp_fornecedor_buscar" class="btn btn-default" title="Escolher o fornecedor"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="rp_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="rp_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, documento ou nome do grupo">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="rp_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Posição em, títulos agrupados, planos fora do resultado e nome do fornecedor">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do título e do fornecedor">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas dos títulos no relatório analítico (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="rp-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="rp_posicao">Posição em</label>
                            <input type="date" id="rp_posicao" class="form-control" title="Como estava neste dia: só títulos lançados até a data, com a situação daquele dia e os juros até ela">
                            <small class="ajuda">Em branco: a situação de hoje.</small>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rp_agrupamento">Títulos agrupados</label>
                            <select id="rp_agrupamento" class="form-control">
                                <?php foreach ($agrupamento as $valor => $nome): ?>
                                    <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="rp_nome">Nome do fornecedor</label>
                            <select id="rp_nome" class="form-control" data-segmentos>
                                <option value="R" data-rotulo="Razão social">Razão social / nome</option>
                                <option value="F" data-rotulo="Fantasia">Nome fantasia / apelido</option>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <div class="custom-control custom-checkbox mt-1">
                                <input type="checkbox" class="custom-control-input" id="rp_fora_resultado">
                                <label class="custom-control-label" for="rp_fora_resultado">Incluir os planos financeiros que não entram no resultado</label>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div class="kpis mb-2" id="rp_kpis" aria-live="polite"></div>

        <section class="card tn-card-grid mb-3" aria-label="Gráfico">
            <div class="card-header d-flex align-items-center justify-content-between py-2">
                <h2 class="h6 mb-0" id="rp_grafico_titulo">Gráfico</h2>
                <button type="button" class="btn btn-sm btn-light border" id="btnGrafico" aria-expanded="true" aria-controls="rp_grafico_corpo" title="Mostrar ou esconder o gráfico">
                    <i class="fas fa-chevron-up"></i>
                </button>
            </div>
            <div class="card-body" id="rp_grafico_corpo">
                <div class="rp-grafico-area"><canvas id="rp_grafico" aria-label="Gráfico de barras dos totais"></canvas></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Relatório de pagamentos">
            <div class="card-body">
                <div id="rp_selecao" class="text-muted d-none" aria-live="polite"></div>
                <div id="rp_grid"></div>
            </div>
        </section>
        <p class="text-muted small">
            Total c/ juros e multa = valor − desconto + juros + multa. Nos títulos em aberto, os juros e a multa são calculados
            até hoje (ou até a "Posição em") pelas regras do tipo de pagamento, com a carência e os dias úteis, sem gravar nada; nos pagos,
            valem os gravados na baixa; nos perdidos, não há juros. Totalizando por centro de custo, plano financeiro, projeto ou atividade,
            o título com rateio entra dividido na proporção de cada parte.
        </p>
    </div>
</div>

<?= $this->endSection() ?>
