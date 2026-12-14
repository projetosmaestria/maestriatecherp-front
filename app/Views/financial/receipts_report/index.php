<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da linha (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$avisosAcoes = ['ver-titulo' => '102.01', 'ver-cliente' => '001.01', 'ver-recebimentos' => '102.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Relatório de recebimentos: só o que é exclusivo desta tela (painel "Mais filtros", quadros, gráfico, grupos do analítico) */
    .rr-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .rr-mais-filtros .tela-filtros { align-items: flex-start; }
    .rr-situacoes { display: flex; flex-wrap: wrap; gap: .25rem 1rem; padding-top: .35rem; }
    #rr_kpis { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
    #rr_tabela tfoot td { font-weight: 700; border-top: 2px solid var(--tn-principal, #1e1d3f); background: var(--tn-claro, #f3f6f9); }
    #rr_tabela td.rr-largo { min-width: 220px; }
    #rr_tabela tr.rr-grupo td { background: #e8eef3; font-weight: 600; cursor: default; white-space: normal; }
    #rr_tabela thead th { white-space: normal; }
    #rr_tabela tr.rr-grupo .rr-grupo-totais { font-weight: 400; font-size: .85rem; color: #475569; }
    .rr-grafico-area { position: relative; height: 320px; }
    #rr_selecao { font-size: .85rem; margin: .25rem 0 .5rem; }
    .rr-atraso { color: var(--tn-erro, #b91c1c); font-weight: 600; }
    @media (max-width: 576px) { #rr_kpis { grid-template-columns: 1fr 1fr; } #rr_tabela td.rr-largo { min-width: 0; } .rr-grafico-area { height: 260px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório de recebimentos</h1>
                <p>Títulos do contas a receber totalizados como você escolher, com juros e multa até hoje ou até uma data.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-recebimentos', 'o relatório de recebimentos') ?>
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
                <form id="rr_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="rr_tipo">Tipo</label>
                        <select id="rr_tipo" class="form-control" data-segmentos>
                            <option value="sintetico">Sintético</option>
                            <option value="analitico">Analítico</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="rr_agrupar">Totalizar por</label>
                        <select id="rr_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label id="rotulo_situacoes">Situação</label>
                        <div class="rr-situacoes" id="rr_situacoes" role="group" aria-labelledby="rotulo_situacoes">
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="rr_situacao_<?= $valor ?>" value="<?= $valor ?>">
                                    <label class="custom-control-label" for="rr_situacao_<?= $valor ?>"><?= esc($nome) ?></label>
                                </div>
                            <?php endforeach ?>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rr_tipo_data">Data</label>
                        <select id="rr_tipo_data" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rr_periodo">Período</label>
                        <select id="rr_periodo" class="form-control">
                            <option value="">Qualquer data</option>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="ano">Este ano</option>
                            <option value="ate_hoje">Até hoje</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="rr_datas">
                        <label for="rr_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="rr_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="rr_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rr_filial">Empresa</label>
                        <select id="rr_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rr_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="hidden" id="rr_cliente">
                            <span id="rr_cliente_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o cliente">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="rr_cliente_buscar" class="btn btn-default" title="Escolher o cliente"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="rr_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="rr_texto" class="form-control" autocomplete="off" placeholder="Cliente, documento ou nome do grupo">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="rr_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Posição em, títulos agrupados, clientes com vencidos, cartório, planos fora do resultado e nome do cliente">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do título e do cliente">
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

                <div id="painel_mais_filtros" class="rr-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="rr_posicao">Posição em</label>
                            <input type="date" id="rr_posicao" class="form-control" title="Como estava neste dia: só títulos lançados até a data, com a situação daquele dia e os juros até ela">
                            <small class="ajuda">Em branco: a situação de hoje.</small>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rr_agrupamento">Títulos agrupados</label>
                            <select id="rr_agrupamento" class="form-control">
                                <?php foreach ($agrupamento as $valor => $nome): ?>
                                    <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rr_vencidos">Clientes com títulos vencidos</label>
                            <select id="rr_vencidos" class="form-control">
                                <?php foreach ($vencidos as $valor => $nome): ?>
                                    <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                <?php endforeach ?>
                            </select>
                            <small class="ajuda">Vencido: em aberto com vencimento antes da data inicial do vencimento (sem ela, antes de hoje).</small>
                        </div>
                        <div class="form-group">
                            <label for="rr_nome">Nome do cliente</label>
                            <select id="rr_nome" class="form-control" data-segmentos>
                                <option value="R" data-rotulo="Razão social">Razão social / nome</option>
                                <option value="F" data-rotulo="Fantasia">Nome fantasia / apelido</option>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <div class="custom-control custom-checkbox mt-1">
                                <input type="checkbox" class="custom-control-input" id="rr_cartorio_pendente">
                                <label class="custom-control-label" for="rr_cartorio_pendente">Em cartório: só os ainda não recebidos</label>
                            </div>
                            <div class="custom-control custom-checkbox mt-1">
                                <input type="checkbox" class="custom-control-input" id="rr_fora_resultado">
                                <label class="custom-control-label" for="rr_fora_resultado">Incluir os planos financeiros que não entram no resultado</label>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div class="kpis mb-2" id="rr_kpis" aria-live="polite"></div>

        <section class="card tn-card-grid mb-3" aria-label="Gráfico">
            <div class="card-header d-flex align-items-center justify-content-between py-2">
                <h2 class="h6 mb-0" id="rr_grafico_titulo">Gráfico</h2>
                <button type="button" class="btn btn-sm btn-light border" id="btnGrafico" aria-expanded="true" aria-controls="rr_grafico_corpo" title="Mostrar ou esconder o gráfico">
                    <i class="fas fa-chevron-up"></i>
                </button>
            </div>
            <div class="card-body" id="rr_grafico_corpo">
                <div class="rr-grafico-area"><canvas id="rr_grafico" aria-label="Gráfico de barras dos totais"></canvas></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Relatório de recebimentos">
            <div class="card-body">
                <div id="rr_selecao" class="text-muted d-none" aria-live="polite"></div>
                <div id="rr_grid"></div>
            </div>
        </section>
        <p class="text-muted small">
            Total c/ juros e multa = valor − desconto + acréscimo + juros + multa. Nos títulos em aberto, os juros e a multa são calculados
            até hoje (ou até a "Posição em") pelas regras do tipo de recebimento, com a carência e os dias úteis, sem gravar nada; nos recebidos,
            valem os gravados na baixa. Totalizando por centro de custo, plano financeiro ou projeto, o título com rateio entra dividido na
            proporção de cada parte.
        </p>
    </div>
</div>

<?= $this->endSection() ?>
