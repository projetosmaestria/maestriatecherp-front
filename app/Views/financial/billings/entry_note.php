<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
$usuario = session()->get('user_data');

// Campo de seleção por busca: código oculto + nome exibido + botão de lupa
$campoBusca = function (string $nome, string $rotulo, $codigo = '', $texto = '', array $opcoes = []) {
    $idCampo = $opcoes['id_campo'] ?? $nome . '_id';
    $nomeCampo = $opcoes['nome_campo'] ?? $idCampo;
    $btnId = $opcoes['btn_id'] ?? $nome . '_btn';
    $avisoId = $opcoes['aviso_id'] ?? $nome . '_p';
    $obrigatorio = ($opcoes['obrigatorio'] ?? false) ? 'obrigatorio' : '';
    $abreBusca = ($opcoes['abre_busca'] ?? false) ? 'data-abre-busca="#' . $btnId . '"' : '';
    $desabilitado = ($opcoes['desabilitado'] ?? false) ? 'disabled' : '';
    ?>
    <div class="form-group">
        <label for="<?= $btnId ?>" class="<?= $obrigatorio ?>"><?= esc($rotulo) ?></label>
        <input type="hidden" id="<?= $idCampo ?>" name="<?= $nomeCampo ?>" value="<?= esc((string) $codigo) ?>">
        <div class="input-group campo-busca">
            <span class="form-control span_input" id="<?= $nome ?>" data-placeholder="Buscar <?= esc(mb_strtolower($rotulo)) ?>" <?= $abreBusca ?>><?= esc((string) $texto) ?></span>
            <div class="input-group-append">
                <span id="<?= $nome ?>_spin" class="input-group-text bg-white" style="display:none">
                    <span class="spinner-border spinner-border-sm" role="status"></span>
                </span>
                <button type="button" id="<?= $btnId ?>" class="btn btn-outline-secondary" title="Buscar <?= esc(mb_strtolower($rotulo)) ?>" <?= $desabilitado ?>>
                    <i class="fa fa-search"></i>
                </button>
                <?= $opcoes['extra'] ?? '' ?>
            </div>
        </div>
        <small id="<?= $avisoId ?>" class="text-danger campo-alerta"></small>
    </div>
    <?php
};
?>

