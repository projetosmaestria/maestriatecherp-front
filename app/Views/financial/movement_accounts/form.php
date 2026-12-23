<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova conta movimento', 'edit' => 'Editar conta movimento', 'view' => 'Conta movimento'][$method] ?? 'Conta movimento';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted"><?= $method == 'create' ? 'Preencha os dados da conta movimento para registrar transações bancárias e financeiras.' : '' ?></small>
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
        <form id="form-conta-movimento" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Dados da Conta -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da Conta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="codigo">Código</label>
                                    <input type="text" class="form-control" id="codigo" name="codigo" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>

                        <div class="col-12 <?= ($method == 'view' || $method == 'edit') ? 'col-md-5 col-xl-6' : 'col-md-7 col-xl-8' ?>">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Descrição da conta</label>
                                <input type="text" class="form-control" id="nome" name="nome" placeholder="Ex: Banco do Brasil - Conta Corrente" maxlength="50" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-4 col-xl-4">
                            <div class="form-group">
                                <label for="tipo_conta" class="obrigatorio">Tipo de Conta</label>
                                <select id="tipo_conta" name="tipo_conta" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione...</option>
                                    <option value="B">Bancária</option>
                                    <option value="C">Caixa</option>
                                    <option value="F">Financeiro</option>
                                    <option value="T">Transição</option>
                                </select>
                            </div>
                        </div>

                        <div class="col-12 col-xl-6">
                            <div class="form-group">
                                <label for="filial_id" class="obrigatorio">Empresa / Filial</label>
                                <div class="input-group">
                                    <input type="hidden" id="filial_id" name="filial_id">
                                    <span id="filial-texto" class="form-control span_input" style="cursor: pointer;" title="Clique para selecionar"></span>
                                    <div class="input-group-append">
                                        <button type="button" id="filial-buscar" class="btn btn-default" title="Buscar filial" <?= $bloqueio ?>>
                                            <i class="fa fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <?php if ($method == 'view' || $method == 'edit'): ?>
                            <div class="col-12 col-md-3 col-xl-3">
                                <div class="form-group">
                                    <label for="saldo_sistema">Saldo Sistema</label>
                                    <input type="text" class="form-control text-right" id="saldo_sistema" name="saldo_sistema" readonly disabled>
                                </div>
                            </div>
                            <div class="col-12 col-md-3 col-xl-3">
                                <div class="form-group">
                                    <label for="saldo_conciliado">Saldo Conciliado</label>
                                    <input type="text" class="form-control text-right" id="saldo_conciliado" name="saldo_conciliado" readonly disabled>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <!-- Dados Bancários -->
            <div class="card" id="secao_dados_bancarios">
                <div class="card-header"><h2 class="card-title">Dados Bancários</h2></div>
                <div class="card-body pb-1">
                    <div class="alert alert-warning small py-2 d-none" id="aviso_homologacao" role="status"></div>
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-6">
                            <div class="form-group">
                                <label for="banco_id" id="rotulo_banco">Banco</label>
                                <div class="input-group">
                                    <input type="hidden" id="banco_id" name="banco_id">
                                    <span id="banco-texto" class="form-control span_input" style="cursor: pointer;" title="Clique para selecionar"></span>
                                    <div class="input-group-append">
                                        <button type="button" id="banco-buscar" class="btn btn-default" title="Buscar banco" <?= $bloqueio ?>>
                                            <i class="fa fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="col-12 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="agencia" id="rotulo_agencia">Agência</label>
                                <input type="text" class="form-control" id="agencia" name="agencia" placeholder="Ex: 1234-5" maxlength="10" <?= $bloqueio ?>>
                                <small class="ajuda">Com o dígito depois do "-". No Sicredi, cooperativa e posto separados por ponto (ex.: 0723.34): o posto é usado no boleto, e o Open Finance e a remessa usam só a cooperativa.</small>
                            </div>
                        </div>

                        <div class="col-12 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="conta" id="rotulo_conta">Conta Corrente</label>
                                <input type="text" class="form-control" id="conta" name="conta" placeholder="Ex: 123456-7" maxlength="20" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-6 col-xl-6">
                            <div class="form-group">
                                <label for="titular">Titular da Conta</label>
                                <input type="text" class="form-control" id="titular" name="titular" placeholder="Nome do titular ou razão social" maxlength="100" <?= $bloqueio ?>>
                            </div>
                        </div>

                        <div class="col-12 col-md-3 col-xl-3" id="grupo_limite">
                            <div class="form-group">
                                <label for="limite">Limite</label>
                                <input type="number" class="form-control text-right" id="limite" name="limite" min="0" max="99999999.99" step="0.01" inputmode="decimal" placeholder="0,00" <?= $bloqueio ?>>
                                <small class="ajuda">Limite de crédito da conta (ex.: cheque especial). O disponível é o saldo conciliado mais o limite. Só para conta bancária.</small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php
            // Campo de vínculo com busca (texto "código - nome"; o código fica no hidden)
            $buscaVinculo = function (string $campo, string $rotulo, string $titulo, bool $obrigatorio = false, string $ajuda = '') use ($bloqueio) {
                return '<div class="form-group"><label for="' . $campo . '-buscar" id="rotulo_' . $campo . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label><div class="input-group">'
                    . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
                    . '<span id="' . $campo . '-texto" class="form-control span_input campo-vinculo" data-campo="' . $campo . '" style="cursor: pointer;" title="Clique para selecionar"></span>'
                    . '<div class="input-group-append"><button type="button" id="' . $campo . '-buscar" class="btn btn-default btn-busca-vinculo" data-campo="' . $campo . '" title="Buscar ' . $titulo . '" ' . $bloqueio . '><i class="fa fa-search"></i></button></div>'
                    . '</div>' . ($ajuda ? '<small class="ajuda">' . $ajuda . '</small>' : '') . '</div>';
            };
            $interruptor = function (string $campo, string $rotulo, string $ajuda = '') use ($bloqueio) {
                return '<div class="form-group"><div class="custom-control custom-switch">'
                    . '<input type="checkbox" class="custom-control-input" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '>'
                    . '<label class="custom-control-label" for="' . $campo . '">' . $rotulo . '</label></div>'
                    . ($ajuda ? '<small class="ajuda d-block">' . $ajuda . '</small>' : '') . '</div>';
            };
            ?>
            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis mt-3">
                <!-- Cobrança bancária (boletos): carteira e convênio, como no desktop -->
                <div class="card" id="card_cobranca">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_cobranca" role="button" aria-expanded="false" aria-controls="secao_cobranca">
                            <span>Cobrança bancária <small class="d-none d-md-inline">· carteira e convênio dos boletos</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_cobranca" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3">Dados do contrato de cobrança com o banco, usados na emissão de boletos e nos arquivos de remessa e retorno. Confira com o banco antes de alterar.</p>
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="tipo_carteira">Tipo da carteira</label>
                                        <select id="tipo_carteira" name="tipo_carteira" class="form-control" data-segmentos <?= $bloqueio ?>>
                                            <option value="RG">Com registro</option>
                                            <option value="SR">Sem registro</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="codigo_carteira">Código da carteira</label>
                                        <input type="text" class="form-control" id="codigo_carteira" name="codigo_carteira" maxlength="20" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="codigo_convenio">Código do convênio</label>
                                        <input type="text" class="form-control" id="codigo_convenio" name="codigo_convenio" maxlength="20" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Pix: plano financeiro e centro de custo dos recebimentos por Pix -->
                <div class="card" id="card_pix">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pix" role="button" aria-expanded="false" aria-controls="secao_pix">
                            <span>Pix <small class="d-none d-md-inline">· recebimentos por Pix nesta conta <span id="pix_resumo"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pix" class="collapse">
                        <div class="card-body pb-1">
                            <?= $interruptor('pix', 'Esta conta movimenta Pix', 'Marque para a conta aparecer como destino do Pix na baixa de recebimentos.') ?>
                            <div class="row" id="pix_campos">
                                <div class="col-12 col-md-6"><?= $buscaVinculo('plano_financeiro_pix_id', 'Plano financeiro', 'plano financeiro do Pix', true) ?></div>
                                <div class="col-12 col-md-6"><?= $buscaVinculo('centro_custo_pix_id', 'Centro de custo', 'centro de custo do Pix', true) ?></div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="chave_pix">Chave Pix</label>
                                        <input type="text" class="form-control" id="chave_pix" name="chave_pix" maxlength="77" autocomplete="off" placeholder="CPF, CNPJ, e-mail, celular ou chave aleatória" <?= $bloqueio ?>>
                                        <p class="ajuda">Usada no QR Code do Pix do Maestria ERP PDV quando esta é a conta que recebe o Pix da empresa.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contabilidade: conta contábil e históricos padrão (integração contábil do desktop) -->
                <div class="card" id="card_contabilidade">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_contabilidade" role="button" aria-expanded="false" aria-controls="secao_contabilidade">
                            <span>Contabilidade <small class="d-none d-md-inline">· conta contábil e históricos padrão</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_contabilidade" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3">Usado pela integração contábil do SAX desktop (lote contábil): a conta contábil recebe o débito ou o crédito nas baixas de recebimentos e pagamentos desta conta. Deixe em branco se a empresa não usa a contabilidade do Maestria ERP.</p>
                            <div class="row">
                                <div class="col-12"><?= $buscaVinculo('conta_contabil_id', 'Conta contábil', 'conta contábil', false, 'Conta do plano de contas contábil (só contas analíticas ativas).') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaVinculo('historico_recebimento_id', 'Histórico padrão no recebimento', 'histórico do recebimento') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaVinculo('historico_pagamento_id', 'Histórico padrão no pagamento', 'histórico do pagamento') ?></div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Opções e integrações -->
                <div class="card" id="card_integracoes">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_integracoes" role="button" aria-expanded="false" aria-controls="secao_integracoes">
                            <span>Opções e integrações <small class="d-none d-md-inline">· baixa, extrato OFX, TEF, BI e Nextop</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_integracoes" class="collapse">
                        <div class="card-body pb-1">
                            <?= $interruptor('valor_automatico', 'Preencher o valor pago na baixa de recebimento', 'Na baixa de recebimentos do SAX desktop com esta conta, o valor recebido já vem preenchido com o total dos títulos.') ?>
                            <h3 class="h6 font-weight-bold mb-2 mt-3">Extrato bancário (OFX)</h3>
                            <p class="ajuda mb-2">Identificação da conta no arquivo OFX do banco, usada para reconhecer a conta ao importar o extrato na conciliação bancária. Preencha como aparece no arquivo (BANKID, BRANCHID e ACCTID).</p>
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="ofx_banco">ID do banco (OFX)</label>
                                        <input type="text" class="form-control" id="ofx_banco" name="ofx_banco" maxlength="10" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="ofx_agencia">ID da agência (OFX)</label>
                                        <input type="text" class="form-control" id="ofx_agencia" name="ofx_agencia" maxlength="10" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="ofx_conta">ID da conta (OFX)</label>
                                        <input type="text" class="form-control" id="ofx_conta" name="ofx_conta" maxlength="20" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                            <h3 class="h6 font-weight-bold mb-2 mt-2">Outras integrações</h3>
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $interruptor('tef', 'TEF', 'Conta usada nos pagamentos com cartão por TEF no PDV do SAX desktop.') ?></div>
                                <div class="col-12 col-md-6"><?= $interruptor('gerar_bi', 'Gerar BI', 'Marca a conta para os indicadores (BI) do Maestria ERP, como no cadastro do desktop.') ?></div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="nextop_id">ID na Nextop</label>
                                        <input type="number" class="form-control" id="nextop_id" name="nextop_id" min="0" max="999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                        <small class="ajuda">Só para empresas com a integração Nextop. 0 ou vazio = sem vínculo.</small>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="id_interna">ID interna</label>
                                        <input type="number" class="form-control" id="id_interna" name="id_interna" min="0" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                        <small class="ajuda">Código da conta em sistema externo de controle bancário (Ledger). 0 ou vazio = sem.</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Conciliadora (MaestriaTech Conciliação): contas da baixa dos cartões e cartões integrados -->
                <div class="card" id="card_conciliadora">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_conciliadora" role="button" aria-expanded="false" aria-controls="secao_conciliadora">
                            <span>Conciliadora (cartões) <small class="d-none d-md-inline">· taxa, antecipação e cartões integrados <span id="conciliadora_resumo"></span></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_conciliadora" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3">Usado na conciliação de cartões pela Conciliadora: ao baixar um recebimento de cartão desta conta, a taxa da administradora e a antecipação viram contas a pagar já baixadas, com o fornecedor, o plano financeiro e o tipo de pagamento abaixo.</p>
                            <?php
                            $buscaConciliadora = function (string $campo, string $rotulo, string $titulo) use ($bloqueio) {
                                return '<div class="form-group"><label for="' . $campo . '-buscar">' . $rotulo . '</label><div class="input-group">'
                                    . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
                                    . '<span id="' . $campo . '-texto" class="form-control span_input campo-conciliadora" data-campo="' . $campo . '" style="cursor: pointer;" title="Clique para selecionar"></span>'
                                    . '<div class="input-group-append"><button type="button" id="' . $campo . '-buscar" class="btn btn-default btn-busca-conciliadora" data-campo="' . $campo . '" title="Buscar ' . $titulo . '" ' . $bloqueio . '><i class="fa fa-search"></i></button></div>'
                                    . '</div></div>';
                            };
                            ?>
                            <h3 class="h6 font-weight-bold mb-2">Taxa da administradora</h3>
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('fornecedor_conciliadora_id', 'Fornecedor', 'fornecedor') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('tipo_pagamento_conciliadora_id', 'Tipo de pagamento', 'tipo de pagamento') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('plano_financeiro_conciliadora_id', 'Plano financeiro', 'plano financeiro') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('centro_custo_conciliadora_id', 'Centro de custo <small class="text-muted">(opcional)</small>', 'centro de custo') ?></div>
                            </div>
                            <h3 class="h6 font-weight-bold mb-2 mt-2">Antecipação</h3>
                            <p class="ajuda mb-2">Usa o mesmo fornecedor e tipo de pagamento da taxa.</p>
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('plano_antecipacao_conciliadora_id', 'Plano financeiro', 'plano financeiro da antecipação') ?></div>
                                <div class="col-12 col-md-6"><?= $buscaConciliadora('centro_antecipacao_conciliadora_id', 'Centro de custo <small class="text-muted">(opcional)</small>', 'centro de custo da antecipação') ?></div>
                            </div>

                            <?php if ($method != 'create'): ?>
                                <h3 class="h6 font-weight-bold mb-2 mt-2">Cartões da conta</h3>
                                <p class="ajuda mb-2">Marque os cartões que a Conciliadora acompanha e escolha o produto e o meio de captura de cada um, como estão cadastrados na Conciliadora.</p>
                                <div class="alert alert-warning small py-2 d-none" id="conciliadora_aviso_listas" role="status"></div>
                                <div id="conciliadora_cartoes"><p class="text-muted">Carregando...</p></div>
                            <?php else: ?>
                                <p class="ajuda">Os cartões da conta são cadastrados no SAX desktop; depois de salvar a conta, a integração de cada cartão aparece aqui.</p>
                            <?php endif ?>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <!-- Impressão de cheques: texto da folha com as marcas (o mesmo do SAX desktop) -->
                    <div class="card" id="card_cheque">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_cheque" role="button" aria-expanded="false" aria-controls="secao_cheque">
                                <span>Impressão de cheques <small class="d-none d-md-inline">· posição de cada campo na folha <span id="cheque_resumo"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_cheque" class="collapse">
                            <div class="card-body pb-1">
                                <p class="ajuda mb-3">Cada linha do texto é uma linha do papel. No lugar dos dados, use os campos abaixo: »A3[040], por exemplo, é o favorecido em 40 letras. O SAX desktop usa esta mesma configuração.</p>
                                <div class="row">
                                    <div class="col-12 col-md-5 form-group">
                                        <label for="cheque_espacamento">Linhas por polegada</label>
                                        <select id="cheque_espacamento" class="form-control"><option value="6">6 linhas (espaçamento comum)</option><option value="8">8 linhas (mais juntas)</option></select>
                                    </div>
                                    <div class="col-6 col-md-3 form-group d-flex align-items-end">
                                        <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="cheque_condensado"><label class="custom-control-label" for="cheque_condensado">Letra condensada</label></div>
                                    </div>
                                    <div class="col-6 col-md-3 form-group d-flex align-items-end">
                                        <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="cheque_negrito"><label class="custom-control-label" for="cheque_negrito">Negrito</label></div>
                                    </div>
                                </div>
                                <div class="form-group">
                                    <div class="d-flex justify-content-between align-items-end flex-wrap">
                                        <label for="cheque_configuracao">Texto do cheque</label>
                                        <button type="button" class="btn btn-sm btn-outline-secondary mb-1" id="cheque_modelo"><i class="fas fa-magic mr-1"></i>Começar pelo modelo</button>
                                    </div>
                                    <div id="cheque_campos" class="mb-1" role="group" aria-label="Inserir campo no texto"></div>
                                    <textarea id="cheque_configuracao" class="form-control text-monospace small" rows="12" wrap="off" maxlength="8000" spellcheck="false" autocomplete="off"></textarea>
                                </div>
                                <div id="cheque_avisos" aria-live="polite"></div>
                                <h3 class="h6">Prévia com dados de exemplo</h3>
                                <p id="cheque_vazio" class="text-muted">Sem texto: os cheques desta conta não podem ser impressos.</p>
                                <pre id="cheque_previa" class="border rounded bg-light p-2 small d-none" style="overflow-x:auto"></pre>
                            </div>
                        </div>
                    </div>

                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/movement_accounts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('122.03') ?> href="<?= base_url('financial/movement_accounts/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/movement_accounts') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>