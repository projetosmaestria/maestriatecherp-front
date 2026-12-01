<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo reajuste de aluguel', 'edit' => 'Editar reajuste de aluguel', 'view' => 'Reajuste de aluguel'][$method] ?? 'Reajuste de aluguel';
$meses = [1 => 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('454.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('454.04', 'data-aviso-remover') ?>
    <?= bloqueio_permissao('454.05', 'data-aviso-relatorio') ?> <?= bloqueio_permissao('454.06', 'data-aviso-previa') ?>
    <?= bloqueio_permissao('454.07', 'data-aviso-definitivo') ?> <?= bloqueio_permissao('454.08', 'data-aviso-estornar') ?>>
    <div class="container-fluid">
        <form id="form-reajuste" novalidate onsubmit="return false">
            <?php if (!$inclusao): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Reajuste</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>><option value="">Carregando...</option></select>
                                <div class="ajuda">Só os contratos desta empresa entram no reajuste.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="indice" class="obrigatorio">Índice financeiro</label>
                                <select class="form-control" id="indice" <?= $bloqueio ?>><option value="">Carregando...</option></select>
                                <div class="ajuda">Só os contratos com este índice (no cadastro da locação) entram no reajuste.</div>
                            </div>
                        </div>
                        <div class="col-7 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="mes" class="obrigatorio">Mês</label>
                                <select class="form-control" id="mes" <?= $bloqueio ?>>
                                    <?php foreach ($meses as $n => $nome): ?>
                                        <option value="<?= $n ?>"><?= $nome ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-5 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="ano" class="obrigatorio">Ano</label>
                                <input type="number" class="form-control" id="ano" min="2000" max="2100" step="1" inputmode="numeric" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-n1">Entram os contratos ativos com o aniversário (mês do início da vigência) no mês do reajuste, fora os que começaram no próprio mês.</p>
                    <div class="row">
                        <div class="col-12 col-sm-6 col-lg-4">
                            <div class="form-group">
                                <label for="valor_indice" class="obrigatorio">Variação do índice (%)</label>
                                <div class="input-group">
                                    <input type="number" class="form-control text-right" id="valor_indice" min="-99.999" max="99.999" step="0.001" inputmode="decimal" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_variacao" title="Somar os percentuais mensais do índice no período da variação">
                                                <i class="fas fa-calculator mr-1"></i> Somar meses
                                            </button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="ajuda_variacao">Variação acumulada nos 12 meses antes do reajuste. "Somar meses" usa os percentuais do cadastro do índice.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <input type="text" class="form-control" id="observacao" maxlength="100" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Períodos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_variacao_inicial" class="obrigatorio">Variação de</label>
                                <input type="date" class="form-control" id="data_variacao_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_variacao_final" class="obrigatorio">até</label>
                                <input type="date" class="form-control" id="data_variacao_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_reajuste_inicial" class="obrigatorio">Aplicar nas parcelas de</label>
                                <input type="date" class="form-control" id="data_reajuste_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_reajuste_final" class="obrigatorio">até</label>
                                <input type="date" class="form-control" id="data_reajuste_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-n1">Preenchidos ao escolher o mês e o ano: a variação são os 12 meses anteriores; o valor novo vale para as parcelas (e o 13º) com início do cálculo nos 12 meses a partir do mês do reajuste.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locações</h2></div>
                <div class="card-body pb-2">
                    <div class="form-group mb-2">
                        <div class="custom-control custom-radio custom-control-inline">
                            <input type="radio" class="custom-control-input" name="abrangencia" id="abrangencia_todas" value="todas" checked <?= $bloqueio ?>>
                            <label class="custom-control-label" for="abrangencia_todas">Todas as que fazem aniversário no mês</label>
                        </div>
                        <div class="custom-control custom-radio custom-control-inline">
                            <input type="radio" class="custom-control-input" name="abrangencia" id="abrangencia_escolhidas" value="escolhidas" <?= $bloqueio ?>>
                            <label class="custom-control-label" for="abrangencia_escolhidas">Só as locações escolhidas</label>
                        </div>
                    </div>
                    <div id="bloco_escolhidas" class="d-none">
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-outline-primary btn-sm mb-2" id="btn_adicionar_locacao" <?= bloqueio_permissao('449.01') ?>>
                                <i class="fas fa-plus mr-1"></i> Adicionar locação
                            </button>
                        <?php endif ?>
                        <div id="lista_escolhidas" class="small"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h2 class="card-title mr-auto">Lista do reajuste</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-primary btn-sm" id="btn_calcular"><i class="fas fa-sync-alt mr-1"></i> Calcular a lista</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-2">
                    <div class="alert alert-info small d-none" id="aviso_lista"></div>
                    <div class="alert alert-light border small d-none" id="ignoradas"></div>
                    <div id="lista_reajuste" class="text-muted small"><?= $leitura ? 'Carregando...' : 'Preencha os dados acima e clique em "Calcular a lista" para ver os contratos e os valores novos.' ?></div>
                </div>
            </div>

            <?php if (!$inclusao): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Prévia / definitivo em</label><div id="faturamento_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?php if ($leitura): ?>
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_parcelas" role="button" aria-expanded="false" aria-controls="secao_parcelas">
                                    <span>Parcelas da prévia <small class="d-none d-md-inline">· as parcelas e o 13º com o valor que terão <span id="parcelas_total"></span></small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_parcelas" class="collapse">
                                <div class="card-body">
                                    <p class="ajuda mt-0">Parcelas (e 13º) em aberto do período aplicado, calculadas na última prévia. O definitivo calcula de novo com os valores do dia.</p>
                                    <div id="lista_parcelas" class="small text-muted">Carregando...</div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/rent_adjustments') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup" id="grupo_acoes">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right" id="menu_acoes_form"></div>
                    </div>
                    <a <?= bloqueio_permissao('454.03') ?> href="<?= base_url('realty/rent_adjustments/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/rent_adjustments') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