<style>
    /* Blocos liberados só depois de escolher uma transação que movimenta produtos */
    .nota-entrada .disabled-section { opacity: .55; pointer-events: none; }
    .nota-entrada .aviso-bloqueado { display: none; }
    .nota-entrada .disabled-section .aviso-bloqueado { display: block; }

    .campo-busca { flex-wrap: nowrap; }
    .campo-busca .span_input { background: #fff; }
    .campo-busca .span_input:empty::before { content: attr(data-placeholder); color: var(--tn-texto-3, #8796a5); }
    .nota-entrada .campo-alerta:not(:empty) { display: block; }

    .itens-card .card-header { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .itens-card .card-header .card-title { margin-right: auto; }
    .itens-vazio, .parcelas-vazio { padding: 1.5rem 1rem; text-align: center; color: var(--tn-texto-3, #8796a5); }
    #campo_bloco_produtos:has(#lista-produtos tr) .itens-vazio,
    #campo_bloco_produtos:not(:has(#lista-produtos tr)) .table-responsive,
    #campo_bloco_produtos.disabled-section .itens-vazio,
    #campo_bloco_parcelas:has(#tb_parcelas tr) .parcelas-vazio,
    #campo_bloco_parcelas:not(:has(#tb_parcelas tr)) .tabela-parcelas { display: none; }

    .tabela-itens { margin-bottom: 0; font-size: 0.8438rem; }
    .tabela-itens th { font-size: 0.75rem; font-weight: 600; color: var(--tn-texto-2, #5b6b7c); white-space: nowrap; border-top: 0; }
    .tabela-itens td { vertical-align: middle; }
    .tabela-itens .cfop-select { min-width: 6.5rem; }

    .resumo-nota { position: sticky; top: 1rem; }
    .resumo-nota dl { display: grid; grid-template-columns: 1fr auto; gap: .35rem 1rem; margin-bottom: .75rem; font-size: 0.8438rem; }
    .resumo-nota dt { font-weight: 400; color: var(--tn-texto-2, #5b6b7c); }
    .resumo-nota dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
    .resumo-nota .total-geral input { text-align: right; font-size: 1.25rem; font-weight: 600; color: var(--tn-escuro, #2b3a4a); background: var(--tn-claro, #e8eef4); font-variant-numeric: tabular-nums; }

    .barra-acoes .barra-total { margin-right: auto; line-height: 1.1; }
    .barra-acoes .barra-total small { display: block; color: var(--tn-texto-3, #8796a5); font-size: 0.75rem; }
    .barra-acoes .barra-total strong { font-size: 1.25rem; font-weight: 600; color: var(--tn-escuro, #2b3a4a); font-variant-numeric: tabular-nums; }

    @media (max-width: 767.98px) {
        .itens-card .card-header .btn { flex: 1 1 auto; }
        .barra-acoes .barra-total { flex: 1 1 100%; display: flex; align-items: baseline; justify-content: space-between; }

        /* Itens viram cartões: descrição e ações em cima; CFOP, quantidade e valores embaixo */
        .tabela-itens thead { display: none; }
        .tabela-itens, .tabela-itens tbody { display: block; }
        .tabela-itens tbody tr {
            display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: .5rem; row-gap: .35rem;
            padding: .75rem 1rem; border-bottom: 1px solid var(--tn-borda-suave, #eef1f4);
        }
        .tabela-itens tbody td { border: 0; padding: 0 !important; text-align: left !important; }
        .tabela-itens tbody td::before { display: block; font-size: 0.6875rem; color: var(--tn-texto-3, #8796a5); }
        #tabela-produtos tbody td:nth-child(2) { grid-column: 1 / 13; grid-row: 1; font-weight: 600; }
        #tabela-produtos tbody td:nth-child(2) .grid-subtitulo { font-weight: 400; }
        #tabela-produtos tbody td:nth-child(1) { grid-column: 1 / 5; grid-row: 2; align-self: center; font-size: 0.75rem; color: var(--tn-texto-3, #8796a5); }
        #tabela-produtos tbody td:nth-child(1)::before { content: "Cód. "; display: inline; font-size: inherit; }
        #tabela-produtos tbody td:nth-child(9) { grid-column: 5 / 13; grid-row: 2; justify-self: end; }
        #tabela-produtos tbody td:nth-child(3) { grid-column: 1 / 5; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(4) { grid-column: 5 / 9; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(5) { grid-column: 9 / 13; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(6) { grid-column: 1 / 5; grid-row: 4; }
        #tabela-produtos tbody td:nth-child(7) { grid-column: 5 / 9; grid-row: 4; }
        #tabela-produtos tbody td:nth-child(8) { grid-column: 9 / 13; grid-row: 4; font-weight: 600; }
        #tabela-produtos tbody td:nth-child(3)::before { content: "CFOP"; }
        #tabela-produtos tbody td:nth-child(4)::before { content: "Qtd."; }
        #tabela-produtos tbody td:nth-child(5)::before { content: "Unit."; }
        #tabela-produtos tbody td:nth-child(6)::before { content: "% Desc."; }
        #tabela-produtos tbody td:nth-child(7)::before { content: "Desc."; }
        #tabela-produtos tbody td:nth-child(8)::before { content: "Total"; }

        .tabela-parcelas thead { display: none; }
        .tabela-parcelas, .tabela-parcelas tbody { display: block; }
        .tabela-parcelas tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem .5rem; padding: .6rem 0; border-bottom: 1px solid var(--tn-borda-suave, #eef1f4); }
        .tabela-parcelas tbody td { border: 0; padding: 0; }
        .tabela-parcelas tbody td:nth-child(1) { grid-column: 1 / 3; font-weight: 600; }
        .tabela-parcelas tbody td:nth-child(1)::before { content: "Parcela "; }
        .tabela-parcelas tbody td:nth-child(4), .tabela-parcelas tbody td:nth-child(5) { font-size: 0.75rem; color: var(--tn-texto-3, #8796a5); }
        .tabela-parcelas tbody td:nth-child(5)::before { content: "Prazo: "; }
        .tabela-parcelas tbody td:nth-child(5)::after { content: " dias"; }
        .tabela-parcelas tbody td:nth-child(6) { grid-column: 1 / 3; }
    }

    @media (min-width: 768px) and (max-width: 1199.98px) {
        #tabela-produtos th:nth-child(6), #tabela-produtos td:nth-child(6) { display: none; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Nova nota de entrada</h1>
                <small class="text-muted">Comece pela empresa e pela transação: elas definem série, CFOP e os campos preenchidos automaticamente.</small>
            </div>
        </div>
    </div>
</div>

<div class="content tela nota-entrada" <?= bloqueio_permissao('033.19', 'data-aviso-tributos') ?> <?= bloqueio_permissao('115.21', 'data-aviso-ratear-pagar') ?> <?= bloqueio_permissao('102.33', 'data-aviso-ratear-receber') ?>>
    <div class="container-fluid">
        <form id="form-nota-entrada" novalidate onsubmit="return false">
            <input type="hidden" id="decimal_prod_unit" value="2">
            <input type="hidden" id="decimal_prod_qtde" value="1">
            <input type="hidden" id="decimal_prod_unit_compras" value="2">
            <input type="hidden" id="decimal_prod_qtde_compras" value="1">
            <input type="hidden" id="decimal_prod_unit_vendas" value="2">
            <input type="hidden" id="decimal_prod_qtde_vendas" value="1">
            <input type="hidden" id="cobranca_frete" value="1">
            <input type="hidden" id="valor_frete" name="valor_frete" value="0">
            <input type="hidden" id="valor_seguro" name="valor_seguro" value="0">
            <input type="hidden" id="total_ipi" name="total_ipi" value="0">
            <input type="hidden" id="valor_icms_sub" name="valor_icms_sub" value="0">

            <div class="row">
                <div class="col-lg-8 col-xl-9">

                    <!-- Dados da nota -->
                    <div class="card">
                        <div class="card-header">
                            <h2 class="card-title">Dados da nota</h2>
                        </div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('filial', 'Empresa', $empresa_inicial, '', ['obrigatorio' => true, 'abre_busca' => true, 'aviso_id' => 'empresa_p']) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-5" id="campo_transacao">
                                    <div class="form-group">
                                        <label for="transacao" class="obrigatorio">Transação</label>
                                        <select class="form-control select2" id="transacao" data-placeholder="Selecione..."></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4 col-xl-3 parametro_campo" id="campo_serie">
                                    <div class="form-group">
                                        <label for="serie" class="obrigatorio">Série</label>
                                        <select class="form-control" id="serie"></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4 col-xl-3 d-none" id="campo_numero_nf">
                                    <div class="form-group">
                                        <label for="numero_nf" id="rotulo_numero_nf">Número da nota</label>
                                        <input type="text" class="form-control" id="numero_nf" inputmode="numeric" maxlength="9" autocomplete="off">
                                        <div class="ajuda" id="ajuda_numero_nf"></div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4 col-xl-3">
                                    <div class="form-group">
                                        <label for="data_emissao" class="obrigatorio">Data de emissão</label>
                                        <input type="date" class="form-control" id="data_emissao" value="<?= date('Y-m-d') ?>" max="<?= date('Y-m-d') ?>" <?= $bloqueio_emissao ? 'readonly ' . $bloqueio_emissao : '' ?>>
                                        <div class="ajuda" id="ajuda_data_emissao">A data da nota do fornecedor.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4 col-xl-3">
                                    <div class="form-group">
                                        <label for="data_entrada" class="obrigatorio">Data de entrada</label>
                                        <input type="date" class="form-control" id="data_entrada" value="<?= date('Y-m-d') ?>" max="<?= date('Y-m-d') ?>" <?= $bloqueio_entrada ? 'readonly ' . $bloqueio_entrada : '' ?>>
                                        <div class="ajuda">O dia em que a mercadoria chegou.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-8 col-xl-6 d-none" id="campo_chave_nfe">
                                    <div class="form-group">
                                        <label for="chave_nfe">Chave da NF-e</label>
                                        <input type="text" class="form-control" id="chave_nfe" inputmode="numeric" maxlength="60" autocomplete="off" placeholder="44 dígitos da nota do fornecedor">
                                        <div class="ajuda">Preenche o número da nota e impede lançar a mesma nota duas vezes.</div>
                                        <small id="chave_nfe_p" class="text-danger campo-alerta"></small>
                                    </div>
                                </div>

                                <div class="col-12 col-md-8 col-xl-6">
                                    <?php $campoBusca('fornecedor', 'Fornecedor', '', '', [
                                        'obrigatorio' => true,
                                        'abre_busca' => true,
                                        'extra' => '<button type="button" class="btn btn-outline-success" id="novoClie" data-toggle="modal" data-target="#modal-novo_fornecedor" title="Cadastrar novo fornecedor"><i class="fas fa-plus"></i></button>',
                                    ]) ?>
                                </div>
                                <?= $this->include('financial/billings/includes/nota_origem') ?>
                                <div class="col-12 col-md-6 col-xl-6">
                                    <?php $campoBusca('plano_financeiro', 'Plano financeiro', '', '', ['obrigatorio' => true, 'abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('setor', 'Setor de estoque', '', '', ['obrigatorio' => true, 'abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_centro_custo">
                                    <?php $campoBusca('centro_custo', 'Centro de custo', '', '', ['obrigatorio' => true, 'abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca(
                                        'vendedor',
                                        'Vendedor',
                                        $usuario['id'] ?? '',
                                        !empty($usuario['id']) ? $usuario['id'] . ' / ' . $usuario['nome'] : '',
                                        ['obrigatorio' => true, 'desabilitado' => true]
                                    ) ?>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Produtos -->
                    <div class="card itens-card parametro_campo disabled-section" id="campo_bloco_produtos">
                        <div class="card-header">
                            <h2 class="card-title">Produtos <span class="badge badge-light border ml-1" id="itens_count">0</span></h2>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn-importar-xml" title="Preencher a nota com o XML da NF-e ou da NFS-e do fornecedor"
                                <?= bloqueio_permissao('009.02', 'data-aviso-produto-novo') ?> <?= bloqueio_permissao('009.03', 'data-aviso-produto-alterar') ?> <?= bloqueio_permissao('002.02', 'data-aviso-fornecedor-novo') ?>>
                                <i class="fas fa-file-code mr-1"></i> Importar XML
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-primary d-none" id="btn-pedido-compra" title="Trazer os itens de um ou mais pedidos de compra do fornecedor">
                                <i class="fas fa-file-import mr-1"></i> Pedido de compra
                            </button>
                            <?= view('financial/billings/includes/acoes_lote', ['tamanho' => 'btn-sm']) ?>
                            <button type="button" class="btn btn-sm btn-primary" id="btn-adicionar-produto" disabled>
                                <i class="fas fa-plus mr-1"></i> Adicionar produto
                            </button>
                        </div>
                        <div class="card-body p-0">
                            <div class="itens-vazio">
                                <i class="fas fa-box-open fa-2x mb-2 d-block"></i>
                                Nenhum produto adicionado. Use <strong>Adicionar produto</strong> para incluir o primeiro item.
                            </div>
                            <div class="aviso-bloqueado itens-vazio">
                                <i class="fas fa-lock fa-2x mb-2 d-block"></i>
                                Selecione uma transação para liberar os itens e as parcelas.
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm table-hover tabela-itens" id="tabela-produtos">
                                    <thead>
                                        <tr>
                                            <th><input type="checkbox" id="marcar_todos" class="mr-1" aria-label="Marcar todos os itens">Código</th>
                                            <th>Descrição</th>
                                            <th class="text-center">CFOP</th>
                                            <th class="text-right">Qtd.</th>
                                            <th class="text-right">Unitário</th>
                                            <th class="text-right">% Desc.</th>
                                            <th class="text-right">Desconto</th>
                                            <th class="text-right">Total</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody id="lista-produtos"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <?= view('financial/billings/includes/servicos_nota') ?>

                    <!-- Pagamento -->
                    <div class="card itens-card parametro_campo disabled-section" id="campo_bloco_parcelas">
                        <div class="card-header">
                            <h2 class="card-title">Pagamento</h2>
                            <button type="button" class="btn btn-sm btn-outline-primary ml-auto mr-2" id="btn-historico-parcelas" title="Texto do histórico de cada parcela ou de todas"><i class="far fa-comment mr-1"></i> Histórico</button>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btn-ratear" title="Dividir as parcelas entre planos financeiros e centros de custo"><i class="fas fa-sitemap mr-1"></i> Ratear parcelas</button>
                        </div>
                        <div class="card-body">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('forma_pagamento', 'Forma de pagamento', '', '', ['obrigatorio' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('projeto', 'Projeto', '', '', ['nome_campo' => 'id_projeto']) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('atividade', 'Atividade') ?>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label for="chave_pix">Chave Pix</label>
                                        <input type="text" class="form-control" id="chave_pix" name="chave_pix">
                                        <div class="ajuda">Preenchida com a chave do fornecedor e gravada no histórico das contas a pagar. Para outro texto, use Histórico.</div>
                                    </div>
                                </div>
                            </div>
                            <p class="parcelas-vazio small mb-0">As parcelas aparecem depois de escolher a forma de pagamento.</p>
                            <div class="table-responsive">
                                <table class="table table-sm tabela-parcelas mb-0">
                                    <thead>
                                        <tr>
                                            <th>Parcela</th>
                                            <th>Valor</th>
                                            <th>Vencimento</th>
                                            <th>Dia</th>
                                            <th>Prazo</th>
                                            <th>Tipo de recebimento</th>
                                        </tr>
                                    </thead>
                                    <tbody id="tb_parcelas"></tbody>
                                </table>
                            </div>
                            <div class="ajuda mt-2" id="resumo_rateio"></div>
                            <div class="ajuda" id="resumo_historico"></div>
                        </div>
                    </div>

                    <!-- Seções complementares (recolhidas) -->
                    <div class="secoes-recolhiveis">
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_fiscal" role="button" aria-expanded="false" aria-controls="secao_fiscal">
                                    <span>Dados fiscais e observações <small class="d-none d-md-inline">· indicador de presença, frete, observações</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_fiscal" class="collapse">
                                <div class="card-body pb-1">
                                    <div class="row">
                                        <div class="col-12 col-md-6">
                                            <div class="form-group">
                                                <label for="indicador_presenca" class="obrigatorio">Indicador de presença do comprador</label>
                                                <select class="form-control" id="indicador_presenca">
                                                    <option value="0">0 - Não se aplica</option>
                                                    <option value="1">1 - Operação presencial</option>
                                                    <option value="2">2 - Operação não presencial, pela internet</option>
                                                    <option value="3">3 - Operação não presencial, teleatendimento</option>
                                                    <option value="4">4 - NFC-e em operação com entrega a domicílio</option>
                                                    <option value="5">5 - Operação presencial, fora do estabelecimento</option>
                                                    <option value="9">9 - Operação não presencial, outros</option>
                                                </select>
                                                <div class="ajuda">Vem do cadastro da empresa.</div>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-6">
                                            <div class="form-group">
                                                <label for="frete" class="obrigatorio">Modalidade do frete</label>
                                                <select class="form-control" id="frete">
                                                    <option value="C">Por conta do emitente (CIF)</option>
                                                    <option value="F">Por conta do destinatário (FOB)</option>
                                                    <option value="T">Por conta de terceiros</option>
                                                    <option value="R">Pelo próprio remetente</option>
                                                    <option value="D">Pelo próprio destinatário</option>
                                                    <option value="S">Sem frete</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-12">
                                            <div class="form-group">
                                                <label for="observacoes">Observações</label>
                                                <textarea class="form-control" id="observacoes" name="observacoes" rows="3"></textarea>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Resumo -->
                <div class="col-lg-4 col-xl-3">
                    <div class="resumo-nota">
                        <div class="card">
                            <div class="card-header">
                                <h2 class="card-title">Resumo</h2>
                            </div>
                            <div class="card-body">
                                <dl>
                                    <dt>Itens</dt>
                                    <dd id="resumo_itens">0</dd>
                                    <dt>Total bruto</dt>
                                    <dd>R$ <span id="resumo_bruto">0,00</span></dd>
                                    <dt>Descontos</dt>
                                    <dd>R$ <span id="resumo_desconto">0,00</span></dd>
                                </dl>
                                <div class="form-group mb-3">
                                    <div class="d-flex justify-content-between align-items-baseline">
                                        <label for="outras_despesas" class="mb-1">Outras despesas</label>
                                        <a href="#" role="button" id="btn_composicao_despesas" class="small text-nowrap" title="Montar o valor pelas despesas cadastradas (aduaneiras, IOF e outras)"><i class="fas fa-list-ul mr-1"></i>Composição</a>
                                    </div>
                                    <input type="text" class="form-control text-right" id="outras_despesas" name="outras_despesas" value="0,00" inputmode="decimal" autocomplete="off">
                                    <div class="ajuda" id="resumo_composicao_despesas"></div>
                                </div>
                                <div class="mb-3">
                                    <div class="font-weight-bold mb-1">Impostos</div>
                                    <div id="resumo_impostos"><div class="ajuda">Escolha a empresa, a transação, o fornecedor e os itens para calcular.</div></div>
                                </div>
                                <div class="form-group total-geral mb-0">
                                    <label for="total_geral">Total da nota</label>
                                    <input type="text" class="form-control" id="total_geral" value="0,00" readonly inputmode="decimal">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <div class="barra-total">
                    <small>Total da nota</small>
                    <strong>R$ <span id="total_geral_barra">0,00</span></strong>
                </div>
                <a href="<?= base_url('financial/billings') ?>" class="btn btn-outline-secondary" id="cancelar">Cancelar</a>
                <button type="button" class="btn btn-primary" id="salvar_nota">
                    <i class="fas fa-save mr-1"></i> Salvar nota
                </button>
            </div>
        </form>
    </div>
</div>

<!-- Modais -->

<!-- Modal Produtos -->
<div class="modal fade" id="modal-produtos" tabindex="-1" role="dialog" aria-labelledby="modalProdutosLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalProdutosLabel">Selecionar produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="table-responsive">
                    <table class="table table-sm table-hover grid-padrao" id="tabela-selecao-produtos">
                        <thead>
                            <tr>
                                <th width="10%">Código</th>
                                <th width="40%">Descrição</th>
                                <th width="15%">Custo</th>
                                <th width="15%">Estoque</th>
                                <th width="10%">Unidade de entrada</th>
                            </tr>
                        </thead>
                        <tbody id="lista-selecao-produtos"></tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Quantidade/Preço -->
<div class="modal fade" id="modal-quantidade-preco" tabindex="-1" role="dialog" aria-labelledby="modalQuantidadePrecoLabel" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalQuantidadePrecoLabel">Quantidade e preço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="produto-id">
                <input type="hidden" id="produto-codigo">
                <input type="hidden" id="produto-descricao">
                <input type="hidden" id="produto-preco-base">

                <div class="form-group">
                    <label for="produto-unidade">Unidade</label>
                    <select class="form-control" id="produto-unidade" aria-describedby="produto-unidade-info"></select>
                    <div class="ajuda" id="produto-unidade-info" hidden></div>
                </div>

                <div class="row">
                    <div class="col-6">
                        <div class="form-group">
                            <label for="produto-quantidade">Quantidade</label>
                            <input type="number" class="form-control" id="produto-quantidade" min="0.01" step="0.01" value="1" inputmode="decimal">
                        </div>
                    </div>
                    <div class="col-6">
                        <div class="form-group">
                            <label for="produto-preco">Preço unitário</label>
                            <input type="text" class="form-control decimalUnitVendas" id="produto-preco" inputmode="decimal">
                        </div>
                    </div>
                    <div class="col-6">
                        <div class="form-group">
                            <label for="produto-desconto-tipo">Tipo de desconto</label>
                            <select class="form-control" id="produto-desconto-tipo">
                                <option value="porcentagem">Porcentagem</option>
                                <option value="valor">Valor</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-6">
                        <div class="form-group">
                            <label for="produto-desconto-valor">Desconto</label>
                            <input type="text" class="form-control decimalUnitVendas" id="produto-desconto-valor" value="0" inputmode="decimal">
                        </div>
                    </div>
                    <div class="col-12">
                        <div class="form-group mb-0">
                            <label for="produto-total">Total do item</label>
                            <input type="text" class="form-control font-weight-bold text-right" id="produto-total" readonly>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn-confirmar-produto">Confirmar</button>
            </div>
        </div>
    </div>
</div>

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasia</th>
                            <th>CPF/CNPJ</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Fornecedor -->
<div class="modal fade" id="modal-fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Fornecedores</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Razão Social</th>
                            <th>Nome Fantasia</th>
                            <th>Pessoa</th>
                            <th>Consumo?</th>
                            <th>Contribuinte?</th>
                            <th>Ativo</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Novo Fornecedor -->
<div class="modal fade" id="modal-novo_fornecedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Cadastro de Fornecedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-6 col-sm-2">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-6 col-sm-2">
                        <div class="form-group">
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="razao_social">Razão Social <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="razao_social" name="razao_social" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome_fantasia">Nome Fantasia</label>
                            <input type="text" class="form-control" id="nome_fantasia" name="nome_fantasia" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="inscricao">Inscrição Estadual</label>
                            <input type="text" class="form-control" id="inscricao" name="inscricao" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cep" value=""
                                onblur="findLocation(this.value)" required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="logradouro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="numero" name="numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="complemento">Complemento</label>
                            <input type="text" class="form-control" id="complemento" name="complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cod_cidade_ibge">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-7">
                        <div class="form-group">
                            <label for="novo_fornecedor_chave_pix">Chave Pix</label>
                            <input type="text" class="form-control" id="novo_fornecedor_chave_pix" name="chave_pix" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-primary" id="novoFornecedor_btn">Salvar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title">Setor de estoque</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-sector" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Filial</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data Cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-centro_custo" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tabela de preços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tabela_precos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Padrão</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/transmitir') ?>

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<?= $this->endSection() ?>
