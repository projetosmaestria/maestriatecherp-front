<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$pedido = ($tipo ?? 'orcamento') === 'pedido';
$titulo = $pedido ? 'Pedido de compra' : (['create' => 'Novo orçamento de compra', 'edit' => 'Editar orçamento de compra', 'view' => 'Orçamento de compra'][$method] ?? 'Orçamento de compra');

// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>';
    return '<div class="form-group">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control' . ($leitura ? ' bg-light' : '') . '" tabindex="0" role="button" aria-label="' . $rotulo . '"></span>' . $botao . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
};
?>

<style>
    /* Itens do orçamento: uma linha por produto no desktop, um cartão por produto no celular */
    .item-orcamento { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; }
    .item-orcamento .form-group { margin-bottom: .5rem; }
    .item-orcamento label { margin-bottom: .15rem; }
    .item-orcamento .item-info { font-size: .8rem; color: var(--tn-texto-3); margin: -.25rem 0 .5rem; }
    .item-orcamento .item-total { font-weight: 600; padding-top: .45rem; }
    .totais-orcamento dt { font-weight: normal; color: var(--tn-texto-3); }
    .totais-orcamento dd { text-align: right; margin-bottom: .25rem; font-variant-numeric: tabular-nums; }
    .totais-orcamento .total-geral { font-size: 1.15rem; font-weight: 700; color: var(--tn-escuro); }
    .analise-item td { background: var(--tn-fundo); }
    /* Análise do produto: o texto do giro quebra linha (a grid não quebra) e a tabela interna
       usa o mesmo espaçamento no cabeçalho e nas linhas, para os rótulos ficarem sobre os valores */
    body.tela-nova #tabela_itens_leitura tr.analise-item > td { white-space: normal; }
    body.tela-nova #tabela_itens_leitura .analise-item table th,
    body.tela-nova #tabela_itens_leitura .analise-item table td { padding: .45rem .6rem; font-size: 0.7812rem; vertical-align: middle; }
    .linha-produto { cursor: pointer; }
    .item-servico.reprovado { opacity: .65; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="orcamento_subtitulo"></small>
            </div>
            <div class="tela-acoes" id="selos_orcamento"></div>
        </div>
    </div>
</div>

<?php // Avisos de permissão dos botões e do "Mais ações" (utils/acoes.js), montados no controller: orçamento = 027, pedido = 028 ?>
<div class="content tela" data-tipo="<?= esc($tipo ?? 'orcamento') ?>" <?= $atributos_avisos ?>>
    <div class="container-fluid">
        <form id="form-orcamento" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-light border d-none" id="aviso_situacao" role="status"></div>

            <!-- Fornecedor e dados do pedido -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Fornecedor e pedido</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <?= $busca('fornecedor', 'Fornecedor', true) ?>
                            <div class="ajuda d-none mt-n2 mb-2" id="fornecedor_info"></div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <?= $busca('comprador', 'Comprador', true) ?>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="setor" class="obrigatorio">Setor de estoque</label>
                                <select id="setor" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Setor que vai receber os produtos na entrada da nota.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-2">
                            <div class="form-group">
                                <label for="data_recebimento">Previsão de entrega</label>
                                <input type="date" id="data_recebimento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="status">Status</label>
                                <select id="status" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Nenhum</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Produtos -->
            <div class="card">
                <div class="card-header d-flex align-items-center justify-content-between">
                    <h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2>
                </div>
                <div class="card-body pb-2">
                    <?php if ($leitura): ?>
                        <p class="ajuda mb-2">Toque em um produto para ver as compras anteriores e o giro dos últimos 180 dias.</p>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0" id="tabela_itens_leitura">
                                <thead>
                                    <tr>
                                        <th>Produto</th>
                                        <th class="text-right d-none d-md-table-cell">Quantidade</th>
                                        <th class="text-right d-none d-md-table-cell">Unitário</th>
                                        <th class="text-right">Total</th>
                                        <th class="d-none d-md-table-cell">Última compra</th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    <?php else: ?>
                        <div id="lista_itens"></div>
                        <p class="text-muted small mb-2 d-none" id="itens_vazio">Nenhum produto. Adicione os produtos que serão comprados.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                    <?php endif ?>
                </div>
            </div>

            <!-- Serviços (ser_comp): quantidade e unitário com 2 casas, desconto em R$ da linha, reprovado não soma no total -->
            <div class="card" id="card_servicos">
                <div class="card-header d-flex align-items-center justify-content-between">
                    <h2 class="card-title">Serviços <small class="text-muted" id="resumo_servicos"></small></h2>
                </div>
                <div class="card-body pb-2">
                    <?php if ($leitura): ?>
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-0" id="tabela_servicos_leitura">
                                <thead>
                                    <tr>
                                        <th>Serviço</th>
                                        <th class="text-right d-none d-md-table-cell">Quantidade</th>
                                        <th class="text-right d-none d-md-table-cell">Unitário</th>
                                        <th class="text-right">Total</th>
                                        <th class="d-none d-md-table-cell">Situação</th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    <?php else: ?>
                        <div id="lista_servicos"></div>
                        <p class="text-muted small mb-2" id="servicos_vazio">Nenhum serviço. O orçamento pode ter só produtos, só serviços ou os dois.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_servico"><i class="fas fa-plus mr-1"></i> Adicionar serviço</button>
                        <div class="ajuda mt-2">Quantidade e preço com até 2 casas decimais. Serviço reprovado fica no orçamento, mas não entra no total.</div>
                    <?php endif ?>
                </div>
            </div>

            <!-- Valores e pagamento -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Valores e pagamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="tipo_frete">Frete</label>
                                        <select id="tipo_frete" class="form-control campo-total" <?= $bloqueio ?>>
                                            <option value="S">Sem frete</option>
                                            <option value="F">Por conta do destinatário (FOB)</option>
                                            <option value="C">Por conta do emitente (CIF)</option>
                                            <option value="T">Por conta de terceiros</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="valor_frete">Valor do frete</label>
                                        <input type="text" id="valor_frete" class="form-control text-right campo-total campo-valor" inputmode="decimal" value="0,00" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="outras_despesas">Outras despesas</label>
                                        <input type="text" id="outras_despesas" class="form-control text-right campo-total campo-valor" inputmode="decimal" value="0,00" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="forma_pagamento">Forma de pagamento</label>
                                        <select id="forma_pagamento" class="form-control" <?= $bloqueio ?>>
                                            <option value="">Nenhuma</option>
                                        </select>
                                        <div class="ajuda">Preenche as condições abaixo; você pode ajustá-las.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="tipo_recebimento" class="obrigatorio">Tipo de pagamento</label>
                                        <select id="tipo_recebimento" class="form-control" <?= $bloqueio ?>>
                                            <option value="">Selecione</option>
                                        </select>
                                        <div class="ajuda">Como as parcelas serão pagas (ex.: boleto).</div>
                                    </div>
                                </div>
                                <div class="col-4">
                                    <div class="form-group">
                                        <label for="qtde_parcelas">Parcelas</label>
                                        <input type="number" id="qtde_parcelas" class="form-control campo-condicao" min="1" max="360" step="1" inputmode="numeric" value="1" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-4">
                                    <div class="form-group">
                                        <label for="primeiro_pgto">1ª em (dias)</label>
                                        <input type="number" id="primeiro_pgto" class="form-control campo-condicao" min="0" max="3650" step="1" inputmode="numeric" value="0" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-4">
                                    <div class="form-group">
                                        <label for="intervalo_pgto">Intervalo (dias)</label>
                                        <input type="number" id="intervalo_pgto" class="form-control campo-condicao" min="0" max="3650" step="1" inputmode="numeric" value="30" <?= $bloqueio ?>>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <dl class="row totais-orcamento mb-3">
                                <dt class="col-7">Produtos</dt><dd class="col-5" id="total_produtos">R$ 0,00</dd>
                                <dt class="col-7">Desconto de produtos</dt><dd class="col-5" id="total_descontos">R$ 0,00</dd>
                                <dt class="col-7">Serviços</dt><dd class="col-5" id="total_servicos">R$ 0,00</dd>
                                <dt class="col-7">Desconto de serviços</dt><dd class="col-5" id="total_desc_servicos">R$ 0,00</dd>
                                <dt class="col-7">Frete</dt><dd class="col-5" id="total_frete">R$ 0,00</dd>
                                <dt class="col-7">Outras despesas</dt><dd class="col-5" id="total_outras">R$ 0,00</dd>
                                <dt class="col-7 total-geral">Total</dt><dd class="col-5 total-geral" id="total_geral">R$ 0,00</dd>
                            </dl>
                        </div>
                    </div>

                    <div class="d-flex align-items-center justify-content-between flex-wrap mb-2" style="gap:.5rem">
                        <h3 class="h6 mb-0">Parcelas</h3>
                        <?php if (!$leitura): ?>
                            <button type="button" class="btn btn-sm btn-light border" id="btn_gerar_parcelas"><i class="fas fa-sync-alt mr-1"></i> Gerar parcelas</button>
                        <?php endif ?>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-1" id="tabela_parcelas">
                            <thead>
                                <tr>
                                    <th style="width:4rem">Nº</th>
                                    <th>Vencimento</th>
                                    <th class="text-right">Valor</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-3" id="info_parcelas" aria-live="polite"></p>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <!-- Mais informações -->
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_mais" role="button" aria-expanded="false" aria-controls="secao_mais">
                            <span>Mais informações <small class="d-none d-md-inline text-muted" id="resumo_mais"></small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_mais" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <?= $busca('solicitante', 'Solicitante', false, 'Quem pediu a compra, quando não for o comprador.') ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <?= $busca('centro_custo', 'Centro de custo') ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <?= $busca('retrabalho', 'Retrabalho', false, 'Quando a compra é para refazer ou consertar uma venda. Aparece na tela do retrabalho.') ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="contato">Contato no fornecedor</label>
                                        <input type="text" id="contato" class="form-control" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="numero_pedido_fornecedor">Nº do pedido no fornecedor</label>
                                        <input type="text" id="numero_pedido_fornecedor" class="form-control" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label for="observacoes">Observações</label>
                                        <textarea id="observacoes" class="form-control" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
                                        <div class="ajuda">Saem na impressão do pedido de compra.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <!-- Observações adicionais (aprovação, reprovação e anotações do desktop) -->
                    <div class="card d-none" id="card_observacoes_adicionais">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_obs_adicionais" role="button" aria-expanded="false" aria-controls="secao_obs_adicionais">
                                <span>Observações adicionais <small class="text-muted" id="resumo_obs_adicionais"></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_obs_adicionais" class="collapse">
                            <div class="card-body pb-1">
                                <ul class="list-unstyled mb-2" id="lista_obs_adicionais"></ul>
                            </div>
                        </div>
                    </div>

                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url($cfg['rota']) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php // "Mais ações": o mesmo menu da listagem (utils/acoes.js), preenchido quando o registro carrega ?>
                    <div class="btn-group dropup d-none" id="mais_acoes_registro"></div>
                    <button type="button" id="btn_imprimir" class="btn btn-outline-secondary" title="PDF para enviar ao fornecedor ou imprimir, com ou sem preços"><i class="fas fa-print mr-1"></i> Imprimir</button>
                    <button type="button" id="btn_reprovar" class="btn btn-outline-danger d-none"><i class="fas fa-times mr-1"></i> Reprovar</button>
                    <a <?= bloqueio_permissao('027.03') ?> href="<?= base_url('purchase/purchase_quotes/edit/' . $id) ?>" id="btn_editar" class="btn btn-outline-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <button type="button" id="btn_aprovar" class="btn btn-success d-none"><i class="fas fa-check mr-1"></i> Aprovar</button>
                    <?php // Orçamento já aprovado: o Finalizar (027.08) do "Mais ações" transforma em pedido (utils/acoes.js) ?>
                    <a href="#" id="btn_finalizar" class="btn btn-success d-none" data-acao-compra="finalizar" data-codigo="<?= esc($id) ?>"><i class="fas fa-flag-checkered mr-1"></i> Finalizar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/purchase_quotes' . (isset($id) ? '/view/' . $id : '')) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <?php if (isset($id)): ?>
                        <div class="btn-group dropup d-none" id="mais_acoes_registro"></div>
                    <?php endif ?>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
