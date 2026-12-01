<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Guia ICMS-ST de uma nota de compra (TFRM_CadastroItensGuiaSubstituicaoTributaria do desktop): itens com o ICMS-ST e a
 * alíquota da guia, o total, o pagamento novo (opcional) e os pagamentos já gerados. Montado por nota.js.
 */
?>

<style>
    .itens-guia td, .itens-guia th { vertical-align: middle; }
    .itens-guia .campo-valor { min-width: 6.5rem; max-width: 8.5rem; margin-left: auto; text-align: right; }
    .itens-guia .campo-aliq { min-width: 4.5rem; max-width: 6rem; margin-left: auto; text-align: right; }
    .itens-guia tr.com-valor td { background: #fffbea; }
    .itens-guia tr.travado td { color: #6b7280; }
    .selo-item { display: inline-block; padding: .05rem .45rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-item.pago { background: #e6f4ea; color: #1e7b34; }
    .selo-item.orfao { background: #fdecea; color: #a93226; }
    .totais-guia { display: flex; flex-wrap: wrap; gap: 1.5rem; justify-content: flex-end; }
    .totais-guia .valor { font-size: 1.35rem; font-weight: 600; }
    .pagamento-guia { border: 1px solid #dee2e6; border-radius: .5rem; padding: .75rem 1rem; margin-bottom: .75rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    @media (max-width: 767.98px) { .itens-guia .col-detalhe { display: none; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1>Guia ICMS-ST <small class="text-muted" id="titulo_nota"></small></h1></div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-guia-de-recolhimento-icms-st', 'as informações para a guia de recolhimento do ICMS-ST') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-codigo="<?= (int) $codigo ?>" <?= bloqueio_permissao('115.02', 'data-aviso-gerar') ?> <?= bloqueio_permissao('115.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-header"><h2 class="card-title">Nota de compra</h2></div>
            <div class="card-body pb-2" id="dados_nota"><p class="text-muted mb-0">Carregando...</p></div>
        </div>

        <div class="alert alert-warning d-none" id="aviso_orfaos" role="status"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Itens da nota</h2></div>
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-sm itens-guia mb-0">
                        <thead>
                            <tr>
                                <th class="text-right">Item</th><th>Produto</th><th class="text-right col-detalhe">Qtde</th><th class="text-right col-detalhe">Total</th>
                                <th class="text-right col-detalhe">ICMS</th><th class="text-right col-detalhe">ICMS-ST na nota</th>
                                <th class="text-right">Alíquota ST (%)</th><th class="text-right">ICMS-ST da guia (R$)</th><th>Situação</th>
                            </tr>
                        </thead>
                        <tbody id="itens"></tbody>
                    </table>
                </div>
            </div>
            <div class="card-footer">
                <div class="totais-guia">
                    <div><div class="small text-muted">Já em pagamentos gerados</div><div class="valor" id="total_titulos">R$ 0,00</div></div>
                    <div><div class="small text-muted">Total da guia (itens livres)</div><div class="valor text-primary" id="total_guia">R$ 0,00</div></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Pagamento</h2></div>
            <div class="card-body pb-1">
                <div class="custom-control custom-switch mb-1">
                    <input type="checkbox" class="custom-control-input" id="gerar_pagamento">
                    <label class="custom-control-label" for="gerar_pagamento">Gerar o pagamento (título a pagar da guia)</label>
                </div>
                <p class="ajuda ml-4">Sem esta opção, só os valores da guia são gravados. Com ela, é criado um título a pagar com o total dos itens livres
                    (documento GENRE + competência), e os itens com valor ficam ligados a ele.</p>
                <div id="campos_pagamento" class="d-none">
                    <div class="row">
                        <div class="col-12 col-md-4"><div class="form-group">
                            <label for="pg_empresa" class="obrigatorio">Empresa</label>
                            <select id="pg_empresa" class="custom-select"></select>
                        </div></div>
                        <div class="col-6 col-md-3"><div class="form-group">
                            <label for="pg_lancamento" class="obrigatorio">Lançamento</label>
                            <input type="date" id="pg_lancamento" class="form-control">
                        </div></div>
                        <div class="col-6 col-md-3"><div class="form-group">
                            <label for="pg_vencimento" class="obrigatorio">Vencimento</label>
                            <input type="date" id="pg_vencimento" class="form-control">
                        </div></div>
                        <div class="col-6 col-md-2"><div class="form-group">
                            <label for="pg_competencia" class="obrigatorio">Competência</label>
                            <input type="text" id="pg_competencia" class="form-control" placeholder="MM/AAAA" maxlength="7" inputmode="numeric">
                        </div></div>
                    </div>
                    <div class="row">
                        <?php foreach ([['fornecedor', 'Fornecedor', true], ['tipo_pagamento', 'Tipo de pagamento', true], ['plano', 'Plano financeiro', true], ['centro', 'Centro de custo', false]] as [$campo, $rotulo, $obrigatorio]): ?>
                            <div class="col-12 col-md-6"><div class="form-group">
                                <label for="pg_<?= $campo ?>_texto" class="<?= $obrigatorio ? 'obrigatorio' : '' ?>"><?= $rotulo ?></label>
                                <div class="input-group">
                                    <input type="hidden" id="pg_<?= $campo ?>">
                                    <input type="text" id="pg_<?= $campo ?>_texto" class="form-control" readonly placeholder="Clique na lupa para escolher">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="<?= $campo ?>" aria-label="Buscar <?= strtolower($rotulo) ?>"><i class="fas fa-search"></i></button>
                                        <button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="<?= $campo ?>" aria-label="Limpar <?= strtolower($rotulo) ?>"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>
                            </div></div>
                        <?php endforeach ?>
                    </div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Pagamentos gerados</h2></div>
            <div class="card-body" id="pagamentos"><p class="text-muted mb-0">Carregando...</p></div>
        </div>

        <?= $this->include('includes/historico_alteracoes') ?>
    </div>

    <div class="barra-acoes">
        <a href="<?= base_url('general/icms_st_guide') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
        <button type="button" id="btnGravar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Gravar</button>
    </div>
</div>

<?= $this->endSection() ?>
