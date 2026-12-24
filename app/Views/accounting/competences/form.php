<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova competência', 'edit' => 'Editar competência', 'view' => 'Competência'][$method] ?? 'Competência';
$meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_periodo"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('176.01', 'data-aviso-encerrar') ?> <?= bloqueio_permissao('176.01', 'data-aviso-estornar') ?> <?= bloqueio_permissao('167.01', 'data-aviso-balancete') ?> <?= bloqueio_permissao('169.02', 'data-aviso-condominio') ?>>
    <div class="container-fluid">
        <form id="form-competencia" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Período</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial" <?= $bloqueio ?>>
                                    <option value="">Selecione a empresa</option>
                                </select>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Só aparecem as empresas liberadas para você (Colaboradores &gt; Liberação de filial).</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="mes" class="obrigatorio">Mês</label>
                                <select class="form-control" id="mes" name="mes" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($meses as $i => $nome): ?>
                                        <option value="<?= $i + 1 ?>"><?= sprintf('%02d', $i + 1) ?> - <?= $nome ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="exercicio" class="obrigatorio">Ano</label>
                                <input type="number" class="form-control" id="exercicio" name="exercicio" min="1900" max="2100" step="1" inputmode="numeric" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Com 4 dígitos (ex.: <?= date('Y') ?>).</div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_periodo"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação e movimento do período</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Situação</label>
                                    <div class="form-control-plaintext" id="situacao">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Apuração do resultado</label>
                                    <div class="form-control-plaintext" id="data_apuracao">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Encerramento</label>
                                    <div class="form-control-plaintext" id="data_encerramento">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Lotes contábeis</label>
                                    <div class="form-control-plaintext" id="mov_lotes">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Lançamentos</label>
                                    <div class="form-control-plaintext" id="mov_lancamentos">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Lotes de encerramento</label>
                                    <div class="form-control-plaintext" id="mov_encerramento">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Saldos apurados</label>
                                    <div class="form-control-plaintext" id="mov_saldos">—</div>
                                </div>
                            </div>
                        </div>
                        <div class="ajuda mb-3">Para apurar o resultado e encerrar, use Mais ações &gt; Encerrar competência. A prévia mostra as contas e o lucro ou prejuízo antes de gravar.</div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/competences') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a href="<?= base_url('accounting/competences/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/competences') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
