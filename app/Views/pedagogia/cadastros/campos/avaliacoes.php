<?php
/* Avaliações (pedagogico.avaliacoes e avaliacoes_notas): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * Turma, disciplina e tipo vêm de GET /avaliacao/opcoes e os alunos de GET /avaliacao/alunos; regras em
 * public/dist/js/pedagogia/cadastros/avaliacao.js. Turma, disciplina e tipo não mudam depois de lançada. */
?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Avaliação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="turma" class="obrigatorio">Turma</label>
                    <select id="turma" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda" id="ajuda_turma">Os alunos ativos da turma aparecem nas notas. Só as turmas das empresas liberadas para você.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="disciplina" class="obrigatorio">Disciplina</label>
                    <select id="disciplina" class="form-control" <?= $bloqueio ?>><option value="">Escolha a turma primeiro</option></select>
                    <div class="ajuda">Só as disciplinas do curso da turma.</div>
                </div>
            </div>
            <div class="col-12 col-sm-6 col-md-4">
                <div class="form-group">
                    <label for="tipo" class="obrigatorio">Tipo de avaliação</label>
                    <select id="tipo" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">Cada tipo uma vez por disciplina na turma. Os tipos são os status marcados como "tipo de avaliação" em Vendas &gt; Status.</div>
                </div>
            </div>
            <div class="col-6 col-md-2">
                <div class="form-group">
                    <label for="peso" class="obrigatorio">Peso</label>
                    <input type="text" inputmode="decimal" class="form-control" id="peso" maxlength="5" autocomplete="off" placeholder="Ex.: 4" <?= $bloqueio ?>>
                    <div class="ajuda" id="ajuda_peso">De 0,1 a 10.</div>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="data" class="obrigatorio">Data</label>
                    <input type="date" class="form-control" id="data" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-3">
                <div class="form-group">
                    <label>Pesos da disciplina</label>
                    <div id="soma_pesos" class="form-control-plaintext">—</div>
                </div>
            </div>
            <div class="col-12">
                <div class="form-group">
                    <label for="obs">Observação</label>
                    <input type="text" class="form-control" id="obs" maxlength="100" autocomplete="off" placeholder="Ex.: prova prática no laboratório" <?= $bloqueio ?>>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
        <h2 class="card-title mr-auto">Notas dos alunos</h2>
        <span id="resumo_notas" class="text-muted small"></span>
    </div>
    <div class="card-body">
        <p class="ajuda mt-0" id="ajuda_notas">De 0 a 10, com uma casa decimal (ex.: 8,5). Enter passa para o próximo aluno. Deixe em branco quem ainda não fez a avaliação: o aluno fica com a nota pendente e não entra na média.</p>
        <div id="notas_alunos"><p class="text-muted mb-0">Escolha a turma e a disciplina para ver os alunos.</p></div>
    </div>
</div>
