<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores e Agrupar/desmembrar
$busca = function (string $id, string $rotulo, bool $obrigatorio = false, string $vazio = 'Clique para buscar') {
    return '<div class="form-group" data-campo="' . $id . '">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="' . $rotulo . '" data-vazio="' . esc($vazio, 'attr') . '">' . esc($vazio) . '</span>'
        . '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button>'
        . '<button type="button" id="' . $id . '-limpar" class="btn btn-default d-none" title="Remover seleção"><i class="fa fa-times"></i></button></div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Financiamentos e empréstimos</h1>
                <p>Lance o crédito do financiamento ou empréstimo na conta movimento e gere automaticamente as parcelas no contas a pagar.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-financiamentos-e-emprestimos', 'os financiamentos e empréstimos') ?>
                <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary"><i class="fas fa-list mr-1"></i> Contas a pagar</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_emprestimo">
    <div class="container-fluid">
        <!-- 1. Financiamento / empréstimo -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">1. Financiamento / empréstimo</h2></div>
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-md-6"><?= $busca('plano_financeiro', 'Plano financeiro (empréstimo/pagamento)', true) ?></div>
                    <div class="col-12 col-md-6"><?= $busca('centro_custo', 'Centro de custo', false, 'Nenhum') ?></div>
                </div>
                <div class="row">
                    <div class="col-12 col-md-4 col-xl-3">
                        <div class="form-group">
                            <label for="documento" class="obrigatorio">Documento</label>
                            <input type="text" id="documento" class="form-control" maxlength="30" autocomplete="off" placeholder="Ex.: EMP-2026">
                        </div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2">
                        <div class="form-group">
                            <label for="data_lancamento" class="obrigatorio">Data do lançamento</label>
                            <input type="date" id="data_lancamento" class="form-control">
                        </div>
                    </div>
                    <div class="col-6 col-md-4 col-xl-2">
                        <div class="form-group">
                            <label for="valor_credito" class="obrigatorio">Valor do crédito</label>
                            <input type="text" id="valor_credito" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-4 col-md-4 col-xl-1">
                        <div class="form-group">
                            <label for="taxa_juros">% juros</label>
                            <input type="text" id="taxa_juros" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-4 col-md-4 col-xl-2">
                        <div class="form-group">
                            <label for="valor_juros">Valor dos juros</label>
                            <input type="text" id="valor_juros" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-4 col-md-4 col-xl-2">
                        <div class="form-group">
                            <label for="valor_pagar" class="obrigatorio">Valor a pagar</label>
                            <input type="text" id="valor_pagar" class="form-control text-right font-weight-bold" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-12 col-md-4"><?= $busca('conta_destino', 'Conta destino (conta movimento)', true) ?></div>
                    <div class="col-12 col-md-4"><?= $busca('plano_juros', 'Plano financeiro (juros)', true) ?></div>
                    <div class="col-12 col-md-4"><?= $busca('centro_custo_juros', 'Centro de custo (juros)', false, 'Nenhum') ?></div>
                </div>
                <p class="ajuda mt-0">O valor do crédito entra como crédito na conta destino (atualizando o saldo do sistema). Quando houver juros, é lançado o registro contábil de crédito e débito na conta caixa padrão sem alterar o saldo.</p>
            </div>
        </div>

        <!-- 2. Pagamentos -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">2. Dados dos pagamentos</h2></div>
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-md-4">
                        <div class="form-group">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <select id="filial" class="form-control"><option value="">Selecione</option></select>
                        </div>
                    </div>
                    <div class="col-12 col-md-8"><?= $busca('fornecedor', 'Fornecedor', true) ?></div>
                    <div class="col-12 col-md-4">
                        <div class="form-group">
                            <label for="tipo_pagamento" class="obrigatorio">Tipo de pagamento</label>
                            <select id="tipo_pagamento" class="form-control"><option value="">Selecione</option></select>
                        </div>
                    </div>
                    <div class="col-12 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label for="competencia" class="obrigatorio">Competência</label>
                            <input type="text" id="competencia" class="form-control" maxlength="7" placeholder="MM/AAAA" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-12 col-md-5 col-xl-6">
                        <div class="form-group">
                            <label for="historico">Histórico</label>
                            <textarea id="historico" class="form-control" rows="2" placeholder="Opcional — se ficar vazio, será preenchido automaticamente com o resumo do empréstimo."></textarea>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 3. Parcelas -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">3. Parcelas a pagar</h2></div>
            <div class="card-body pb-1">
                <div class="row align-items-end">
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label for="qtd_parcelas" class="obrigatorio">Quantidade de parcelas</label>
                            <input type="number" id="qtd_parcelas" class="form-control" min="1" max="360" step="1" value="1">
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label for="dias_primeira">Dias primeira parcela</label>
                            <input type="number" id="dias_primeira" class="form-control" min="0" step="1" value="30">
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label for="intervalo_parcelas">Intervalo entre parcelas (dias)</label>
                            <input type="number" id="intervalo_parcelas" class="form-control" min="0" step="1" value="30">
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label>Prazo médio</label>
                            <div class="form-control bg-light text-right" id="prazo_medio">0,0 dia(s)</div>
                        </div>
                    </div>
                </div>

                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0" id="grid_parcelas">
                        <thead>
                            <tr>
                                <th style="width:72px">Parcela</th>
                                <th>Documento</th>
                                <th class="text-right" style="min-width:130px">Valor</th>
                                <th style="min-width:155px">Vencimento</th>
                                <th>Dia</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                        <tfoot>
                            <tr>
                                <th colspan="2" class="text-right">Soma das parcelas</th>
                                <th class="text-right grid-numero" id="soma_parcelas">R$ 0,00</th>
                                <th colspan="2" id="info_parcelas" class="font-weight-normal"></th>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <p class="ajuda">Ao alterar o valor de uma parcela, as parcelas seguintes são recalculadas para a soma fechar com o valor a pagar. Vencimentos em sábado ou domingo aparecem em destaque.</p>
            </div>
        </div>

        <div class="barra-acoes">
            <button type="button" class="btn btn-outline-secondary" id="btnLimpar"><i class="fas fa-undo mr-1"></i> Limpar</button>
            <button type="button" class="btn btn-primary" id="btnEfetuar"><i class="fas fa-check mr-1"></i> Efetuar empréstimo</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
