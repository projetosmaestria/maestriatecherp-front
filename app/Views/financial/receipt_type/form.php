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

<div class="content tela" <?= bloqueio_permissao('101.06', 'data-aviso-impressao-cobranca') ?>>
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
                    <p class="ajuda mb-3"><i class="fas fa-info-circle mr-1"></i>Os layouts de boleto, de remessa e de retorno (CNAB) continuam no SAX desktop. A cobrança registrada pelo Maestria ERP (boletos registrados pela API do banco ou por arquivo de remessa) é configurada no quadro <b>Cobrança registrada</b>, mais abaixo<?= $method == 'create' ? ', depois de gravar o tipo' : '' ?>.</p>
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

            <?php // Link de pagamento (MaestriaTech Pagamentos): usa $busca e $bloqueio daqui ?>
            <?php include APPPATH . 'Views/financial/receipt_type/link_pagamento.php' ?>
            <?php include APPPATH . 'Views/financial/receipt_type/bbpay.php' ?>

            <?= $this->include('includes/campo_projuris') ?>

            <?php // Espécie na Nextop: só aparece com a Nextop ligada em alguma empresa liberada (public/dist/js/financial/receipt_type/form/principal.js) ?>
            <div class="card" id="card_nextop" hidden>
                <div class="card-header"><h2 class="card-title">Nextop</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="especie_nextop">Espécie na Nextop</label>
                                <select class="form-control" id="especie_nextop" name="especie_nextop" <?= $bloqueio ?>>
                                    <option value="1">1 - Dinheiro</option>
                                    <option value="2">2 - Cartão próprio</option>
                                    <option value="3">3 - Cartão de terceiros</option>
                                    <option value="4">4 - Cheque à vista</option>
                                    <option value="5">5 - Cheque pré-datado</option>
                                    <option value="6">6 - Ticket / vale</option>
                                    <option value="7">7 - Contra vale</option>
                                    <option value="99">99 - Personalizado</option>
                                </select>
                                <div class="ajuda">Como o pagamento aparece no monitoramento do caixa da Nextop quando o Maestria ERP PDV fecha o cupom. "Personalizado" mostra o pagamento sem espécie definida.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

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

                <?php if ($method == 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_cobranca_registrada" role="button" aria-expanded="false" aria-controls="secao_cobranca_registrada">
                                <span>Cobrança registrada <small class="d-none d-md-inline">· boletos registrados pelo Maestria ERP no banco (API ou arquivo de remessa)</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_cobranca_registrada" class="collapse">
                            <div class="card-body">
                                <p class="ajuda mb-0"><i class="fas fa-info-circle mr-1"></i>Grave o tipo para configurar a cobrança registrada.</p>
                            </div>
                        </div>
                    </div>
                <?php else: ?>
                    <?php // Cobrança registrada pelo Maestria ERP: gravada pelo botão próprio do quadro (permissão 113.05), separada do Salvar do tipo ?>
                    <div class="card" id="card_cobranca_registrada">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_cobranca_registrada" role="button" aria-expanded="false" aria-controls="secao_cobranca_registrada">
                                <span>Cobrança registrada <span id="cr_selo" class="badge badge-light border ml-1"></span> <small class="d-none d-md-inline">· boletos registrados pelo Maestria ERP no banco (API ou arquivo de remessa)</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_cobranca_registrada" class="collapse">
                            <div class="card-body pb-1">
                                <div id="cr_carregando" class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando a configuração…</div>
                                <div id="cr_indisponivel" class="alert alert-secondary d-none" role="status"></div>
                                <div id="cr_conteudo" class="d-none">
                                    <p class="ajuda mt-0">Com a cobrança pelo Maestria ERP ligada, os boletos deste tipo são registrados, alterados e baixados no banco pelo Maestria ERP: direto na API do banco (os pagamentos voltam sozinhos) ou por arquivo de remessa CNAB 240 ou CNAB 400, conforme o banco (o arquivo é gerado em Recebimentos &gt; Remessas de cobrança, enviado ao banco pelo Internet Banking, e o retorno do banco é importado na mesma tela). Esta configuração tem gravação própria: use <b>Gravar cobrança registrada</b>, no fim deste quadro.</p>

                                    <div class="form-group">
                                        <div class="custom-control custom-switch">
                                            <input type="checkbox" class="custom-control-input cr-campo" id="cr_ativo">
                                            <label class="custom-control-label font-weight-bold" for="cr_ativo">Cobrança pelo Maestria ERP</label>
                                        </div>
                                        <div class="ajuda">Ligada: o SAX desktop deixa de gerar boleto novo, arquivo de remessa e registro pela API para este tipo (a 2ª via continua).</div>
                                    </div>

                                    <div class="form-group">
                                        <label for="cr_canal">Canal</label>
                                        <select id="cr_canal" class="form-control cr-campo" data-segmentos>
                                            <option value="API">API do banco</option>
                                            <option value="CNAB240">Arquivo de remessa (CNAB 240)</option>
                                            <option value="CNAB400">Arquivo de remessa (CNAB 400)</option>
                                        </select>
                                        <div class="ajuda" id="cr_canal_ajuda"></div>
                                    </div>

                                    <h3 class="h6 font-weight-bold mt-3">Banco e contrato</h3>
                                    <div class="row">
                                        <div class="col-12 col-md-6 col-xl-3">
                                            <div class="form-group">
                                                <label for="cr_banco" class="obrigatorio">Banco</label>
                                                <select id="cr_banco" class="form-control cr-campo"></select>
                                                <div class="ajuda" id="cr_conta_texto"></div>
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3 col-xl-2" id="cr_grupo_numero_cliente">
                                            <div class="form-group">
                                                <label for="cr_numero_cliente" class="obrigatorio">Código do beneficiário</label>
                                                <input type="text" id="cr_numero_cliente" class="form-control cr-campo" inputmode="numeric" maxlength="20" autocomplete="off">
                                                <div class="ajuda" id="cr_numero_cliente_ajuda">Código do cliente no banco (cedente).</div>
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3 col-xl-2">
                                            <div class="form-group">
                                                <label for="cr_conta_corrente" class="obrigatorio">Conta corrente</label>
                                                <input type="text" id="cr_conta_corrente" class="form-control cr-campo" inputmode="numeric" maxlength="20" autocomplete="off">
                                                <div class="ajuda">Com o dígito, sem pontos.</div>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6 col-xl-3" id="cr_grupo_modalidade">
                                            <div class="form-group">
                                                <label for="cr_modalidade">Modalidade</label>
                                                <select id="cr_modalidade" class="form-control cr-campo">
                                                    <option value="1">1 - Simples com registro</option>
                                                    <option value="3">3 - Caucionada</option>
                                                    <option value="4">4 - Vinculada</option>
                                                    <option value="5">5 - Carnê de pagamentos</option>
                                                    <option value="6">6 - Indexada</option>
                                                    <option value="8">8 - Conta capital</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6 col-xl-2" id="cr_grupo_ambiente">
                                            <div class="form-group">
                                                <label for="cr_ambiente">Ambiente</label>
                                                <select id="cr_ambiente" class="form-control cr-campo" data-segmentos>
                                                    <option value="P">Produção</option>
                                                    <option value="T">Testes</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <h3 class="h6 font-weight-bold mt-2">Como o Maestria ERP registra</h3>
                                    <div class="row">
                                        <div class="col-12 col-md-6 col-xl-4">
                                            <div class="form-group">
                                                <label for="cr_registro">Registro no banco</label>
                                                <select id="cr_registro" class="form-control cr-campo" data-segmentos>
                                                    <option value="A">Automático</option>
                                                    <option value="M">Manual</option>
                                                </select>
                                                <div class="ajuda" id="cr_registro_ajuda"></div>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6 col-xl-3" id="cr_grupo_a_partir">
                                            <div class="form-group">
                                                <label for="cr_registrar_a_partir_de">Registrar títulos lançados a partir de</label>
                                                <input type="date" id="cr_registrar_a_partir_de" class="form-control cr-campo">
                                                <div class="ajuda">Em branco: a partir do dia em que a cobrança for ligada.</div>
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3 col-xl-2" id="cr_grupo_pix">
                                            <div class="form-group">
                                                <label for="cr_pix">Pix no boleto</label>
                                                <select id="cr_pix" class="form-control cr-campo" data-segmentos>
                                                    <option value="S">Sim</option>
                                                    <option value="N">Não</option>
                                                </select>
                                                <div class="ajuda">QR Code Pix impresso no boleto.</div>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-12 col-md-6 col-xl-4" id="cr_grupo_quem">
                                            <div class="form-group">
                                                <label for="cr_quem_nosso_numero">Quem gera o nosso número</label>
                                                <select id="cr_quem_nosso_numero" class="form-control cr-campo" data-segmentos>
                                                    <option value="C">Maestria ERP</option>
                                                    <option value="B">Banco</option>
                                                </select>
                                                <div class="ajuda" id="cr_nosso_numero_ajuda"></div>
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3 col-xl-3" id="cr_grupo_proximo">
                                            <div class="form-group">
                                                <label for="cr_proximo_nosso_numero" class="obrigatorio">Próximo nosso número</label>
                                                <input type="number" id="cr_proximo_nosso_numero" class="form-control text-right cr-campo" min="1" step="1">
                                                <div class="ajuda">Sem o dígito verificador. Não pode voltar para um número já usado.</div>
                                            </div>
                                        </div>
                                    </div>

                                    <div id="cr_bloco_cnab" class="d-none">
                                        <h3 class="h6 font-weight-bold mt-2">Arquivo de remessa</h3>
                                        <div class="row">
                                            <div class="col-12 col-md-6 col-xl-4" id="cr_grupo_teste">
                                                <div class="form-group">
                                                    <label for="cr_arquivo_teste">Remessa de teste (homologação)</label>
                                                    <select id="cr_arquivo_teste" class="form-control cr-campo" data-segmentos>
                                                        <option value="N">Não</option>
                                                        <option value="S">Sim</option>
                                                    </select>
                                                    <div class="ajuda">Sim: as remessas saem marcadas como teste, para o banco homologar o arquivo (os boletos não são registrados). Desligue quando o banco liberar a produção.</div>
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3 col-xl-3">
                                                <div class="form-group">
                                                    <label for="cr_seq_remessa">Próximo número de remessa</label>
                                                    <input type="text" id="cr_seq_remessa" class="form-control text-right" readonly>
                                                    <div class="ajuda">A mesma sequência do SAX desktop; avança a cada remessa gerada.</div>
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3 col-xl-3" id="cr_grupo_dias_baixa">
                                                <div class="form-group">
                                                    <label for="cr_dias_baixa">Baixa automática no banco</label>
                                                    <input type="text" id="cr_dias_baixa" class="form-control" readonly>
                                                    <div class="ajuda">"Baixar/devolver" do tipo de recebimento (quadro do SAX desktop).</div>
                                                </div>
                                            </div>
                                        </div>
                                        <details class="mb-3" id="cr_avancado_cnab">
                                            <summary class="small font-weight-bold">Avançado: versão do layout</summary>
                                            <div class="row mt-2">
                                                <div class="col-6 col-md-3">
                                                    <div class="form-group">
                                                        <label for="cr_layout_arquivo">Versão do layout (arquivo)</label>
                                                        <input type="text" id="cr_layout_arquivo" class="form-control cr-campo" inputmode="numeric" maxlength="3" autocomplete="off">
                                                    </div>
                                                </div>
                                                <div class="col-6 col-md-3">
                                                    <div class="form-group">
                                                        <label for="cr_layout_lote">Versão do layout (lote)</label>
                                                        <input type="text" id="cr_layout_lote" class="form-control cr-campo" inputmode="numeric" maxlength="3" autocomplete="off">
                                                    </div>
                                                </div>
                                                <div class="col-12 col-md-6">
                                                    <p class="ajuda mb-0" id="cr_layout_ajuda">Em branco = a versão padrão do banco no Maestria ERP. Só mude se o banco pedir outra versão na homologação.</p>
                                                </div>
                                            </div>
                                        </details>
                                    </div>

                                    <div id="cr_bloco_api">
                                    <h3 class="h6 font-weight-bold mt-2">Acesso à API do banco</h3>
                                    <!-- Banco com acesso por usuário e senha (Cresol): no lugar do client ID e do certificado -->
                                    <div class="row d-none" id="cr_bloco_login">
                                        <div class="col-12 col-md-6">
                                            <div class="form-group">
                                                <label for="cr_usuario_api" id="cr_rotulo_usuario_api">Usuário da API</label>
                                                <input type="text" id="cr_usuario_api" class="form-control cr-campo" maxlength="200" autocomplete="off" spellcheck="false">
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6">
                                            <div class="form-group">
                                                <label for="cr_senha_api" id="cr_rotulo_senha_api">Senha da API</label>
                                                <input type="password" id="cr_senha_api" class="form-control cr-campo" maxlength="200" autocomplete="new-password">
                                            </div>
                                        </div>
                                        <div class="col-12">
                                            <div class="ajuda mb-3" id="cr_login_ajuda">Usuário e senha de acesso à API de cobrança fornecidos pela Cresol (Governar TI).</div>
                                        </div>
                                    </div>
                                    <div class="row" id="cr_bloco_acesso_certificado">
                                        <div class="col-12 col-md-6">
                                            <div class="form-group">
                                                <label for="cr_client_id">Client ID</label>
                                                <input type="text" id="cr_client_id" class="form-control cr-campo" maxlength="200" autocomplete="off" spellcheck="false">
                                                <div class="ajuda" id="cr_client_id_ajuda">Identificação do aplicativo criado no portal do desenvolvedor do banco.</div>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6" id="cr_grupo_origem_certificado">
                                            <div class="form-group">
                                                <span class="d-block mb-1 font-weight-bold" id="cr_rotulo_certificado">Certificado digital</span>
                                                <div class="custom-control custom-radio">
                                                    <input type="radio" id="cr_certificado_p" name="cr_certificado_origem" value="P" class="custom-control-input cr-campo">
                                                    <label class="custom-control-label" for="cr_certificado_p">Certificado A1 próprio deste convênio</label>
                                                </div>
                                                <div class="custom-control custom-radio">
                                                    <input type="radio" id="cr_certificado_d" name="cr_certificado_origem" value="D" class="custom-control-input cr-campo">
                                                    <label class="custom-control-label" for="cr_certificado_d">Usar o certificado da empresa enviado em Documentos recebidos (MD-e)</label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <!-- Bancos com client_secret e certificado do próprio banco em .crt + .key (Itaú e Inter) -->
                                    <div class="d-none" id="cr_bloco_secreto">
                                        <div class="row">
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="cr_client_secret">Client secret</label>
                                                    <input type="password" id="cr_client_secret" class="form-control cr-campo" maxlength="300" autocomplete="new-password" spellcheck="false">
                                                    <div class="ajuda" id="cr_client_secret_ajuda">Segredo da aplicação criada no portal do banco, junto com o client ID.</div>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6 d-none" id="cr_grupo_chave_pix">
                                                <div class="form-group">
                                                    <label for="cr_chave_pix">Chave Pix do boleto</label>
                                                    <input type="text" id="cr_chave_pix" class="form-control cr-campo" maxlength="77" autocomplete="off" spellcheck="false">
                                                    <div class="ajuda">Chave Pix da conta no banco, usada no QR Code impresso no boleto.</div>
                                                </div>
                                            </div>
                                        </div>
                                        <div id="cr_certificado_pem_atual" class="mb-2"></div>
                                        <div class="row">
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="cr_certificado_crt" id="cr_rotulo_crt">Certificado da aplicação (.crt)</label>
                                                    <input type="file" id="cr_certificado_crt" class="form-control-file cr-campo" accept=".crt,.pem,.cer">
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="cr_certificado_key" id="cr_rotulo_key">Chave do certificado (.key)</label>
                                                    <input type="file" id="cr_certificado_key" class="form-control-file cr-campo" accept=".key,.pem">
                                                </div>
                                            </div>
                                            <div class="col-12">
                                                <div class="ajuda mb-3" id="cr_secreto_ajuda">Os dois arquivos que o banco entrega ao criar a aplicação. São guardados criptografados e nunca voltam para a tela.</div>
                                            </div>
                                        </div>
                                    </div>
                                    <div id="cr_grupo_certificado">
                                        <div id="cr_certificado_atual" class="mb-2"></div>
                                        <div class="row">
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="cr_certificado_arquivo" id="cr_rotulo_arquivo">Arquivo do certificado (.pfx)</label>
                                                    <input type="file" id="cr_certificado_arquivo" class="form-control-file cr-campo" accept=".pfx,.p12,application/x-pkcs12">
                                                    <div class="ajuda">O arquivo e a senha são guardados criptografados e nunca voltam para a tela.</div>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="cr_certificado_senha">Senha do certificado</label>
                                                    <input type="password" id="cr_certificado_senha" class="form-control cr-campo" autocomplete="new-password">
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    </div>

                                    <?php // Rateio de crédito no banco (split): parte de cada pagamento vai direto para a conta de até 5 fornecedores ?>
                                    <div id="cr_bloco_rateio" class="border rounded p-3 mb-3 d-none">
                                        <div class="custom-control custom-switch mb-1">
                                            <input type="checkbox" class="custom-control-input cr-campo" id="cr_rateio_ativo">
                                            <label class="custom-control-label font-weight-bold" for="cr_rateio_ativo">Rateio no banco</label>
                                        </div>
                                        <p class="ajuda mb-2">O banco divide cada pagamento do boleto (inclusive pelo Pix do boleto, com juros e multa) entre a conta deste convênio e as contas dos fornecedores abaixo, no mesmo dia. A empresa fica com o restante. Os dados bancários vêm do cadastro de cada fornecedor (Dados bancários e Split). Vale para os boletos enviados depois de gravar.</p>
                                        <div id="cr_rateio_conteudo" class="d-none">
                                            <div id="cr_rateio_linhas"></div>
                                            <div class="d-flex flex-wrap align-items-center mt-2" style="gap:.5rem">
                                                <button type="button" id="cr_rateio_incluir" class="btn btn-outline-secondary btn-sm"><i class="fas fa-plus mr-1"></i> Incluir fornecedor</button>
                                                <span id="cr_rateio_empresa" class="small"></span>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="d-flex flex-wrap mt-1 mb-3" style="gap:.5rem">
                                        <button type="button" id="cr_gravar" class="btn btn-primary" <?= bloqueio_permissao('113.05') ?>><i class="fas fa-save mr-1"></i> Gravar cobrança registrada</button>
                                        <button type="button" id="cr_testar" class="btn btn-outline-secondary" <?= bloqueio_permissao('113.05') ?>><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                                        <button type="button" id="cr_webhook" class="btn btn-outline-secondary" <?= bloqueio_permissao('113.05') ?>><i class="fas fa-bell mr-1"></i> Ativar aviso de pagamento</button>
                                    </div>
                                    <div id="cr_resultado_teste" class="mb-3"></div>

                                    <h3 class="h6 font-weight-bold mt-2">Situação da cobrança</h3>
                                    <div id="cr_resumo" class="mb-2"></div>
                                    <div class="d-flex flex-wrap mb-3" style="gap:.5rem">
                                        <button type="button" id="cr_processar" class="btn btn-outline-secondary btn-sm" <?= bloqueio_permissao('113.05') ?> title="Registra no banco os títulos novos e envia agora as alterações e baixas pendentes"><i class="fas fa-play mr-1"></i> <span>Processar agora</span></button>
                                        <button type="button" id="cr_conferir" class="btn btn-outline-secondary btn-sm" <?= bloqueio_permissao('113.05') ?> title="Busca agora no banco os pagamentos e baixas e dá baixa nos títulos"><i class="fas fa-sync-alt mr-1"></i> Conferir agora</button>
                                        <button type="button" id="cr_atualizar_resumo" class="btn btn-light border btn-sm"><i class="fas fa-redo mr-1"></i> Atualizar</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                <?php endif ?>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/receipt_type') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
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
