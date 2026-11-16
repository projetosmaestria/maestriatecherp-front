<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$inclusao = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Lançar faturamento de loja', 'edit' => 'Editar faturamento de loja', 'view' => 'Faturamento de loja'][$method] ?? 'Faturamento de loja';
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

<div class="content tela" data-modo="<?= esc($method) ?>">
    <div class="container-fluid">
        <form id="form-faturamento" novalidate onsubmit="return false">
            <?php if (!$inclusao): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locação e período</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="locacao" class="obrigatorio">Locação</label>
                                <div class="input-group">
                                    <input type="number" class="form-control" id="locacao" min="1" step="1" inputmode="numeric" placeholder="Número da locação" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_locacao" title="Buscar locação" <?= bloqueio_permissao('449.01') ?>><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="info_locacao">Digite o número ou busque pelo locatário, imóvel ou empresa (só locações ativas das empresas liberadas para você).</div>
                                <div class="campo-alerta d-none" id="alerta_locacao"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_refer" class="obrigatorio">Data de referência</label>
                                <input type="date" class="form-control" id="data_refer" <?= $bloqueio ?>>
                                <div class="ajuda">Mês do faturamento: <b id="mes_refer">—</b>. O lançamento entra na ordem de aluguel desse período.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3 d-none" id="grupo_dobrado">
                            <div class="form-group">
                                <label class="d-block">13º (janeiro)</label>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="calcular_dobrado" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="calcular_dobrado">Calcular dobrado</label>
                                </div>
                                <div class="ajuda" id="ajuda_dobrado">O faturamento mínimo conta em dobro.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row" id="resumo_calculo">
                        <div class="col-6 col-md-3"><div class="form-group"><label>Faturamento mínimo</label><div id="minimo_texto" class="grid-numero">—</div></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label>% sobre o faturamento</label><div id="percentual_texto" class="grid-numero">—</div></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label>Valor de referência</label><div id="referencia_texto" class="grid-numero">—</div><div class="ajuda">Mínimo × %<span id="referencia_dobro" class="d-none"> (mínimo em dobro)</span></div></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label>Faturamento da loja no 13º</label><div id="decimo_texto">—</div></div></div>
                    </div>
                    <p class="ajuda mb-2">Valor calculado = faturamento × % − valor de referência. Quando o faturamento não passa do mínimo, o valor calculado fica zero e nada é cobrado.</p>
                </div>
            </div>

            <?php if ($inclusao): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Faturamento dos imóveis</h2></div>
                    <div class="card-body pb-1">
                        <p class="ajuda mt-0">Informe o faturamento do período de cada imóvel da locação. Imóvel sem valor não é lançado.</p>
                        <div id="lista_imoveis" class="text-muted small">Escolha antes a locação.</div>
                    </div>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Imóvel e faturamento</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label for="imovel" class="obrigatorio">Imóvel da locação</label>
                                    <select class="form-control" id="imovel" <?= $bloqueio ?>>
                                        <option value="">Escolha antes a locação</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-12 col-sm-6 col-lg-3">
                                <div class="form-group">
                                    <label for="valor_fatur" class="obrigatorio">Faturamento do período (R$)</label>
                                    <input type="number" class="form-control text-right" id="valor_fatur" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                </div>
                            </div>
                            <div class="col-12 col-sm-6 col-lg-3">
                                <div class="form-group">
                                    <label>Valor calculado</label>
                                    <div id="calculado_texto" class="grid-numero form-control-plaintext">—</div>
                                    <div class="ajuda">Refeito ao salvar, com o mínimo e o % atuais da locação.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input" id="repassar" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="repassar">Repassar ao proprietário</label>
                                    </div>
                                    <div class="ajuda">O valor calculado entra no repasse do proprietário do imóvel.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox">
                                        <input type="checkbox" class="custom-control-input" id="soma_base_ir" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="soma_base_ir">Somar na base do Imposto de Renda</label>
                                    </div>
                                    <div class="ajuda">O valor calculado soma na base de cálculo do IR retido sobre o aluguel.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-2"><div class="form-group"><label>Situação</label><div id="situacao_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Ordem de aluguel</label><div id="ordem_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Situação do repasse</label><div id="repasse_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Empresa</label><div id="empresa_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Cadastro</label><div id="cadastro_texto">—</div></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label>Última alteração</label><div id="alteracao_texto">—</div></div></div>
                        </div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/store_billings') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('452.03') ?> href="<?= base_url('realty/store_billings/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/store_billings') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
