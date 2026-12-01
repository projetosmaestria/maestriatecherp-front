<?php /* Operadores (operadores): campos do formulário de app/Views/ppcp/cadastros/form.php (a situação fica no cabeçalho) */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <?= $busca('operador', 'Colaborador', false, 'Usuário do sistema que trabalha como este operador (opcional).') ?>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="150" autocomplete="off" placeholder="Ex.: Montador (turno da manhã)" <?= $bloqueio ?>>
                    <div class="ajuda">Nome do operador nos recursos e no apontamento. Vazio: usa o nome do colaborador escolhido.</div>
                </div>
            </div>
        </div>
    </div>
</div>
