<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova tabela do imposto de renda', 'edit' => 'Editar tabela do imposto de renda', 'view' => 'Tabela do imposto de renda'][$method] ?? 'Tabela do imposto de renda';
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
        <form id="form-tabela-irpf" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <?php if (!empty($origem)): ?>
                <input type="hidden" id="origem" value="<?= esc($origem) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Vigência e dedução</h2></div>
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
                        <div class="col-12 col-lg-3">
                            <div class="form-group">
                                <label for="deducao_dependente" class="obrigatorio">Dedução por dependente (R$)</label>
                                <input type="number" class="form-control" id="deducao_dependente" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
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
                    <div class="ajuda mb-2">Os cálculos de IR escolhem a tabela pela data: a vigência não pode coincidir com a de outra tabela. Para trocar a tabela em vigor, encerre a vigência dela e cadastre a nova a partir do dia seguinte.</div>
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
                    <h2 class="card-title">Faixas</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_adicionar_faixa"><i class="fas fa-plus mr-1"></i> Adicionar faixa</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <div class="row font-weight-bold small text-muted d-none d-md-flex mb-1 faixas-cabecalho">
                        <div class="col-md-1">Faixa</div>
                        <div class="col-md-3">Base de cálculo inicial (R$)</div>
                        <div class="col-md-3">Base de cálculo final (R$)</div>
                        <div class="col-md-2">Alíquota (%)</div>
                        <div class="col-md-2">Parcela a deduzir (R$)</div>
                    </div>
                    <div id="lista_faixas"></div>
                    <p class="text-muted mb-2 d-none" id="faixas_vazio">Nenhuma faixa. Use "Adicionar faixa".</p>
                    <div class="ajuda mb-2">
                        As faixas ficam em ordem: cada uma começa 0,01 depois do fim da anterior (ex.: 2.259,20 → 2.259,21) e o número é a posição na lista.
                        Na última faixa, informe uma base final alta (ex.: 999.999,99). A faixa isenta tem alíquota zero.
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_simulacao" role="button" aria-expanded="false" aria-controls="secao_simulacao">
                            <span>Simular o imposto <small class="d-none d-md-inline">· confira as faixas com um valor de base de cálculo</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_simulacao" class="collapse">
                        <div class="card-body">
                            <div class="row align-items-end">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="simular_base">Base de cálculo (R$)</label>
                                        <input type="number" class="form-control" id="simular_base" min="0" step="0.01" inputmode="decimal">
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="form-group" id="simular_resultado" aria-live="polite"><span class="text-muted">Informe um valor.</span></div>
                                </div>
                            </div>
                            <div class="ajuda">Mesmo cálculo das rotinas de IR: a faixa é a primeira cuja base final cobre o valor; imposto = base × alíquota − parcela a deduzir (antes de dependentes e de redutores da lei).</div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/income_tax_tables') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('447.02') ?> href="<?= base_url('realty/income_tax_tables/create?origem=' . $id) ?>" class="btn btn-outline-secondary" title="Nova tabela com estas faixas"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('447.03') ?> href="<?= base_url('realty/income_tax_tables/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/income_tax_tables') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
