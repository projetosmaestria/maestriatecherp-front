<?php /* Recursos (recursos): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="nome" class="obrigatorio">Nome</label>
                    <input type="text" class="form-control" id="nome" maxlength="100" autocomplete="off" placeholder="Ex.: Solda MIG" <?= $bloqueio ?>>
                    <div class="ajuda">Nome usado nas etapas dos roteiros. Não pode repetir.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="calendario">Horário de trabalho</label>
                    <select id="calendario" class="form-control" <?= $bloqueio ?>><option value="">Sem horário de trabalho</option></select>
                    <div class="ajuda">Opcional. Só os horários ativos aparecem para escolha (PPCP &gt; Cadastros &gt; Horários de trabalho).</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="tipo" class="obrigatorio">Tipo</label>
                    <select id="tipo" class="form-control" <?= $bloqueio ?>>
                        <option value="M">Máquina</option>
                        <option value="O">Operador</option>
                    </select>
                    <div class="ajuda">O recurso é uma máquina ou uma pessoa (operador).</div>
                </div>
            </div>
            <div class="col-12 col-md-8">
                <?= $busca('cod_tipo', 'Máquina', true, 'Trocar o tipo limpa este campo.') ?>
            </div>
        </div>
    </div>
</div>
