<?php
/*
 * Cartão "BB Pay" do Tipo de Pag./Receb. (aba BBpay do CadTipoRecebimento do desktop). Só aparece com o BB Pay ligado em
 * alguma empresa liberada (public/dist/js/financial/receipt_type/form/bbpay.js).
 */
?>
<div class="card" id="card_bbpay" hidden>
    <div class="card-header"><h2 class="card-title">BB Pay</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="bb_ativo" <?= $bloqueio ?>>
                <label class="custom-control-label font-weight-bold" for="bb_ativo">Gerar link pelo BB Pay</label>
            </div>
            <div class="ajuda">Os títulos deste tipo podem ser cobrados por um link do Banco do Brasil. Se o tipo do título não tiver o BB Pay, vale o tipo da mesma empresa que tiver.</div>
        </div>
        <div id="bb_campos" class="d-none">
            <label class="obrigatorio">Formas de pagamento</label>
            <div class="d-flex flex-wrap mb-3" style="gap:.5rem 1.25rem">
                <?php foreach (['pix' => 'PIX', 'boleto' => 'Boleto'] as $forma => $nome): ?>
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="bb_<?= $forma ?>" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="bb_<?= $forma ?>"><?= $nome ?></label>
                    </div>
                <?php endforeach ?>
            </div>
            <div class="row">
                <div class="col-12 col-md-4">
                    <div class="form-group">
                        <label for="bb_convenio" class="obrigatorio">Número do convênio</label>
                        <input type="text" class="form-control text-right" id="bb_convenio" inputmode="numeric" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                        <div class="ajuda">Convênio do BB Pay fornecido pelo banco.</div>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="form-group">
                        <label for="bb_validade" class="obrigatorio">Validade do link</label>
                        <input type="number" class="form-control text-right" id="bb_validade" min="1" max="9999" step="1" <?= $bloqueio ?>>
                    </div>
                </div>
                <div class="col-6 col-md-4">
                    <div class="form-group">
                        <label for="bb_unidade">Contada em</label>
                        <select id="bb_unidade" class="form-control" data-segmentos <?= $bloqueio ?>>
                            <option value="DIA">Dias</option>
                            <option value="MINUTO">Minutos</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="row">
                <div class="col-12 col-md-6"><?= $busca('conta_bbpay', 'Conta que recebe o pagamento', true) ?></div>
            </div>
            <p class="ajuda">A baixa do título lança o pagamento nesta conta. Ela não pode ser do tipo Caixa.</p>
        </div>
    </div>
</div>
