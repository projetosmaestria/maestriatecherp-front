<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Inclusão e alteração da antecipação de cartões (AntecipaCartoes.pas do desktop): conta e cartão, recebíveis em
 * aberto com os filtros do desktop (lançamento, crédito e valor), os valores calculados na hora, o pagamento das
 * tarifas/juros (com os juros de antecipação desmembrados, se quiser) e o histórico. Dados e gravação pela API
 * (/antecipacao_cartao); os campos de busca e as listas são montados pelo form.js.
 */
?>
<style>
    .antec-valores { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
    .antec-valores > div { border: 1px solid #e3e6ea; border-radius: 6px; padding: .45rem .6rem; background: #fafbfc; }
    .antec-valores small { display: block; color: #6c757d; font-size: .75rem; }
    .antec-valores b { font-variant-numeric: tabular-nums; font-size: 1.05rem; }
    .antec-valores .antec-recebido { background: #fff; border-color: #3d5170; }
    .antec-valores .antec-recebido input { font-weight: 600; font-size: 1.05rem; }
    .antec-recebiveis { max-height: 420px; overflow: auto; }
    .antec-recebiveis thead th { position: sticky; top: 0; background: #fff; z-index: 1; }
    .antec-recebiveis tr.marcado td { background: #eaf1fb; }
    .antec-filtros .form-group { margin-bottom: .5rem; }
    #card_desmembramento { border-left: 3px solid #3d5170; }
    @media (max-width: 991.98px) { .antec-valores { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 575.98px) { .antec-valores { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Escolha a conta e o cartão, marque os recebíveis que o banco adiantou e informe o valor recebido. O crédito e os juros só entram na conta ao efetuar.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-antecipacao-de-cartoes', 'a antecipação de cartões') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('157.03', 'data-aviso-efetuar') ?>>
    <div class="container-fluid">
        <form id="form-antecipacao" novalidate onsubmit="return false" data-codigo="<?= (int) $codigo ?>">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Conta e cartão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="conta" class="obrigatorio">Conta</label>
                                <select id="conta" class="form-control"><option value="">Escolha a conta</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="cartao" class="obrigatorio">Cartão</label>
                                <select id="cartao" class="form-control" disabled><option value="">Escolha a conta primeiro</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="data_antecipacao" class="obrigatorio">Data da antecipação</label>
                                <input type="date" id="data_antecipacao" class="form-control">
                                <div class="ajuda">O crédito e os juros entram com esta data.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex justify-content-between align-items-center flex-wrap" style="gap:.5rem">
                    <h2 class="card-title mb-0">Recebíveis em aberto</h2>
                    <span class="small text-muted" id="resumo_selecao">Nenhum recebível marcado</span>
                </div>
                <div class="card-body pb-0">
                    <div class="row antec-filtros align-items-end">
                        <div class="col-6 col-md-2"><div class="form-group"><label for="lancamento_inicial">Lançamento de</label><input type="date" id="lancamento_inicial" class="form-control form-control-sm"></div></div>
                        <div class="col-6 col-md-2"><div class="form-group"><label for="lancamento_final">até</label><input type="date" id="lancamento_final" class="form-control form-control-sm"></div></div>
                        <div class="col-6 col-md-2"><div class="form-group"><label for="credito_inicial">Crédito de</label><input type="date" id="credito_inicial" class="form-control form-control-sm"></div></div>
                        <div class="col-6 col-md-2"><div class="form-group"><label for="credito_final">até</label><input type="date" id="credito_final" class="form-control form-control-sm"></div></div>
                        <div class="col-6 col-md-1"><div class="form-group"><label for="valor_inicial">Bruto de</label><input type="text" id="valor_inicial" class="form-control form-control-sm text-right" inputmode="decimal" placeholder="0,00"></div></div>
                        <div class="col-6 col-md-1"><div class="form-group"><label for="valor_final">até</label><input type="text" id="valor_final" class="form-control form-control-sm text-right" inputmode="decimal" placeholder="0,00"></div></div>
                        <div class="col-12 col-md-2"><div class="form-group"><button type="button" id="btn_filtrar" class="btn btn-sm btn-outline-primary w-100" disabled><i class="fas fa-filter mr-1"></i>Filtrar</button></div></div>
                    </div>
                    <p class="ajuda mb-2">Os marcados continuam marcados ao filtrar. Aparecem só os recebíveis da conta e do cartão ainda não conciliados e sem outra antecipação.</p>
                </div>
                <div class="card-body p-0">
                    <div class="antec-recebiveis table-responsive">
                        <table class="table table-sm grid-padrao mb-0">
                            <thead>
                                <tr>
                                    <th class="text-center" style="width:2.5rem"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos os recebíveis da lista" disabled></th>
                                    <th>Cód.</th>
                                    <th>Cliente / NSU</th>
                                    <th>Lançamento</th>
                                    <th>Crédito</th>
                                    <th class="text-right">Bruto</th>
                                    <th class="text-right">Taxa</th>
                                    <th class="text-right">Líquido</th>
                                </tr>
                            </thead>
                            <tbody id="lista_recebiveis">
                                <tr><td colspan="8" class="text-muted text-center py-3">Escolha a conta e o cartão para ver os recebíveis.</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Valores</h2></div>
                <div class="card-body">
                    <div class="antec-valores">
                        <div><small>Bruto dos recebíveis</small><b id="v_bruto">R$ 0,00</b></div>
                        <div><small>Taxas do cartão</small><b id="v_taxas" class="text-danger">R$ 0,00</b></div>
                        <div><small>Líquido dos recebíveis</small><b id="v_liquido">R$ 0,00</b></div>
                        <div class="antec-recebido">
                            <label for="recebido" class="obrigatorio mb-0"><small class="d-inline">Valor recebido</small></label>
                            <input type="text" id="recebido" class="form-control form-control-sm text-right" inputmode="decimal" placeholder="0,00" autocomplete="off">
                        </div>
                        <div><small>Juros de antecipação</small><b id="v_juros_antecipacao" class="text-danger">R$ 0,00</b></div>
                        <div><small>Tarifa/juros totais</small><b id="v_total_juros" class="text-danger">R$ 0,00</b></div>
                    </div>
                    <p class="ajuda mb-0 mt-2">Valor recebido: o que o banco creditou. Tarifa/juros totais = bruto − recebido (vira o pagamento das tarifas ao efetuar); juros de antecipação = líquido − recebido.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamentos ao efetuar</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6" id="campo_plano_dinheiro"></div>
                        <div class="col-12 col-md-6" id="campo_centro"></div>
                    </div>
                    <h3 class="h6 mt-2 mb-2">Pagamento das tarifas/juros</h3>
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="empresa" class="obrigatorio">Empresa do título</label>
                                <select id="empresa" class="form-control"><option value="">Escolha</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3" id="campo_fornecedor"></div>
                        <div class="col-12 col-md-6 col-xl-3" id="campo_tipo_pagamento"></div>
                        <div class="col-12 col-md-6 col-xl-3" id="campo_plano_tarifa"></div>
                    </div>
                    <div class="form-group">
                        <div class="custom-control custom-switch">
                            <input type="checkbox" class="custom-control-input" id="desmembrar">
                            <label class="custom-control-label" for="desmembrar">Desmembrar os juros de antecipação num pagamento separado</label>
                        </div>
                        <div class="ajuda">Ligado: as taxas do cartão vão no pagamento acima e os juros de antecipação (líquido − recebido) num segundo pagamento.</div>
                    </div>
                    <div class="border rounded p-2 mb-3" id="card_desmembramento" hidden>
                        <h3 class="h6 mb-2">Pagamento dos juros de antecipação</h3>
                        <div class="row">
                            <div class="col-12 col-md-6 col-xl-3">
                                <div class="form-group">
                                    <label for="d_empresa" class="obrigatorio">Empresa do título</label>
                                    <select id="d_empresa" class="form-control"><option value="">Escolha</option></select>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-xl-3" id="campo_d_fornecedor"></div>
                            <div class="col-12 col-md-6 col-xl-3" id="campo_d_tipo_pagamento"></div>
                            <div class="col-12 col-md-6 col-xl-3" id="campo_d_plano"></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Histórico</h2></div>
                <div class="card-body">
                    <textarea id="observacao" class="form-control" rows="2" maxlength="500" placeholder="Observação (opcional)"></textarea>
                    <div class="ajuda">Vai depois de "Antecipação do cartão: &lt;cartão&gt; com data final: &lt;último crédito&gt;.", como no desktop.</div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('financial/card_advances') ?>" class="btn btn-outline-secondary">Voltar</a>
                <button type="button" id="btn_gravar" class="btn btn-primary"><i class="fas fa-check mr-1"></i> Gravar antecipação</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
