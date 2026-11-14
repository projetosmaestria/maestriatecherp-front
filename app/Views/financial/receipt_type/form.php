<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo tipo de pagamento/recebimento', 'edit' => 'Editar tipo de pagamento/recebimento', 'view' => 'Tipo de pagamento/recebimento'][$method] ?? '';

// Campo de busca (modal): código no hidden, texto exibido ao lado e botão de busca
$busca = function (string $campo, string $rotulo, bool $obrigatorio = false) use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group">'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<span id="' . $campo . '-texto" class="form-control span_input campo-busca" data-campo="' . $campo . '" style="cursor: pointer;" title="Clique para selecionar" tabindex="0"></span>'
        . '<div class="input-group-append"><button type="button" class="btn btn-default campo-busca" data-campo="' . $campo . '" title="Buscar" ' . $bloqueio . '><i class="fa fa-search"></i></button></div>'
        . '</div></div>';
};

$formasXml = [
    '01' => 'Dinheiro', '02' => 'Cheque', '03' => 'Cartão de crédito', '04' => 'Cartão de débito', '05' => 'Crédito loja',
    '10' => 'Vale alimentação', '11' => 'Vale refeição', '12' => 'Vale presente', '13' => 'Vale combustível', '14' => 'Duplicata mercantil',
    '15' => 'Boleto bancário', '16' => 'Depósito bancário', '17' => 'PIX', '18' => 'Transferência bancária', '19' => 'Programa de fidelidade',
    '90' => 'Sem pagamento', '99' => 'Outros',
];
$especies = [
    'cobranca' => ['Cobrança (boleto)', 'Gera boleto/duplicata para cobrança.'],
    'dinheiro' => ['Dinheiro', 'Recebimento em espécie.'],
    'cheque' => ['Cheque', 'Controla os cheques recebidos/emitidos.'],
    'cartao' => ['Cartão', 'Controla os cartões recebidos.'],
];
$momentos = ['juros' => 'Juros', 'multa' => 'Multa', 'desconto' => 'Desconto'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Tipo ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="50" autocomplete="off" placeholder="Ex.: Boleto Itaú" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('filial', 'Empresa / Filial', true) ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo_recebimento_xml" class="obrigatorio">Forma de pagamento na NF-e</label>
                                <select id="tipo_recebimento_xml" name="tipo_recebimento_xml" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione...</option>
                                    <?php foreach ($formasXml as $codigo => $nome): ?>
                                        <option value="<?= $codigo ?>"><?= $codigo ?> - <?= $nome ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">Código informado no XML da nota (grupo de pagamento).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="codigo_externo">Código externo</label>
                                <input type="text" class="form-control" id="codigo_externo" name="codigo_externo" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Espécie e conta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php foreach ($especies as $campo => [$nome, $dica]): ?>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input especie" id="<?= $campo ?>" name="<?= $campo ?>" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="<?= $campo ?>"><?= $nome ?></label>
                                    </div>
                                    <div class="ajuda"><?= $dica ?></div>
                                </div>
                            </div>
                        <?php endforeach ?>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <?= $busca('conta', 'Conta movimento', true) ?>
                        </div>
                        <div class="col-12 col-md-6 d-none" id="grupo_conta_dinheiro">
                            <?= $busca('conta_dinheiro', 'Conta para dinheiro') ?>
                        </div>
                        <div class="col-12 col-md-6 d-none" id="grupo_conta_cartao">
                            <?= $busca('conta_cartao', 'Conta para cartão') ?>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="movimento_conta" name="movimento_conta" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="movimento_conta">Movimenta a conta</label>
                                </div>
                                <div class="ajuda">Lança a baixa no movimento da conta.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="usa_pag_rec_antecipado" name="usa_pag_rec_antecipado" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="usa_pag_rec_antecipado">Usa pagamento/recebimento antecipado</label>
                                </div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-3"><i class="fas fa-info-circle mr-1"></i>A configuração da cobrança bancária (layouts de boleto, remessa e retorno, nosso número, integrações com bancos, Pix, certificados e credenciais) continua no SAX desktop e não é alterada por esta tela.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Juros, multa e tarifas</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="tipo_juros">Tipo de juros</label>
                                <select id="tipo_juros" name="tipo_juros" class="form-control" <?= $bloqueio ?>>
                                    <option value="S">Simples</option>
                                    <option value="C">Capitalizado</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="juros">% de juros ao dia</label>
                                <input type="text" class="form-control text-right numero" data-casas="4" id="juros" name="juros" inputmode="decimal" autocomplete="off" placeholder="0,0000" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: 0,0333 = 1% ao mês.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="multa">% de multa</label>
                                <input type="text" class="form-control text-right numero" data-casas="4" id="multa" name="multa" inputmode="decimal" autocomplete="off" placeholder="0,0000" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="dias_multa">Dias para multa</label>
                                <input type="number" class="form-control text-right" id="dias_multa" name="dias_multa" min="0" max="999" step="1" <?= $bloqueio ?>>
                                <div class="ajuda">Dias após o vencimento para cobrar a multa.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="acrescimo">Acréscimo (R$)</label>
                                <input type="text" class="form-control text-right numero" data-casas="2" id="acrescimo" name="acrescimo" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="tarifa_bancaria">Tarifa bancária (R$)</label>
                                <input type="text" class="form-control text-right numero" data-casas="2" id="tarifa_bancaria" name="tarifa_bancaria" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_compensacao" role="button" aria-expanded="false" aria-controls="secao_compensacao">
                            <span>Compensação e integrações <small class="d-none d-md-inline">· prazo de compensação, dias úteis, site e força de vendas</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_compensacao" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="dias_para_compensacao">Dias para compensação</label>
                                        <input type="number" class="form-control text-right" id="dias_para_compensacao" name="dias_para_compensacao" min="0" max="9999" step="1" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="tipo_dias_compensacao">Contagem dos dias</label>
                                        <select id="tipo_dias_compensacao" name="tipo_dias_compensacao" class="form-control" <?= $bloqueio ?>>
                                            <option value="U">Úteis</option>
                                            <option value="C">Corridos</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <div class="custom-control custom-switch">
                                            <input type="checkbox" class="custom-control-input" id="considerar_apenas_dias_uteis" name="considerar_apenas_dias_uteis" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="considerar_apenas_dias_uteis">Vencimento só em dias úteis</label>
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <div class="custom-control custom-switch">
                                            <input type="checkbox" class="custom-control-input" id="no_site" name="no_site" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="no_site">Disponível no site</label>
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <div class="custom-control custom-switch">
                                            <input type="checkbox" class="custom-control-input" id="integracao_forca_vendas" name="integracao_forca_vendas" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="integracao_forca_vendas">Integração com força de vendas</label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_lancamentos" role="button" aria-expanded="false" aria-controls="secao_lancamentos">
                            <span>Lançamentos de juros, multa e desconto na baixa <small class="d-none d-md-inline">· plano financeiro, centro de custo, tipo e conta</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_lancamentos" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda">Opcional: onde a baixa lança os valores de juros, multa e desconto. Deixe em branco para não informar.</p>
                            <?php foreach ($momentos as $m => $nome): ?>
                                <h3 class="h6 font-weight-bold mt-2"><?= $nome ?></h3>
                                <div class="row">
                                    <div class="col-12 col-md-6 col-xl-3"><?= $busca('plano_financeiro_' . $m . '_id', 'Plano financeiro') ?></div>
                                    <div class="col-12 col-md-6 col-xl-3"><?= $busca('centro_custo_' . $m . '_id', 'Centro de custo') ?></div>
                                    <div class="col-12 col-md-6 col-xl-3"><?= $busca('tipo_pagamento_' . $m . '_id', 'Tipo de pagamento') ?></div>
                                    <div class="col-12 col-md-6 col-xl-3"><?= $busca('conta_corrente_' . $m . '_id', 'Conta movimento') ?></div>
                                </div>
                            <?php endforeach ?>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/receipt_type') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('101.03') ?> href="<?= base_url('financial/receipt_type/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/receipt_type') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
