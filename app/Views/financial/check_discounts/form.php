<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => 'Novo desconto de cheques', 'edit' => 'Alterar desconto de cheques', 'view' => 'Desconto de cheques'][$method] ?? '';
$campoBusca = function (string $id, string $rotulo, string $tipo, bool $obrigatorio = false, string $ajuda = '', string $placeholder = '') {
    $ph = $placeholder !== '' ? $placeholder : ($obrigatorio ? 'Clique para escolher' : 'Opcional');
    return '<div class="form-group" data-grupo="' . $id . '">'
        . '<label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '">'
        . '<input type="text" id="' . $id . '_texto" class="form-control" readonly placeholder="' . esc($ph) . '" data-busca="' . $tipo . '" data-campo="' . $id . '">'
        . '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="' . $tipo . '" data-campo="' . $id . '" title="Buscar"><i class="fas fa-search"></i></button></div></div>'
        . ($ajuda !== '' ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="tela-acoes" id="selos_desconto"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('128.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('128.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('128.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('128.06', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('128.07', 'data-aviso-visualizar') ?> <?= bloqueio_permissao('103.01', 'data-aviso-cheque') ?>
    data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Desconto</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_desconto" class="obrigatorio">Data do desconto</label>
                                <input type="date" id="data_desconto" class="form-control">
                                <div class="ajuda">Base dos dias de juros de cada cheque; os lançamentos saem nesta data ao efetuar.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3" id="grupo_empresa">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control"></select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <?= $campoBusca('conta', 'Conta do desconto', 'conta', true, 'Conta do banco ou da factoring onde entra o dinheiro (caixas não entram).') ?>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <?= $campoBusca('fornecedor', 'Fornecedor (o banco ou a factoring)', 'fornecedor', false, 'Obrigatório quando há juros, IOF ou tarifas: os pagamentos desses encargos são gerados em nome dele.') ?>
                        </div>
                        <div class="col-12 col-lg-6">
                            <?= $campoBusca('centro', 'Centro de custo', 'centro', false, 'Vai nos créditos e nos pagamentos dos encargos.') ?>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="historico" class="obrigatorio">Histórico</label>
                        <input type="text" id="historico" class="form-control" maxlength="255" autocomplete="off">
                        <div class="ajuda">Vai nos lançamentos: "Desconto do Cheque - Número: 000123 (&lt;histórico&gt;)".</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Cheques do desconto</h2>
                    <div class="tela-resumo tn-resumo mb-0" id="total_cheques" aria-live="polite">Nenhum cheque marcado</div>
                </div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="tela-filtros mb-2" id="filtros_cheques">
                            <div class="form-group filtro-largo">
                                <label for="cheques_texto">Buscar cheques em carteira</label>
                                <div class="campo-busca-icone">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="cheques_texto" class="form-control" autocomplete="off" placeholder="Número, agência, conta, emitente, cliente ou valor">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="cheques_vencimento_inicial">Vencimento de</label>
                                <input type="date" id="cheques_vencimento_inicial" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="cheques_vencimento_final">até</label>
                                <input type="date" id="cheques_vencimento_final" class="form-control">
                            </div>
                            <div class="form-group filtro-curto">
                                <label for="perc_mensal">% de juros ao mês</label>
                                <div class="input-group">
                                    <input type="text" id="perc_mensal" class="form-control text-right" inputmode="decimal" placeholder="0,0000" autocomplete="off">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btnAplicarPerc" title="Calcula os juros dos cheques marcados pelo % mensal e pelos dias de cada um">Aplicar</button></div>
                                </div>
                            </div>
                            <div class="form-group filtro-botoes">
                                <button type="button" class="btn btn-outline-secondary" id="btnMarcarTodos"><i class="far fa-check-square mr-1"></i> Marcar os listados</button>
                                <button type="button" class="btn btn-light border" id="btnDesmarcarTodos"><i class="far fa-square mr-1"></i> Desmarcar todos</button>
                            </div>
                        </div>
                        <div class="ajuda mt-0 mb-2" id="ajuda_cheques">Aparecem os cheques em carteira que não estão em outro desconto nem em depósito. Os dias de juros são do desconto até o vencimento, mais 2 dias de compensação nos cheques abaixo de R$ 300,00 e 1 dia nos demais.</div>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-2" id="tabela_cheques">
                            <thead>
                                <tr>
                                    <?php if (!$leitura): ?><th style="width:2.5rem"><span class="sr-only">Marcar</span></th><?php endif ?>
                                    <th class="d-none d-sm-table-cell">Nº cheque</th>
                                    <th>Cliente / emitente</th>
                                    <th class="d-none d-md-table-cell">Banco / agência / conta</th>
                                    <th class="d-none d-sm-table-cell">Vencimento</th>
                                    <th class="text-right d-none d-sm-table-cell">Dias</th>
                                    <th class="text-right">Valor</th>
                                    <th class="text-right d-none d-lg-table-cell">%</th>
                                    <th class="text-right" style="min-width:4.5rem">Juros</th>
                                </tr>
                            </thead>
                            <tbody><tr><td colspan="9" class="text-center text-muted py-3">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <div class="ajuda d-none" id="aviso_mais_cheques">Há mais cheques em carteira do que os listados: use a busca ou o vencimento para achar os outros.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Valores e planos financeiros</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="v_cheques">Total dos cheques</label>
                                <input type="text" id="v_cheques" class="form-control text-right" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="v_juros">Juros <small class="text-muted" id="v_perc_juros"></small></label>
                                <input type="text" id="v_juros" class="form-control text-right" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="valor_iof">IOF</label>
                                <input type="text" id="valor_iof" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="valor_tarifas">Outras tarifas</label>
                                <input type="text" id="valor_tarifas" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="v_entrada">Cheques de entrada</label>
                                <input type="text" id="v_entrada" class="form-control text-right" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="v_dinheiro">Valor em dinheiro</label>
                                <input type="text" id="v_dinheiro" class="form-control text-right font-weight-bold" readonly tabindex="-1">
                            </div>
                        </div>
                    </div>
                    <div class="ajuda mt-0 mb-3" id="v_resumo">Valor em dinheiro = cheques − juros − IOF − tarifas − cheques de entrada.</div>
                    <div class="row">
                        <div class="col-12 col-lg-6"><?= $campoBusca('plano_dinheiro', 'Plano financeiro do dinheiro', 'plano', true, 'Plano dos créditos dos cheques na conta.') ?></div>
                        <div class="col-12 col-lg-6"><?= $campoBusca('plano_juros', 'Plano financeiro dos juros', 'plano', false, 'Obrigatório com juros.', 'Com juros') ?></div>
                        <div class="col-12 col-lg-6"><?= $campoBusca('plano_iof', 'Plano financeiro do IOF', 'plano', false, 'Obrigatório com IOF.', 'Com IOF') ?></div>
                        <div class="col-12 col-lg-6"><?= $campoBusca('plano_tarifas', 'Plano financeiro das outras tarifas', 'plano', false, 'Obrigatório com outras tarifas.', 'Com outras tarifas') ?></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_entradas" role="button" aria-expanded="false" aria-controls="secao_entradas">
                            <span>Cheques de entrada <small class="d-none d-md-inline" id="resumo_entradas">· cheques de terceiros entregues pelo banco ou pela factoring como parte do pagamento</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_entradas" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-lg-6"><?= $campoBusca('cliente', 'Cliente dos cheques de entrada', 'cliente', false, 'Obrigatório com cheques de entrada: ao efetuar, eles entram em carteira em nome dele (padrão: o cliente padrão da empresa).') ?></div>
                            </div>
                            <div class="table-responsive">
                                <table class="table grid-padrao mb-2" id="tabela_entradas">
                                    <thead>
                                        <tr>
                                            <th style="min-width:6rem">Banco</th>
                                            <th style="min-width:6rem">Agência</th>
                                            <th style="min-width:7rem">Conta</th>
                                            <th style="min-width:7rem">Número</th>
                                            <th class="text-right" style="min-width:7rem">Valor</th>
                                            <th style="min-width:9rem">Vencimento</th>
                                            <th style="min-width:12rem">Emitente</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody></tbody>
                                </table>
                            </div>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-outline-secondary mb-3" id="btnAdicionarEntrada"><i class="fas fa-plus mr-1"></i> Adicionar cheque de entrada</button>
                            <?php endif ?>
                        </div>
                    </div>
                </div>
                <?php if (!$novo): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <?php if (!$novo): ?>
                <div class="card d-none" id="card_resumo">
                    <div class="card-header"><h2 class="card-title">Movimento na conta</h2></div>
                    <div class="card-body" id="resumo_desconto">—</div>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/check_discounts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_desconto"></div>
                    </div>
                    <a href="#" class="btn btn-primary d-none" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/check_discounts' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar_efetuar" class="btn btn-outline-primary" <?= bloqueio_permissao('128.04') ?>
                        title="Grava e já lança os créditos e os encargos na conta"><i class="fas fa-check-double mr-1"></i> Salvar e efetuar</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
