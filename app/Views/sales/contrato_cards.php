<?php
/*
 * Cards do contrato no formulário único de vendas (sales/budget com tipo 4): Cliente e financeiro, Vigência e cobrança e
 * o recolhível Representante e testemunhas. Os dados vêm de GET /pedidos_venda/:id (bloco "contrato"); a gravação
 * leva os campos por window.camposContrato() (public/dist/js/general/sales/contrato_form.js). Na visualização os
 * campos ficam bloqueados pelo fieldset do formulário.
 */
$k = isset($registro) && !empty($registro->contrato) ? $registro->contrato : (object) [];
$v = fn($campo) => esc($k->$campo ?? '');
$periodos = ['M' => 'Mensal', 'Q' => 'Quinzenal', 'B' => 'Bimestral', 'T' => 'Trimestral', 'S' => 'Semestral', 'A' => 'Anual'];
$periodo = $k->periodicidade ?? 'M';
?>
<?php if (!empty($k->somente_consulta)): ?>
    <div class="alert alert-warning"><i class="fas fa-lock mr-1"></i><?= esc($k->somente_consulta) ?></div>
<?php endif ?>

<!-- Cliente e financeiro -->
<div class="card" id="secao_contrato_partes">
    <div class="card-header"><h2 class="card-title">Cliente e financeiro</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="contrato_cliente_financeiro_texto">Cliente financeiro</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="contrato_cliente_financeiro_texto" readonly placeholder="O mesmo cliente"
                            value="<?= !empty($k->cliente_financeiro_codigo) ? esc($k->cliente_financeiro_codigo . ' - ' . ($k->cliente_financeiro_nome ?? '')) : '' ?>">
                        <input type="hidden" id="contrato_cliente_financeiro" value="<?= $v('cliente_financeiro_codigo') ?>">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca-contrato="cliente_financeiro" title="Escolher o cliente financeiro"><i class="fas fa-search"></i></button></div>
                    </div>
                    <small class="ajuda">Quem paga o contrato, quando não é o próprio cliente. Os títulos saem em nome dele.</small>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="contrato_responsavel_texto">Responsável financeiro</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="contrato_responsavel_texto" readonly placeholder="Nenhum"
                            value="<?= !empty($k->responsavel_codigo) ? esc($k->responsavel_codigo . ' - ' . ($k->responsavel_nome ?? '')) : '' ?>">
                        <input type="hidden" id="contrato_responsavel" value="<?= $v('responsavel_codigo') ?>">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca-contrato="responsavel" title="Escolher o responsável financeiro"><i class="fas fa-search"></i></button></div>
                    </div>
                    <small class="ajuda">Cliente que responde pelo pagamento (vai em cada título a receber).</small>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Vigência e cobrança -->
<div class="card" id="secao_contrato_vigencia">
    <div class="card-header"><h2 class="card-title">Vigência e cobrança</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-6 col-md-3">
                <div class="form-group"><label class="obrigatorio" for="contrato_inicio">Início da vigência</label><input type="date" class="form-control" id="contrato_inicio" value="<?= $v('inicio_vigencia') ?>"></div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group"><label class="obrigatorio" for="contrato_fim">Fim da vigência</label><input type="date" class="form-control" id="contrato_fim" value="<?= $v('fim_vigencia') ?>"></div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label class="obrigatorio" for="contrato_periodicidade">Periodicidade</label>
                    <select class="form-control" id="contrato_periodicidade">
                        <?php foreach ($periodos as $valor => $nome): ?><option value="<?= $valor ?>" <?= $valor === $periodo ? 'selected' : '' ?>><?= $nome ?></option><?php endforeach ?>
                    </select>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group"><label class="obrigatorio" for="contrato_dia">Dia de vencimento</label><input type="number" min="1" max="31" class="form-control" id="contrato_dia" value="<?= $v('dia_vencimento') ?>"></div>
            </div>
            <div class="col-6 col-md-3 <?= $periodo === 'Q' ? '' : 'd-none' ?>" id="grupo_contrato_dia2">
                <div class="form-group">
                    <label class="obrigatorio" for="contrato_dia2">2º dia (quinzenal)</label>
                    <input type="number" min="1" max="31" class="form-control" id="contrato_dia2" value="<?= $v('dia_vencimento_2') ?>">
                    <small class="ajuda">O outro dia de vencimento do mês. Sugestão: o dia de vencimento + 15.</small>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="contrato_dia_limite">Dia limite</label>
                    <input type="number" min="1" max="30" class="form-control" id="contrato_dia_limite" value="<?= $v('dia_limite') ?>">
                    <small class="ajuda">Dia do mês para o cálculo da parcela proporcional.</small>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group"><label for="contrato_desconto">Desconto até o vencimento</label><input class="form-control decimalMoeda" inputmode="decimal" id="contrato_desconto" value="<?= isset($k->desconto_vencimento) ? number_format((float) $k->desconto_vencimento, 2, ',', '.') : '' ?>"></div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group"><label for="contrato_fechamento">Data de fechamento</label><input type="date" class="form-control" id="contrato_fechamento" value="<?= $v('data_fechamento') ?>"></div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label class="obrigatorio" for="contrato_tipo_receb">Tipo de recebimento</label>
                    <?php $tipoParcela = isset($venda->parcelas[0]) ? $venda->parcelas[0]->tipo_receb : null; ?>
                    <select class="form-control" id="contrato_tipo_receb"><option value="">Escolha</option><?php if ($tipoParcela && $tipoParcela->codigo): ?><option value="<?= esc($tipoParcela->codigo) ?>" selected><?= esc($tipoParcela->nome) ?></option><?php endif ?></select>
                    <small class="ajuda">Vai para todas as parcelas geradas.</small>
                </div>
            </div>
            <div class="col-12 col-md-6 d-flex align-items-end">
                <div class="form-group w-100">
                    <button type="button" class="btn btn-outline-primary btn-block" id="btnGerarParcelasContrato"><i class="fas fa-calendar-alt mr-1"></i>Gerar parcelas</button>
                    <small class="campo-alerta d-block" id="contrato_parcelas_aviso" aria-live="polite"></small>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="secoes-recolhiveis">
    <div class="card">
        <div class="card-header">
            <a data-toggle="collapse" href="#collapseContratoPartes" role="button" aria-expanded="false" aria-controls="collapseContratoPartes">
                Representante e testemunhas <i class="fas fa-angle-down"></i>
            </a>
        </div>
        <div id="collapseContratoPartes" class="collapse">
            <div class="card-body pb-1">
                <?php foreach ([['represent_legal', 'cpf_repres', 'rg_repres', 'Representante legal'], ['testemunha_1', 'cpf_test_1', 'rg_test_1', 'Testemunha 1'], ['testemunha_2', 'cpf_test_2', 'rg_test_2', 'Testemunha 2']] as [$nome, $cpf, $rg, $rotulo]): ?>
                    <div class="row">
                        <div class="col-12 col-md-6"><div class="form-group"><label for="contrato_<?= $nome ?>"><?= $rotulo ?></label><input class="form-control" maxlength="100" id="contrato_<?= $nome ?>" value="<?= $v($nome) ?>"></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="contrato_<?= $cpf ?>">CPF</label><input class="form-control" maxlength="20" id="contrato_<?= $cpf ?>" value="<?= $v($cpf) ?>"></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="contrato_<?= $rg ?>">RG</label><input class="form-control" maxlength="20" id="contrato_<?= $rg ?>" value="<?= $v($rg) ?>"></div></div>
                    </div>
                <?php endforeach ?>
            </div>
        </div>
    </div>
</div>
