<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Financeiro > Previsto x realizado (169.02 por cenário e por centro de custo; 170.01 comparar cenários). Montado por
 * public/dist/js/financial/planned_actual/index.js com GET /previsto_realizado. Sem a permissão de uma visão, o botão
 * dela continua visível e mostra o aviso com o caminho da liberação.
 */
$anoAtual = (int) date('Y');
$meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Previsto x realizado</h1>
                <p>A previsão dos cenários comparada com o que foi realizado, conta a conta e mês a mês</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-previsto-x-realizado', 'o previsto x realizado') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('168.01') ?> href="<?= base_url('financial/scenarios') ?>" class="btn btn-outline-secondary"><i class="fas fa-chart-area mr-1"></i> Cenários</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('169.02', 'data-aviso-previsto') ?> <?= bloqueio_permissao('170.01', 'data-aviso-comparar') ?>
    data-pode-previsto="<?= $podePrevisto ? 'S' : 'N' ?>" data-pode-comparar="<?= $podeComparar ? 'S' : 'N' ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <div class="pr-visoes mb-3" role="group" aria-label="Visão do relatório">
                    <button type="button" class="btn btn-outline-secondary pr-visao" data-visao="cenario"><i class="fas fa-calendar-alt mr-1"></i> Por cenário</button>
                    <button type="button" class="btn btn-outline-secondary pr-visao" data-visao="comparar"><i class="fas fa-columns mr-1"></i> Comparar cenários</button>
                    <button type="button" class="btn btn-outline-secondary pr-visao" data-visao="centros"><i class="fas fa-sitemap mr-1"></i> Por centro de custo</button>
                </div>
                <form id="pr_filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo pr-so-cenario">
                        <label for="pr_cenario">Cenário</label>
                        <select id="pr_cenario" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo pr-so-comparar">
                        <label for="pr_cenarios">Cenários (do mesmo ano, até <span class="pr-max-cenarios">12</span>)</label>
                        <select id="pr_cenarios" class="form-control" multiple></select>
                    </div>
                    <div class="form-group filtro-curto pr-so-centros">
                        <label for="pr_ano">Ano</label>
                        <select id="pr_ano" class="form-control">
                            <?php for ($ano = $anoAtual + 2; $ano >= $anoAtual - 6; $ano--) : ?>
                                <option value="<?= $ano ?>" <?= $ano === $anoAtual ? 'selected' : '' ?>><?= $ano ?></option>
                            <?php endfor ?>
                        </select>
                    </div>
                    <div class="form-group pr-so-centros">
                        <label for="pr_filial">Empresa</label>
                        <select id="pr_filial" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo pr-so-centros">
                        <label for="pr_centros">Centros de custo (até <span class="pr-max-centros">8</span>)</label>
                        <select id="pr_centros" class="form-control" multiple></select>
                    </div>
                    <div class="form-group">
                        <label for="pr_regime">Realizado</label>
                        <select id="pr_regime" class="form-control" data-segmentos>
                            <option value="competencia" selected>Competência</option>
                            <option value="caixa" data-rotulo="Caixa">Caixa (conciliado)</option>
                        </select>
                    </div>
                    <div class="form-group" id="pr_grupo_situacao">
                        <label for="pr_situacao">Títulos</label>
                        <select id="pr_situacao" class="form-control" data-segmentos>
                            <option value="todos" selected>Todos</option>
                            <option value="pagos">Pagos</option>
                            <option value="abertos">Em aberto</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="pr_de">De</label>
                        <select id="pr_de" class="form-control">
                            <?php foreach ($meses as $i => $m) : ?><option value="<?= $i + 1 ?>" <?= $i === 0 ? 'selected' : '' ?>><?= $m ?></option><?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="pr_ate">Até</label>
                        <select id="pr_ate" class="form-control">
                            <?php foreach ($meses as $i => $m) : ?><option value="<?= $i + 1 ?>" <?= $i === 11 ? 'selected' : '' ?>><?= $m ?></option><?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="pr_tipo_conta">Tipo de conta</label>
                        <select id="pr_tipo_conta" class="form-control" data-segmentos>
                            <option value="" selected>Todas</option>
                            <option value="R">Resultado</option>
                            <option value="A">Ativo</option>
                            <option value="P">Passivo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="pr_itens">Contas</label>
                        <select id="pr_itens" class="form-control" data-segmentos>
                            <option value="N" selected data-rotulo="Do resultado">Que totalizam no resultado</option>
                            <option value="S">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="pr_zeradas">Sem valor</label>
                        <select id="pr_zeradas" class="form-control" data-segmentos>
                            <option value="N" selected>Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="pr_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="pr_limpar" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div id="pr_sem_acesso" class="alert alert-warning d-none" role="alert"></div>
        <div id="pr_vazio" class="alert alert-info d-none" role="status"></div>
        <div id="pr_avisos"></div>

        <div id="pr_painel" class="d-none">
            <div class="kpis mb-3" id="pr_kpis"></div>

            <div class="card mb-3">
                <div class="card-header"><h2 class="card-title" id="pr_titulo_grafico">Previsto e realizado</h2></div>
                <div class="card-body"><div class="dc-grafico"><canvas id="pr_grafico" role="img" aria-label="Previsto e realizado do resultado"></canvas></div></div>
            </div>

            <div class="card mb-3">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                    <h2 class="card-title">Plano financeiro</h2>
                    <div class="d-flex align-items-center flex-wrap pr-ferramentas" style="gap:.5rem">
                        <select id="pr_mostrar" class="form-control form-control-sm pr-seletor" aria-label="O que mostrar em cada célula">
                            <option value="ambos">Realizado e previsto</option>
                            <option value="diferenca">Diferença</option>
                            <option value="percentual">% atingido</option>
                        </select>
                        <select id="pr_conta_vertical" class="form-control form-control-sm pr-seletor pr-so-cenario" aria-label="Conta base da análise vertical">
                            <option value="">Sem análise vertical</option>
                        </select>
                        <select id="pr_mes_celular" class="form-control form-control-sm d-md-none da-seletor-mes pr-so-cenario" aria-label="Mês mostrado no celular"></select>
                        <select id="pr_coluna_celular" class="form-control form-control-sm d-md-none da-seletor-mes pr-nao-cenario" aria-label="Coluna mostrada no celular"></select>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Níveis do plano financeiro">
                            <button type="button" class="btn btn-outline-secondary" id="pr_expandir"><i class="fas fa-plus-square mr-1"></i> Expandir todos</button>
                            <button type="button" class="btn btn-outline-secondary" id="pr_recolher"><i class="fas fa-minus-square mr-1"></i> Recolher</button>
                        </div>
                    </div>
                </div>
                <div class="card-body p-0"><div class="table-responsive" id="pr_arvore"></div></div>
            </div>

            <p class="text-muted small" id="pr_explicacao"></p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
