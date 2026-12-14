<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo código de ajuste', 'edit' => 'Editar código de ajuste', 'view' => 'Código de ajuste'][$method] ?? 'Código de ajuste';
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

<div class="content tela">
    <div class="container-fluid">
        <form id="form-beneficio" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Código de ajuste</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="cod_aj" class="obrigatorio">Código do ajuste</label>
                                <input type="text" class="form-control grid-numero" id="cod_aj" maxlength="10" autocomplete="off" spellcheck="false" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Código da tabela publicada pela SEFAZ da UF: 8 caracteres nos ajustes da apuração (ex.: PR020211) ou 10 nos ajustes do documento (ex.: PR10000001). Começa pela sigla da UF.</div>
                                <?php endif ?>
                                <div class="campo-alerta d-none" id="alerta_codigo"></div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label>Tipo do ajuste</label>
                                <div class="form-control-plaintext" id="tipo_texto">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label>UF</label>
                                <div class="form-control-plaintext" id="uf_texto">—</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda">Opcional: para lembrar do que se trata o ajuste. Não vai para o arquivo.</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Indicador de benefício</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <p class="ajuda mt-0">Informado no SPED Fiscal junto com o ajuste (NT 2026.001): diz se o valor do ajuste compõe a repercussão do benefício fiscal do ICMS prevista no art. 385, V, da LC 214/2025. Na dúvida, confirme com a contabilidade.</p>
                    <?php endif ?>
                    <div id="indicadores" role="radiogroup" aria-label="Indicador de benefício" class="obrigatorio-grupo"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Alteração</h2></div>
                    <div class="card-body pb-1">
                        <div class="form-group mb-3"><div class="form-control-plaintext" id="alteracao">—</div></div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/sped_benefits') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('accounting/sped_benefits/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar" <?= bloqueio_permissao('692.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/sped_benefits') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
