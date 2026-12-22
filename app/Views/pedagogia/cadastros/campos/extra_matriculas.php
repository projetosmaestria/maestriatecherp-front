<?php
/* Matrículas em atividades extra classe (pedagogico.extra_classe_matricula): campos do formulário de
 * app/Views/pedagogia/cadastros/form.php. Buscas compartilhadas (helpers/buscas/atividade_extra.js e cliente.js); regras
 * em public/dist/js/pedagogia/cadastros/extra_matricula.js; a API confere tudo de novo (422 com a lista). */
?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Dados da matrícula</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="atividade_texto" class="obrigatorio">Atividade</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="atividade_texto" readonly placeholder="Clique para buscar a atividade" <?= $bloqueio ?>>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_atividade" title="Buscar atividade" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                        </div>
                    </div>
                    <div class="ajuda">Atividades ativas e não concluídas.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="pessoa_texto" class="obrigatorio">Aluno</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="pessoa_texto" readonly placeholder="Clique para buscar o aluno" <?= $bloqueio ?>>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_pessoa" title="Buscar aluno" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                        </div>
                    </div>
                    <div class="ajuda">Qualquer pessoa do cadastro de clientes, mesmo sem contrato.</div>
                </div>
            </div>
        </div>
        <div id="info_atividade" class="mb-3"></div>
        <div class="form-group">
            <label for="obs">Observações</label>
            <textarea id="obs" class="form-control" rows="3" maxlength="5000" <?= $bloqueio ?>></textarea>
        </div>
    </div>
</div>
