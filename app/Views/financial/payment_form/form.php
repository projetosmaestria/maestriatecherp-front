<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova forma de pagamento', 'edit' => 'Editar forma de pagamento', 'view' => 'Forma de pagamento'][$method] ?? 'Forma de pagamento';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Forma de pagamento ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('004.06', 'data-aviso-site-incluir') ?> <?= bloqueio_permissao('004.07', 'data-aviso-site-remover') ?>>
    <div class="container-fluid">
        <form id="form-forma" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Parcelas -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Parcelas</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="num_parcelas" class="obrigatorio">Quantidade de parcelas</label>
                                <input type="number" class="form-control campo-parcela" id="num_parcelas" min="1" max="360" step="1" inputmode="numeric" value="1" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="dias_entrada" class="obrigatorio">Dias até a 1ª parcela</label>
                                <input type="number" class="form-control campo-parcela" id="dias_entrada" min="0" max="3650" step="1" inputmode="numeric" value="0" <?= $bloqueio ?>>
                                <div class="ajuda">0 = entrada (à vista).</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="intervalo">Intervalo entre parcelas</label>
                                <div class="input-group">
                                    <input type="number" class="form-control campo-parcela" id="intervalo" min="0" max="3650" step="1" inputmode="numeric" value="0" <?= $bloqueio ?>>
                                    <div class="input-group-append"><span class="input-group-text">dias</span></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="prazo_medio">Prazo médio</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="prazo_medio" readonly tabindex="-1">
                                    <div class="input-group-append"><span class="input-group-text">dias</span></div>
                                </div>
                                <div class="ajuda">Calculado pelas parcelas.</div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-3" id="previa_vencimentos" aria-live="polite"></p>
                    <div class="row">
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="500" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Nome mostrado em pedidos, notas e compras. Enquanto você não digitar uma descrição própria, ela é sugerida pelas parcelas (ex.: Entrada/30/60 dias).</div>
                                <div class="campo-alerta d-none" id="alerta_descricao"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Acréscimo e desconto -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Acréscimo e desconto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php foreach ([
                            ['acrescimo', '% de acréscimo', 'Percentual de acréscimo desta forma de pagamento.', '0'],
                            ['desconto', '% de desconto', 'Percentual de desconto desta forma de pagamento.', '0'],
                            ['desc_maximo', '% máximo de desconto adicional', 'Limite de desconto adicional permitido nesta forma.', '100'],
                        ] as [$campo, $rotulo, $ajuda, $padrao]): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label for="<?= $campo ?>"><?= $rotulo ?></label>
                                    <div class="input-group">
                                        <input type="number" class="form-control" id="<?= $campo ?>" min="0" max="100" step="0.01" inputmode="decimal" value="<?= $padrao ?>" <?= $bloqueio ?>>
                                        <div class="input-group-append"><span class="input-group-text">%</span></div>
                                    </div>
                                    <div class="ajuda"><?= $ajuda ?></div>
                                </div>
                            </div>
                        <?php endforeach ?>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Taxas por tipo de recebimento -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_taxas" role="button" aria-expanded="false" aria-controls="secao_taxas">
                            <span>Taxas por tipo de recebimento <small class="d-none d-md-inline" id="resumo_taxas"></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_taxas" class="collapse">
                        <div class="card-body pb-2">
                            <p class="ajuda mb-2">Tipos de recebimento vinculados a esta forma de pagamento, com a taxa de cada um (ex.: taxa da operadora do cartão).</p>
                            <div class="table-responsive">
                                <table class="table table-sm grid-padrao mb-2" id="tabela_taxas">
                                    <thead>
                                        <tr>
                                            <th>Tipo de recebimento</th>
                                            <th style="width:9rem">Taxa</th>
                                            <?php if (!$leitura): ?><th style="width:3rem"></th><?php endif ?>
                                        </tr>
                                    </thead>
                                    <tbody></tbody>
                                </table>
                            </div>
                            <p class="text-muted small mb-2 d-none" id="taxas_vazio">Nenhum tipo de recebimento vinculado.</p>
                            <?php if (!$leitura): ?>
                                <div class="d-flex flex-wrap" style="gap:.5rem">
                                    <button type="button" class="btn btn-sm btn-light border" id="btn_adicionar_tipo"><i class="fas fa-plus mr-1"></i> Adicionar tipo de recebimento</button>
                                    <button type="button" class="btn btn-sm btn-light border" id="btn_adicionar_todos"><i class="fas fa-list mr-1"></i> Adicionar todos os ativos</button>
                                </div>
                            <?php endif ?>
                        </div>
                    </div>
                </div>

                <!-- Site e integrações -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_site" role="button" aria-expanded="false" aria-controls="secao_site">
                            <span>Site e integrações</span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_site" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <div class="custom-control custom-checkbox">
                                            <input type="checkbox" class="custom-control-input" id="site" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="site">Disponível no site</label>
                                        </div>
                                        <div class="ajuda">Pode ser usada em pedidos do site e das integrações de e-commerce. <span id="info_no_site"></span></div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="codigo_externo">Código externo</label>
                                        <input type="text" class="form-control" id="codigo_externo" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                        <div class="ajuda">Código desta forma de pagamento em outro sistema integrado. Até 10 caracteres.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/payment_form') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('004.03') ?> href="<?= base_url('financial/payment_form/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/payment_form') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
