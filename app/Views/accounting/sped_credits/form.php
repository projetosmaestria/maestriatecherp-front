<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de crédito', 'edit' => 'Editar regra de crédito', 'view' => 'Regra de crédito'][$method] ?? 'Regra de crédito';
$creditos = [
    'creditar_icms' => ['Creditar o ICMS', 'Marcado, o ICMS destas entradas vai ao SPED com base, alíquota e imposto (crédito na apuração). Desmarcado, o item sai sem o ICMS e sem crédito.'],
    'creditar_icmsst' => ['Creditar o ICMS ST', 'Marcado, o ICMS ST destas entradas vai ao SPED como imposto do item. Desmarcado, o valor da ST é somado ao valor do item (ou às outras despesas, com a opção abaixo) e não gera crédito.'],
    'creditar_ipi' => ['Creditar o IPI', 'Marcado, o IPI destas entradas vai ao SPED como crédito (só quando a geração tem a apuração do IPI). Desmarcado, o valor do IPI é somado ao valor do item (ou às outras despesas, com a opção abaixo).'],
];
$outras = [
    'icmsst_outras_despesas' => ['ICMS ST sem crédito em outras despesas', 'Quando a ST não é creditada, o valor dela vai para as outras despesas da nota no SPED em vez de ser somado ao valor do item.'],
    'ipi_outras_despesas' => ['IPI sem crédito em outras despesas', 'Quando o IPI não é creditado, o valor dele vai para as outras despesas da nota no SPED em vez de ser somado ao valor do item.'],
];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('692.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <form id="form-credito" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="campo-alerta d-none mb-3" id="avisos_regra" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Entrada</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>></select>
                                <?php if (!$leitura): ?><div class="ajuda">Só as empresas liberadas para você.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="transacao" class="obrigatorio">Transação de entrada</label>
                                <select class="form-control" id="transacao" <?= $bloqueio ?>></select>
                                <?php if (!$leitura): ?><div class="ajuda">Transações de entrada da empresa. A série e o CFOP são os da transação.</div><?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="serie" class="obrigatorio">Série</label>
                                <select class="form-control" id="serie" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="cfop" class="obrigatorio">CFOP</label>
                                <select class="form-control" id="cfop" <?= $bloqueio ?>></select>
                                <?php if (!$leitura): ?><div class="ajuda">CFOP de entrada do item da nota (1 dentro do estado, 2 de outro estado, 3 do exterior).</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Créditos no SPED Fiscal</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <p class="ajuda mt-0">Sem regra, o SPED credita os três impostos. Desmarque o que estas entradas <b>não</b> creditam (pelo menos um).</p>
                    <?php endif ?>
                    <div class="row">
                        <?php foreach ($creditos as $campo => [$rotulo, $ajuda]): ?>
                            <div class="col-12 col-lg-4">
                                <div class="form-group">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input" id="<?= $campo ?>" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="<?= $campo ?>"><?= $rotulo ?></label>
                                    </div>
                                    <div class="ajuda"><?= $ajuda ?></div>
                                </div>
                            </div>
                        <?php endforeach ?>
                        <?php foreach ($outras as $campo => [$rotulo, $ajuda]): ?>
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input" id="<?= $campo ?>" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="<?= $campo ?>"><?= $rotulo ?></label>
                                    </div>
                                    <div class="ajuda"><?= $ajuda ?></div>
                                </div>
                            </div>
                        <?php endforeach ?>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/sped_credits') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('accounting/sped_credits/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar" <?= bloqueio_permissao('692.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/sped_credits') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
