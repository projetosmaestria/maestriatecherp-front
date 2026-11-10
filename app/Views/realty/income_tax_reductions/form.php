<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova tabela de isenção e redução do IR', 'edit' => 'Editar tabela de isenção e redução do IR', 'view' => 'Tabela de isenção e redução do IR'][$method] ?? 'Tabela de isenção e redução do IR';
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

<div class="content tela" <?= bloqueio_permissao('447.02', 'data-aviso-novo') ?>>
    <div class="container-fluid">
        <form id="form-tabela-reducao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <?php if (!empty($origem)): ?>
                <input type="hidden" id="origem" value="<?= esc($origem) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Vigência e redução</h2></div>
                <div class="card-body pb-1">
                    <div class="alert alert-info d-none" id="aviso_duplicada" role="status"></div>
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_vigencia_inicial" class="obrigatorio">Início da vigência</label>
                                <input type="date" class="form-control" id="data_vigencia_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_vigencia_final" class="obrigatorio">Fim da vigência</label>
                                <input type="date" class="form-control" id="data_vigencia_final" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-lg-3">
                                <div class="form-group">
                                    <label>Situação</label>
                                    <div class="form-control-plaintext" id="situacao">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor_reducao" class="obrigatorio">Valor da redução (R$)</label>
                                <input type="number" class="form-control" id="valor_reducao" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="indice_reducao" class="obrigatorio">Índice de redução</label>
                                <input type="number" class="form-control" id="indice_reducao" min="0" max="0.999999" step="0.000001" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mb-2">
                        Na renda até o fim da última faixa, o imposto é reduzido em: <strong>valor da redução − (renda × índice)</strong>
                        (ex.: 978,62 − renda × 0,133145). Acima da última faixa não há redução.
                        O cálculo do IR escolhe a tabela pela data: a vigência não pode coincidir com a de outra tabela.
                    </div>
                    <div class="campo-alerta d-none" id="aviso_em_uso"></div>
                    <?php if ($method != 'create'): ?>
                        <div class="row">
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap">
                    <h2 class="card-title">Faixas de renda</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_adicionar_faixa"><i class="fas fa-plus mr-1"></i> Adicionar faixa</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <div class="row font-weight-bold small text-muted d-none d-md-flex mb-1 faixas-cabecalho">
                        <div class="col-md-3">Faixa</div>
                        <div class="col-md-3">Renda inicial (R$)</div>
                        <div class="col-md-2">Renda final (R$)</div>
                        <div class="col-md-3">Desconto simplificado (R$)</div>
                    </div>
                    <div id="lista_faixas"></div>
                    <p class="text-muted mb-2 d-none" id="faixas_vazio">Nenhuma faixa. Use "Adicionar faixa".</p>
                    <div class="ajuda mb-2">
                        No máximo 2 faixas. <strong>Faixa 1</strong>: renda desde zero até o limite da redução total (ex.: 5.000,00), em que o imposto fica zerado.
                        <strong>Faixa 2</strong>: começa 0,01 depois (ex.: 5.000,01) e vai até o limite da redução parcial (ex.: 7.350,00).
                        O desconto simplificado (ex.: 607,20) é abatido da renda antes de aplicar a tabela do imposto de renda.
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_simulacao" role="button" aria-expanded="false" aria-controls="secao_simulacao">
                            <span>Simular o imposto <small class="d-none d-md-inline">· confira a redução com um valor de renda</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_simulacao" class="collapse">
                        <div class="card-body">
                            <div class="row align-items-end">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="simular_renda">Renda tributável no mês (R$)</label>
                                        <input type="number" class="form-control" id="simular_renda" min="0" step="0.01" inputmode="decimal">
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="form-group" id="simular_resultado" aria-live="polite"><span class="text-muted">Informe um valor.</span></div>
                                </div>
                            </div>
                            <div class="ajuda">Mesmo cálculo das ordens de repasse e de locação: desconto simplificado da faixa, imposto pela tabela do imposto de renda vigente no início da vigência desta tabela e, depois, a redução.</div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/income_tax_reductions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('447.02') ?> href="<?= base_url('realty/income_tax_reductions/create?origem=' . $id) ?>" class="btn btn-outline-secondary" title="Nova tabela com estes valores"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('447.03') ?> href="<?= base_url('realty/income_tax_reductions/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/income_tax_reductions') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
