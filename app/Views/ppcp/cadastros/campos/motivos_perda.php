<?php /* Motivos de perda (motivo_perda): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <label for="descricao" class="obrigatorio">Descrição</label>
            <input type="text" class="form-control" id="descricao" maxlength="255" autocomplete="off" placeholder="Ex.: Corte fora de medida" <?= $bloqueio ?>>
            <div class="ajuda">Aparece na lista de motivos ao informar uma perda no apontamento. Não pode repetir.</div>
        </div>
    </div>
</div>
