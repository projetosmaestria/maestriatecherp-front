<?php
/**
 * Card "Quando começa a valer" das telas de regra de imposto (criar e alterar). Ligado por iniciarRegraImposto() de
 * public/dist/js/helpers/regra_imposto.js; o botão "Simular" (#btn_simular_regra) fica na barra de ações da tela.
 */
?>
<div class="card" id="card_vigencia_regra">
    <div class="card-header"><h2 class="card-title">Quando começa a valer</h2></div>
    <div class="card-body">
        <div class="row align-items-end">
            <div class="col-12 col-md-4 col-xl-3">
                <div class="form-group mb-md-0">
                    <label for="vigencia_inicio">Data de início</label>
                    <input type="date" id="vigencia_inicio" class="form-control">
                </div>
            </div>
            <div class="col-12 col-md-8 col-xl-9">
                <p class="ajuda mb-1" id="ajuda_vigencia"></p>
                <p class="ajuda mb-0" id="ajuda_alcance"></p>
            </div>
        </div>
    </div>
</div>
