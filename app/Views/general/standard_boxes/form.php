<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova caixa padronizada', 'edit' => 'Editar caixa padronizada', 'view' => 'Caixa padronizada'][$method] ?? 'Caixa padronizada';
$medida = function (string $campo, string $rotulo) use ($bloqueio) {
    return '<div class="col-12 col-sm-4 col-lg-2"><div class="form-group">'
        . '<label for="' . $campo . '" class="obrigatorio">' . $rotulo . '</label>'
        . '<div class="input-group">'
        . '<input type="text" inputmode="decimal" class="form-control text-right medida" id="' . $campo . '" name="' . $campo . '" maxlength="12" autocomplete="off" placeholder="0" ' . $bloqueio . '>'
        . '<div class="input-group-append"><span class="input-group-text">cm</span></div>'
        . '</div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Caixa ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-caixa-padrao" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="empresa_id" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="empresa_id" name="empresa_id" <?= $method == 'create' ? '' : 'disabled' ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Cada empresa tem as suas caixas. A empresa não muda depois do cadastro.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-4 col-md-2">
                            <div class="form-group">
                                <label for="codigo">Código / número</label>
                                <input type="text" class="form-control" id="codigo" name="codigo" maxlength="20" autocomplete="off" placeholder="Ex.: 13" <?= $bloqueio ?>>
                                <div class="ajuda">Opcional; não repete na empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-8 col-md-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome / modelo</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" placeholder="Ex.: Nº 13 Grade maior" <?= $bloqueio ?>>
                                <div class="ajuda">Como a equipe conhece a caixa. Não repete na empresa.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Medidas</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $medida('comprimento', 'Comprimento') ?>
                        <?= $medida('largura', 'Largura') ?>
                        <?= $medida('altura', 'Altura') ?>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="tara">Peso da caixa vazia</label>
                                <div class="input-group">
                                    <input type="text" inputmode="decimal" class="form-control text-right" id="tara" name="tara" maxlength="12" autocomplete="off" placeholder="0,000" <?= $bloqueio ?>>
                                    <div class="input-group-append"><span class="input-group-text">kg</span></div>
                                </div>
                                <div class="ajuda">Opcional. Aceita decimais com vírgula (ex.: 0,350).</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label>Volume</label>
                                <div class="form-control-plaintext" id="volume" aria-live="polite">—</div>
                                <div class="ajuda">Comprimento × largura × altura, em litros.</div>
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
                    <a href="<?= base_url('general/standard_boxes') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1036.03') ?> href="<?= base_url('general/standard_boxes/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/standard_boxes') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
