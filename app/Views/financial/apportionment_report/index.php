<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da linha (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$avisosAcoes = ['ver-recebimento' => '102.01', 'ver-pagamento' => '115.01', 'ver-cliente' => '001.01', 'ver-fornecedor' => '002.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Relatório de rateios: só o que é exclusivo desta tela (quadros e linhas de grupo) */
    #rat_kpis { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); }
    #rat_tabela td.rat-largo { min-width: 200px; }
    #rat_tabela thead th { white-space: normal; }
    #rat_tabela tr.rat-grupo td { background: #e8eef3; font-weight: 600; cursor: default; white-space: normal; }
    #rat_tabela tr.rat-grupo .rat-grupo-totais { font-weight: 400; font-size: .85rem; color: #475569; }
    #rat_selecao { font-size: .85rem; margin: .25rem 0 .5rem; }
    .rat-diferente { color: #92400e; font-size: .8rem; white-space: normal; }
    @media (max-width: 576px) { #rat_kpis { grid-template-columns: 1fr 1fr; } #rat_tabela td.rat-largo { min-width: 0; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório de rateios</h1>
                <p>Títulos a receber e a pagar rateados, linha a linha, por plano financeiro, centro de custo e projeto.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-rateios', 'o relatório de rateios') ?>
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
                <form id="rat_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="rat_tipo">Tipo</label>
                        <select id="rat_tipo" class="form-control" data-segmentos>
                            <option value="analitico">Analítico</option>
                            <option value="sintetico">Sintético</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="rat_agrupar">Agrupar por</label>
                        <select id="rat_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rat_naturezas">Mostrar</label>
                        <select id="rat_naturezas" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rat_situacao">Situação</label>
                        <select id="rat_situacao" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rat_tipo_data">Data</label>
                        <select id="rat_tipo_data" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rat_periodo">Período</label>
                        <select id="rat_periodo" class="form-control">
                            <option value="">Qualquer data</option>
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="proximo_mes">Próximo mês</option>
                            <option value="ano">Este ano</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="rat_datas">
                        <label for="rat_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="rat_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="rat_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rat_filial">Empresa</label>
                        <select id="rat_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rat_titulos">Títulos agrupados</label>
                        <select id="rat_titulos" class="form-control" title="O título agrupado em outro tem o mesmo rateio do título gerado: os dois juntos contam o valor duas vezes"></select>
                    </div>
                    <?php foreach (['cliente' => 'Cliente', 'fornecedor' => 'Fornecedor'] as $pessoa => $rotulo): ?>
                        <div class="form-group" data-pessoa="<?= $pessoa ?>">
                            <label for="rat_<?= $pessoa ?>_texto"><?= $rotulo ?></label>
                            <div class="input-group">
                                <input type="hidden" id="rat_<?= $pessoa ?>">
                                <span id="rat_<?= $pessoa ?>_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o <?= strtolower($rotulo) ?>">Todos</span>
                                <div class="input-group-append">
                                    <button type="button" id="rat_<?= $pessoa ?>_buscar" class="btn btn-default" title="Escolher o <?= strtolower($rotulo) ?>"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                        </div>
                    <?php endforeach ?>
                    <div class="form-group">
                        <label for="rat_nome">Nome em destaque</label>
                        <select id="rat_nome" class="form-control" data-segmentos>
                            <option value="R" data-rotulo="Razão social">Razão social / nome</option>
                            <option value="F" data-rotulo="Fantasia">Nome fantasia / apelido</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="rat_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="rat_texto" class="form-control" autocomplete="off" placeholder="Documento, cliente, fornecedor, plano ou centro de custo">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="rat_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do título e do rateio">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas do relatório analítico (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div class="kpis mb-2" id="rat_kpis" aria-live="polite"></div>

        <section class="card tn-card-grid" aria-label="Relatório de rateios">
            <div class="card-body">
                <div id="rat_selecao" class="text-muted d-none" aria-live="polite"></div>
                <div id="rat_grid"></div>
            </div>
        </section>
        <p class="text-muted small">
            Só aparecem os títulos com rateio, com o valor e o percentual gravados em cada linha. Recebimentos e pagamentos são
            totalizados separados. O aviso "rateio diferente do título" indica que a soma das linhas não fecha com o valor do título.
        </p>
    </div>
</div>

<?= $this->endSection() ?>
