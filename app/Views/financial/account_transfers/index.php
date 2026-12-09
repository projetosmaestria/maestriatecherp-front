<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Transferência entre contas ("Efetuar transferência de valores" do desktop, FINANCEIRO/TRANSFERENCIAS.pas).
 * Página única: as duas contas com os saldos, os dados da transferência e as transferências feitas nesta visita
 * (com o recibo). Dados e gravação pela API (/transferencia_contas); o recibo em PDF por financial/account_transfers/recibo.
 */
$conta = fn(string $p, string $titulo, string $icone) => '
    <div class="col-12 col-lg">
        <div class="transf-conta" id="painel_' . $p . '">
            <div class="form-group mb-2">
                <label for="' . $p . '_texto" class="obrigatorio"><i class="fas ' . $icone . ' mr-1 text-muted"></i>' . $titulo . '</label>
                <div class="input-group">
                    <input type="hidden" id="' . $p . '">
                    <input type="text" id="' . $p . '_texto" class="form-control" readonly placeholder="Escolha a conta…">
                    <div class="input-group-append">
                        <button type="button" class="btn btn-outline-secondary" data-buscar-conta="' . $p . '" aria-label="Buscar ' . mb_strtolower($titulo) . '"><i class="fas fa-search"></i></button>
                    </div>
                </div>
            </div>
            <dl class="transf-saldos mb-0" id="' . $p . '_saldos" hidden>
                <div><dt>Saldo do sistema</dt><dd id="' . $p . '_saldo_sistema"></dd></div>
                <div><dt>Saldo conciliado</dt><dd id="' . $p . '_saldo_conciliado"></dd></div>
                <div class="transf-depois"><dt>Depois da transferência</dt><dd id="' . $p . '_saldo_depois"></dd></div>
            </dl>
        </div>
    </div>';
?>
<style>
    .transf-conta { border: 1px solid #e3e8ee; border-radius: 10px; padding: 12px 14px; height: 100%; }
    .transf-saldos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .transf-saldos dt { font-weight: 400; font-size: .78rem; color: #6c757d; }
    .transf-saldos dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    .transf-saldos dd.negativo { color: #c0392b; }
    .transf-seta { display: flex; align-items: center; justify-content: center; padding: 8px 0; }
    @media (max-width: 991.98px) { .transf-seta .fa-arrow-right { transform: rotate(90deg); } }
    @media (max-width: 575.98px) { .transf-saldos { grid-template-columns: repeat(2, minmax(0, 1fr)); } .transf-depois { grid-column: 1 / -1; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Transferência entre contas</h1>
                <p>Tira um valor de uma conta movimento e põe em outra, com os saldos das duas acertados. Para caixa/balcão, use as transferências do Resumo de caixa.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-transferencia-entre-contas', 'a transferência entre contas') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-transferencia" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title mr-auto">Contas</h2>
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_inverter" title="Trocar origem e destino"><i class="fas fa-exchange-alt mr-1"></i>Inverter</button>
                </div>
                <div class="card-body">
                    <div class="row no-gutters align-items-stretch">
                        <?= $conta('origem', 'Conta de origem (sai o valor)', 'fa-sign-out-alt') ?>
                        <div class="col-12 col-lg-auto transf-seta px-lg-3" aria-hidden="true"><i class="fas fa-arrow-right fa-lg text-muted"></i></div>
                        <?= $conta('destino', 'Conta de destino (entra o valor)', 'fa-sign-in-alt') ?>
                    </div>
                    <p class="ajuda mb-0 mt-2">Aparecem as contas ativas que não são caixa, das empresas e contas liberadas para você.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Transferência</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data da transferência</label>
                                <input type="date" id="data" class="form-control">
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="plano_texto" class="obrigatorio">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="hidden" id="plano">
                                    <input type="text" id="plano_texto" class="form-control" readonly placeholder="Escolha…">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_plano" aria-label="Buscar plano financeiro"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda" id="ajuda_plano">Só planos operacionais. O padrão vem do parâmetro de transferências.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="centro_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="hidden" id="centro">
                                    <input type="text" id="centro_texto" class="form-control" readonly placeholder="Opcional">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_centro" aria-label="Buscar centro de custo"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <div class="form-group">
                                <div class="d-flex align-items-end justify-content-between">
                                    <label for="historico">Histórico</label>
                                    <button type="button" class="btn btn-link btn-sm p-0 mb-1" id="btn_historico"><i class="fas fa-list mr-1"></i>Históricos padrão</button>
                                </div>
                                <textarea id="historico" class="form-control" rows="2" maxlength="250"></textarea>
                                <div class="ajuda">Vai nos dois lançamentos. Em branco, cada lançamento diz para qual conta foi ou de qual conta veio o valor.</div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-4">
                            <div class="form-group pt-xl-4">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="conciliar">
                                    <label class="custom-control-label" for="conciliar">Já conciliado</label>
                                </div>
                                <div class="ajuda">Os dois lançamentos nascem conciliados na data da transferência e o saldo conciliado das contas muda junto.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_feitas" hidden>
                <div class="card-header"><h2 class="card-title">Transferências feitas agora</h2></div>
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-0">
                            <thead><tr><th>Origem → destino</th><th class="text-right">Valor</th><th>Data</th><th class="text-right" aria-label="Recibo"></th></tr></thead>
                            <tbody id="lista_feitas"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_limpar" class="btn btn-outline-secondary">Limpar</button>
                <button type="button" id="btn_transferir" class="btn btn-primary"><i class="fas fa-exchange-alt mr-1"></i> Transferir</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
