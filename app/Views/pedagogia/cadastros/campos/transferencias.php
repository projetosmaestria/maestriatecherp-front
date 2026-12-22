<?php
/* Transferências (pedagogico.contrato_turma): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * Na inclusão: o aluno (busca compartilhada helpers/buscas/aluno_turma.js), a turma de origem, a data e a turma de
 * destino (GET /turma_transferencia/origens e /destinos). Depois de gravada só a observação muda (1062.03).
 * Regras em public/dist/js/pedagogia/cadastros/transferencia.js; a API confere tudo de novo (422 com a lista). */
?>
<div class="card transf-criar">
    <div class="card-header"><h2 class="card-title">Aluno e turma de origem</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="aluno_texto" class="obrigatorio">Aluno</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="aluno_texto" readonly placeholder="Clique para buscar o aluno" <?= $bloqueio ?>>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_aluno" title="Buscar aluno" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                        </div>
                    </div>
                    <div class="ajuda">Alunos ativos em alguma turma das empresas liberadas para você. Busque pelo nome, pela turma ou pelo número do contrato.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="origem" class="obrigatorio">Turma de origem</label>
                    <select id="origem" class="form-control" <?= $bloqueio ?>><option value="">Escolha o aluno primeiro</option></select>
                    <div class="ajuda">Quando o aluno está em mais de uma turma, escolha de qual ele sai.</div>
                </div>
            </div>
        </div>
        <div id="info_origem" class="mb-3"></div>
    </div>
</div>

<div class="card transf-criar">
    <div class="card-header"><h2 class="card-title">Data e turma de destino</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="data_transferencia" class="obrigatorio">Data da transferência</label>
                    <input type="date" class="form-control" id="data_transferencia" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="dif_aulas">Diferença de aulas</label>
                    <input type="number" min="0" max="999" step="1" inputmode="numeric" class="form-control" id="dif_aulas" placeholder="Sem limite" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <p class="ajuda mt-md-4 mb-3">A partir da data o aluno sai das chamadas da turma de origem e entra nas da turma de destino. Ela não pode ser futura, nem anterior à entrada do aluno na turma de origem ou ao início da turma de destino. A diferença de aulas mostra só as turmas cuja última aula dada está a até esse número de aulas da última aula da turma de origem (as turmas no status inicial sempre aparecem).</p>
            </div>
        </div>
        <label class="obrigatorio d-block" id="rotulo_destinos">Turma de destino</label>
        <p class="ajuda mt-0">Turmas do mesmo curso e do mesmo pacote, que aceitam matrícula e ainda não terminaram, inclusive as que vão começar.</p>
        <div id="destinos" role="radiogroup" aria-labelledby="rotulo_destinos" class="mb-3"><p class="text-muted mb-0">Escolha o aluno e a turma de origem para ver as turmas.</p></div>
    </div>
</div>

<div class="card transf-registro d-none">
    <div class="card-header"><h2 class="card-title">Transferência</h2></div>
    <div class="card-body" id="detalhe_transferencia"></div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Observação</h2></div>
    <div class="card-body pb-1">
        <div class="form-group">
            <label for="obs" class="obrigatorio">Motivo da transferência</label>
            <textarea class="form-control" id="obs" rows="4" maxlength="5000" placeholder="Ex.: pediu para estudar à noite por causa do novo horário de trabalho" <?= $bloqueio ?>></textarea>
            <div class="d-flex justify-content-between"><span class="ajuda">Fica registrado na transferência e no histórico das duas turmas.</span><small class="text-muted" id="obs_contador">0 de 5.000</small></div>
        </div>
    </div>
</div>
