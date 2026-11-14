<?php
/*
 * Campo "Código no ProJuris" (aba ProJuris do desktop) dos cadastros. Fica oculto até public/dist/js/helpers/projuris_campo.js
 * confirmar que alguma empresa liberada ao usuário tem a integração com o ProJuris ligada.
 * Usa $method da tela (create, edit, view).
 */
$projurisLeitura = ($method ?? 'view') == 'view';
?>
<div class="card" id="card_projuris" hidden>
    <div class="card-header"><h2 class="card-title">ProJuris</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="projuris_id">Código no ProJuris</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="projuris_id" name="projuris_id" maxlength="20" autocomplete="off" <?= $projurisLeitura ? 'disabled' : '' ?>>
                        <?php if (!$projurisLeitura): ?>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="projuris_buscar" title="Buscar no ProJuris" aria-label="Buscar no ProJuris"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="projuris_limpar" title="Limpar" aria-label="Limpar o código no ProJuris"><i class="fas fa-times"></i></button>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="ajuda" id="projuris_nome" style="min-height: 1.3em"></div>
                    <div class="ajuda" id="projuris_ajuda"></div>
                </div>
            </div>
        </div>
    </div>
</div>
