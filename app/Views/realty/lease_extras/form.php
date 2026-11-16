<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo lançamento extra da locação', 'edit' => 'Editar lançamento extra da locação', 'view' => 'Lançamento extra da locação'][$method] ?? 'Lançamento extra da locação';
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
        <form id="form-extra" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Locação e serviço</h2></div>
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
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="imovel" class="obrigatorio">Imóvel da locação</label>
                                <select class="form-control" id="imovel" <?= $bloqueio ?>>
                                    <option value="">Escolha antes a locação</option>
                                </select>
                                <div class="ajuda">Imóveis ativos da locação escolhida.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="servico_texto" class="obrigatorio">Serviço</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="servico_texto" readonly placeholder="Escolha o serviço">
                                    <input type="hidden" id="servico">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_servico" title="Buscar serviço"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="deb_cre" class="obrigatorio">Cobrança ou desconto</label>
                                <select class="form-control" id="deb_cre" <?= $bloqueio ?>>
                                    <option value="C">Cobrança</option>
                                    <option value="D">Desconto</option>
                                </select>
                                <div class="ajuda" id="ajuda_deb_cre">Cobrar do locatário: soma ao aluguel.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio"><?= $method == 'create' ? 'Valor de cada parcela (R$)' : 'Valor (R$)' ?></label>
                                <input type="number" class="form-control text-right" id="valor" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title"><?= $method == 'create' ? 'Parcelas' : 'Vencimento' ?></h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method == 'create'): ?>
                            <div class="col-12 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="parcelas" class="obrigatorio">Quantidade de parcelas</label>
                                    <input type="number" class="form-control text-right" id="parcelas" min="1" max="120" step="1" value="1" inputmode="numeric">
                                </div>
                            </div>
                            <div class="col-12 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="vencimento" class="obrigatorio">Vencimento da 1ª parcela</label>
                                    <input type="date" class="form-control" id="vencimento">
                                </div>
                            </div>
                            <div class="col-12 col-sm-4 col-lg-3">
                                <div class="form-group">
                                    <label for="dia_vencimento">Dia do vencimento das seguintes</label>
                                    <input type="number" class="form-control text-right" id="dia_vencimento" min="1" max="31" step="1" value="10" inputmode="numeric">
                                    <div class="ajuda">Nos meses mais curtos, vence no último dia do mês.</div>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="form-group">
                                    <label>Prévia das parcelas</label>
                                    <div id="previa_parcelas" class="small text-muted">Informe o vencimento da 1ª parcela.</div>
                                    <div class="ajuda">Cada parcela é um lançamento com o valor cheio, em aberto, gravadas todas juntas.</div>
                                </div>
                            </div>
                        <?php else: ?>
                            <div class="col-12 col-sm-6 col-lg-3">
                                <div class="form-group">
                                    <label for="vencimento" class="obrigatorio">Vencimento</label>
                                    <input type="date" class="form-control" id="vencimento" <?= $bloqueio ?>>
                                    <div class="ajuda">Serve para o lançamento entrar na ordem de aluguel desse período.</div>
                                </div>
                            </div>
                            <div class="col-6 col-sm-3 col-lg-2">
                                <div class="form-group"><label>Parcela</label><div id="parcela_texto" class="form-control-plaintext">—</div></div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Repasse, imposto e observação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="repassar" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="repassar">Repassar ao proprietário</label>
                                </div>
                                <div class="ajuda">O valor entra no repasse do proprietário do imóvel (o boleto sai em nome dele).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="soma_base_ir" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="soma_base_ir">Somar na base do Imposto de Renda</label>
                                </div>
                                <div class="ajuda">O valor soma na base de cálculo do IR retido sobre o aluguel.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="observacao">Observação</label>
                                <textarea class="form-control" id="observacao" rows="2" maxlength="255" <?= $bloqueio ?>></textarea>
                                <?php if ($method == 'create'): ?>
                                    <div class="ajuda">Se ficar vazia, é gravada com o imóvel e o serviço (ex.: "0012 / Loja 12-Taxa de lixo"), como no SAX desktop.</div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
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
                    <a href="<?= base_url('realty/lease_extras') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('451.03') ?> href="<?= base_url('realty/lease_extras/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/lease_extras') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
