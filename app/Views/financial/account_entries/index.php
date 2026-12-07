<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Novo lançamento em conta ("Movimento de Contas > Novo Lançamento" do desktop, FINANCEIRO/CADMOVCONTAS.pas).
 * Página única: a conta com os saldos, os dados do lançamento e os lançamentos feitos nesta visita. Dados e gravação
 * pela API (/lancamento_conta).
 */
$busca = fn(string $id, string $rotulo, string $placeholder, bool $obrigatorio = false) => '
    <div class="form-group">
        <label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>
        <div class="input-group">
            <input type="hidden" id="' . $id . '">
            <input type="text" id="' . $id . '_texto" class="form-control" readonly placeholder="' . $placeholder . '" data-abrir-busca="' . $id . '">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-abrir-busca="' . $id . '" aria-label="Buscar ' . mb_strtolower($rotulo) . '"><i class="fas fa-search"></i></button></div>
        </div>
    </div>';
?>
<style>
    .lanc-saldos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .lanc-saldos dt { font-weight: 400; font-size: .78rem; color: #6c757d; }
    .lanc-saldos dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    .lanc-saldos dd.negativo { color: #c0392b; }
    .lanc-tipo .btn { min-width: 9.5rem; }
    /* !important: o tema pinta o botão em foco/ativo do btn-outline com a cor primária */
    .lanc-tipo .btn.active[data-tipo="C"] { background: #1e7e34 !important; border-color: #1e7e34 !important; color: #fff !important; }
    .lanc-tipo .btn.active[data-tipo="D"] { background: #c0392b !important; border-color: #c0392b !important; color: #fff !important; }
    .lanc-tipo.is-invalid .btn { border-color: #dc3545; }
    @media (max-width: 575.98px) { .lanc-saldos { grid-template-columns: repeat(2, minmax(0, 1fr)); } .lanc-depois { grid-column: 1 / -1; } .lanc-tipo, .lanc-tipo .btn { width: 100%; min-width: 0; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Novo lançamento em conta</h1>
                <p>Lança uma entrada (crédito) ou saída (débito) direto numa conta movimento, com o saldo da conta acertado. Para caixa/balcão, use o Resumo de caixa.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-novo-lancamento-em-conta', 'o novo lançamento em conta') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-lancamento" novalidate onsubmit="return false" data-ver-conciliacao="<?= !empty($verConciliacao) ? '1' : '0' ?>">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Conta</h2></div>
                <div class="card-body">
                    <div class="row align-items-end">
                        <div class="col-12 col-lg-5">
                            <?= $busca('conta', 'Conta movimento', 'Escolha a conta…', true) ?>
                        </div>
                        <div class="col-12 col-lg-7">
                            <dl class="lanc-saldos mb-3" id="conta_saldos" hidden>
                                <div><dt>Saldo do sistema</dt><dd id="saldo_sistema"></dd></div>
                                <div><dt>Saldo conciliado</dt><dd id="saldo_conciliado"></dd></div>
                                <div class="lanc-depois"><dt>Depois do lançamento</dt><dd id="saldo_depois"></dd></div>
                            </dl>
                        </div>
                    </div>
                    <p class="ajuda mb-0">Aparecem as contas ativas que não são caixa, das empresas e contas liberadas para você.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-xl-4">
                            <div class="form-group">
                                <span class="d-block mb-2 font-weight-bold obrigatorio" id="rotulo_tipo">Tipo</span>
                                <div class="btn-group lanc-tipo" role="radiogroup" aria-labelledby="rotulo_tipo" id="tipo">
                                    <button type="button" class="btn btn-outline-secondary" data-tipo="C" role="radio" aria-checked="false"><i class="fas fa-arrow-down mr-1"></i>Crédito (entrada)</button>
                                    <button type="button" class="btn btn-outline-secondary" data-tipo="D" role="radio" aria-checked="false"><i class="fas fa-arrow-up mr-1"></i>Débito (saída)</button>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data do lançamento</label>
                                <input type="date" id="data" class="form-control">
                                <div class="ajuda" id="ajuda_data" hidden><i class="fas fa-lock mr-1"></i>Só hoje: lançar em outra data pede a permissão 120.11.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="competencia" class="obrigatorio">Competência</label>
                                <input type="month" id="competencia" class="form-control">
                                <div class="ajuda">Acompanha a data; mude se o lançamento for de outro mês.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('plano', 'Plano financeiro', 'Escolha…', true) ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('centro', 'Centro de custo', 'Opcional') ?>
                        </div>
                        <div class="col-12 col-md-6" data-projetos hidden>
                            <?= $busca('projeto', 'Projeto', 'Opcional') ?>
                        </div>
                        <div class="col-12 col-md-6" data-projetos hidden>
                            <?= $busca('atividade', 'Atividade do projeto', 'Opcional') ?>
                        </div>
                        <div class="col-12 col-xl-8">
                            <div class="form-group">
                                <div class="d-flex align-items-end justify-content-between">
                                    <label for="historico">Histórico</label>
                                    <button type="button" class="btn btn-link btn-sm p-0 mb-1" id="btn_historico"><i class="fas fa-list mr-1"></i>Históricos padrão</button>
                                </div>
                                <textarea id="historico" class="form-control" rows="2" maxlength="250"></textarea>
                                <div class="ajuda">Em branco, vai o nome do plano financeiro.</div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-4">
                            <div class="form-group pt-xl-4">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="conciliar">
                                    <label class="custom-control-label" for="conciliar">Já conciliado</label>
                                </div>
                                <div class="ajuda" id="ajuda_conciliar">Nasce conciliado na data do lançamento e o saldo conciliado da conta muda junto.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_feitos" hidden>
                <div class="card-header"><h2 class="card-title">Lançamentos feitos agora</h2></div>
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-0">
                            <thead><tr><th>Conta</th><th>Histórico</th><th class="text-right">Valor</th><th>Data</th><th class="text-right" aria-label="Ações"></th></tr></thead>
                            <tbody id="lista_feitos"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_limpar" class="btn btn-outline-secondary">Limpar</button>
                <button type="button" id="btn_gravar" class="btn btn-primary"><i class="fas fa-check mr-1"></i> Gravar lançamento</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
