<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova variável de DRE', 'edit' => 'Editar variável de DRE', 'view' => 'Variável de DRE'][$method] ?? 'Variável de DRE';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p>Valor usado nos blocos dos modelos de DRE, calculado pelo sistema ou digitado no DRE Gerencial</p>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cadastro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-dre-variavel" novalidate onsubmit="return false">
            <?php if ($method != 'create'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Variável</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome da variável</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" placeholder="Ex.: Depreciação do imobilizado" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="identificador" class="obrigatorio">Identificador</label>
                                <div class="input-group">
                                    <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-code"></i></span></div>
                                    <input type="text" class="form-control" id="identificador" name="identificador" maxlength="50" autocomplete="off" placeholder="ex.: depreciacao" <?= $bloqueio ?>>
                                </div>
                                <div class="ajuda" id="ajuda_identificador">Código curto e único: letras sem acento, números e sublinhado (ex.: <code>pro_labore</code>, <code>cmv_loja</code>).</div>
                                <div class="campo-alerta d-none" id="alerta_identificador"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="origem" class="obrigatorio">Origem do valor</label>
                                <select class="form-control" id="origem" name="origem" <?= $bloqueio ?>>
                                    <option value="D">Digitada no DRE</option>
                                    <option value="C">Calculada pelo sistema</option>
                                </select>
                                <div class="ajuda" id="ajuda_origem">Digitada: o valor é informado no DRE Gerencial, por mês e empresa, e fica gravado.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row d-none" id="bloco_calculo">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="calculo" class="obrigatorio">Cálculo do sistema</label>
                                <select class="form-control" id="calculo" name="calculo" <?= $bloqueio ?>>
                                    <option value="">Escolha o cálculo...</option>
                                </select>
                                <div class="ajuda" id="ajuda_calculo">O que o DRE Gerencial calcula nesta variável.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-8" id="bloco_transacoes_modo">
                            <div class="form-group">
                                <label for="transacoes_modo" class="obrigatorio">Transações consideradas</label>
                                <select class="form-control" id="transacoes_modo" name="transacoes_modo" data-segmentos <?= $bloqueio ?>>
                                    <option value="B" data-rotulo="Marcadas com Vendas/BI">Marcadas com Vendas/BI ("Gerar BI")</option>
                                    <option value="L">Escolher na lista</option>
                                </select>
                                <div class="ajuda" id="ajuda_transacoes_modo">As notas das transações de saída marcadas com "Gerar BI" no cadastro de transações (as mesmas dos painéis de vendas). No DRE Gerencial vale também o filtro de transações de "Opções do CMV".</div>
                            </div>
                        </div>
                        <div class="col-12 d-none" id="bloco_transacoes">
                            <div class="form-group">
                                <label for="transacoes" class="obrigatorio">Transações da variável</label>
                                <select class="form-control" id="transacoes" name="transacoes" multiple <?= $bloqueio ?>></select>
                                <div class="ajuda">Só as notas destas transações entram nesta variável, com ou sem "Gerar BI", e o filtro de transações do DRE Gerencial não muda o valor dela. As devoluções só são abatidas quando foram feitas a partir de uma nota de venda destas transações (a devolução sem a nota de origem não entra). Aparecem as transações de saída de venda, prestação, devolução de compra ou outra e as de devolução de venda das empresas liberadas para você. A transação de devolução (de compra ou de venda) escolhida soma o valor de todas as notas dela, com ou sem a nota de origem: para abater, coloque a variável subtraindo no bloco do modelo. As notas de uma devolução de venda escolhida aqui não são abatidas de novo pela venda nesta variável; se a venda está em outra variável do modelo, a devolução é descontada nas duas (o DRE avisa).</div>
                                <div class="campo-alerta d-none" id="alerta_transacoes"></div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao">Descrição / finalidade</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="3" placeholder="Para que serve e de onde vem o valor" <?= $bloqueio ?>></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Modelos de DRE que usam</label>
                                    <div class="form-control-plaintext" id="uso_modelos">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Valores digitados no DRE</label>
                                    <div class="form-control-plaintext" id="uso_valores">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-3" id="ajuda_uso">Variável usada em modelo ou com valores digitados não pode ser excluída; inative o cadastro.</p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1006.03') ?> href="<?= base_url('financial/dre_variables/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/dre_variables') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
