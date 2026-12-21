<?php /* Sub-pacotes (pedagogico.pacote_sub): campos do formulário de app/Views/pedagogia/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="pacote" class="obrigatorio">Pacote</label>
                    <select id="pacote" class="form-control" <?= $bloqueio ?>><option value="">Escolha o pacote</option></select>
                    <div class="ajuda">Pacote ao qual o sub-pacote pertence. Depois que o sub-pacote é usado em cursos ou turmas, o pacote não pode ser trocado.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Módulo 1 - Sistema e textos" <?= $bloqueio ?>>
                    <div class="ajuda">Não pode repetir a de outro sub-pacote do mesmo pacote.</div>
                </div>
            </div>
        </div>
    </div>
</div>
