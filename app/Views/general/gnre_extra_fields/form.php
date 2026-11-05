<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo campo extra GNRe', 'edit' => 'Editar campo extra GNRe', 'view' => 'Campo extra GNRe'][$method] ?? 'Campo extra GNRe';
$ufs = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
// Tipos do campo extra (como o desktop: uEnumTipoCampoExtraGNRe.pas)
$tipos = [
    'CHAVE_NFE' => 'Chave da NFe/CTe',
    'DATA_EMISSAO' => 'Data de emissão',
    'DATA_DESPACHO_ADUANEIRO' => 'Data de despacho aduaneiro',
    'INFORMACAO_COMPLEMENTAR' => 'Informações complementares',
    'OBSERVACAO' => 'Observações',
];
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

<div class="content tela">
    <div class="container-fluid">
        <form id="form-campo-extra" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Campo extra da guia</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="uf" class="obrigatorio">UF</label>
                                <select class="form-control" id="uf" name="uf" <?= $bloqueio ?>>
                                    <?php foreach ($ufs as $uf): ?>
                                        <option value="<?= $uf ?>" <?= $uf === 'PR' ? 'selected' : '' ?>><?= $uf ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-8 col-md-3">
                            <div class="form-group">
                                <label for="receita" class="obrigatorio">Receita</label>
                                <input type="text" class="form-control text-uppercase" id="receita" name="receita" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Código da receita GNRe a que o campo pertence.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="codigo_gnre" class="obrigatorio">Código do campo</label>
                                <input type="text" class="form-control text-uppercase" id="codigo_gnre" name="codigo_gnre" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não repete na mesma UF e receita.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <?php foreach ($tipos as $valor => $texto): ?>
                                        <option value="<?= $valor ?>"><?= $texto ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">Informação da nota que vai no campo.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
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
                    <a href="<?= base_url('general/gnre_extra_fields') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('702.03') ?> href="<?= base_url('general/gnre_extra_fields/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/gnre_extra_fields') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
