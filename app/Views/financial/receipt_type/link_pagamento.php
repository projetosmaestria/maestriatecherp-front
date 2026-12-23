<?php
/*
 * Cartão "Link de pagamento" do Tipo de Pag./Receb. (aba MaestriaTech Pagamentos do CadTipo do desktop). Só aparece com o MaestriaTech
 * Pagamentos ligado em alguma empresa liberada (public/dist/js/financial/receipt_type/form/link_pagamento.js).
 */
?>
<div class="card" id="card_link_pagamento" hidden>
    <div class="card-header"><h2 class="card-title">Link de pagamento</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="lk_ativo" <?= $bloqueio ?>>
                <label class="custom-control-label font-weight-bold" for="lk_ativo">Gerar link pelo MaestriaTech Pagamentos</label>
            </div>
            <div class="ajuda">Os títulos deste tipo podem ser cobrados por um link. Se o tipo do título não tiver o link, vale o tipo da mesma empresa que tiver.</div>
        </div>
        <div id="lk_campos" class="d-none">
            <label class="obrigatorio">Formas de pagamento</label>
            <div class="d-flex flex-wrap mb-3" style="gap:.5rem 1.25rem" id="lk_formas">
                <?php foreach (['pix' => 'PIX', 'boleto' => 'Boleto', 'debito' => 'Cartão de débito', 'credito' => 'Cartão de crédito'] as $forma => $nome): ?>
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input lk-forma" id="lk_<?= $forma ?>" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="lk_<?= $forma ?>"><?= $nome ?></label>
                    </div>
                <?php endforeach ?>
            </div>
            <div class="row">
                <div class="col-6 col-md-3">
                    <div class="form-group">
                        <label for="lk_validade" class="obrigatorio">Validade do link</label>
                        <input type="number" class="form-control text-right" id="lk_validade" min="1" max="9999" step="1" <?= $bloqueio ?>>
                    </div>
                </div>
                <div class="col-6 col-md-3">
                    <div class="form-group">
                        <label for="lk_unidade">Contada em</label>
                        <select id="lk_unidade" class="form-control" data-segmentos <?= $bloqueio ?>>
                            <option value="DIA">Dias</option>
                            <option value="MINUTO">Minutos</option>
                        </select>
                    </div>
                </div>
                <div class="col-6 col-md-3" id="lk_grupo_parcelas">
                    <div class="form-group">
                        <label for="lk_parcelas" class="obrigatorio">Parcelas no crédito, até</label>
                        <input type="number" class="form-control text-right" id="lk_parcelas" min="1" max="99" step="1" <?= $bloqueio ?>>
                    </div>
                </div>
            </div>
            <div class="row">
                <div class="col-12 col-md-6" id="lk_grupo_conta_cartao">
                    <?= $busca('conta_link_cartao', 'Conta que recebe o cartão', true) ?>
                </div>
                <div class="col-12 col-md-6" id="lk_grupo_conta_pix">
                    <?= $busca('conta_link_pix', 'Conta que recebe o PIX e o boleto', true) ?>
                </div>
            </div>
            <p class="ajuda">Estas contas não podem ser do tipo Caixa. A baixa do título lança o pagamento na conta movimento deste tipo de recebimento.</p>
        </div>
    </div>
</div>
