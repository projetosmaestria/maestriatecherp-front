<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo documento GNRe', 'edit' => 'Editar documento GNRe', 'view' => 'Documento GNRe'][$method] ?? 'Documento GNRe';
$ufs = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
// Tipos do documento (como o desktop: uEnumTipoDocumentoGNRe.pas)
$tipos = ['CHAVE_NFE' => 'Chave da NFe/CTe', 'NUMERO_NOTA_FISCAL' => 'Número da Nota Fiscal/CTe'];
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
        <form id="form-documento-gnre" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Documento de origem da guia</h2></div>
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
                                <div class="ajuda">Código da receita GNRe a que o documento pertence.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="codigo_gnre" class="obrigatorio">Código do documento</label>
                                <input type="text" class="form-control text-uppercase" id="codigo_gnre" name="codigo_gnre" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Código que a UF usa para o tipo de documento. Não repete na mesma UF e receita.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="tipo_documento" class="obrigatorio">Tipo do documento</label>
                                <select class="form-control" id="tipo_documento" name="tipo_documento" <?= $bloqueio ?>>
                                    <?php foreach ($tipos as $valor => $texto): ?>
                                        <option value="<?= $valor ?>"><?= $texto ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">O que a guia leva como documento de origem.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="campo_extra_texto">Campo extra GNRe</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="campo_extra_texto" readonly placeholder="Nenhum" <?= $bloqueio ?>>
                                    <input type="hidden" id="campo_extra_id" value="">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_campo_extra" title="Buscar campo extra da UF"><i class="fas fa-search"></i></button>
                                            <button type="button" class="btn btn-outline-secondary" id="btn_limpar_campo_extra" title="Sem campo extra"><i class="fas fa-times"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Opcional. Só campos extras da mesma UF.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Guias GNRe</label>
                                    <div class="form-control-plaintext" id="guias">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Parâmetros por estado</label>
                                    <div class="form-control-plaintext" id="parametros">—</div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/gnre_documents') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('701.03') ?> href="<?= base_url('general/gnre_documents/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/gnre_documents') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
