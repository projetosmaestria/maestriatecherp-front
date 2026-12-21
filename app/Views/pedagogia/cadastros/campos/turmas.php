<?php
/* Turmas (pedagogico.turma e turma_horario): campos do formulário de app/Views/pedagogia/cadastros/form.php.
 * Listas de GET /turma/opcoes (empresas liberadas, cursos com pacotes, status de turma, salas); regras em
 * public/dist/js/pedagogia/cadastros/turma.js. Ao gravar, a API gera as aulas previstas (pré-pauta). */
?>
<div class="card d-none" id="resumo_turma">
    <div class="card-body py-2">
        <div class="d-flex flex-wrap align-items-center" style="gap:1.5rem">
            <div><small class="text-muted d-block">Alunos ativos</small><strong id="res_alunos">—</strong></div>
            <div><small class="text-muted d-block">Aulas lançadas</small><strong id="res_aulas">—</strong></div>
            <div><small class="text-muted d-block">Próxima aula</small><strong id="res_proxima">—</strong></div>
            <div class="ml-auto d-flex flex-wrap" style="gap:.5rem">
                <button type="button" id="btn_ver_aulas" class="btn btn-outline-secondary"><i class="fas fa-calendar-alt mr-1"></i> Aulas da turma</button>
                <button type="button" id="btn_ver_alunos" class="btn btn-outline-secondary"><i class="fas fa-user-graduate mr-1"></i> Alunos</button>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Dados da turma</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-7">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Nome da turma</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Informática completa - manhã" <?= $bloqueio ?>>
                    <div class="ajuda">Não pode repetir o nome de outra turma.</div>
                </div>
            </div>
            <div class="col-12 col-md-5">
                <div class="form-group">
                    <label for="empresa" class="obrigatorio">Empresa</label>
                    <select id="empresa" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">Unidade da turma: as salas dos horários são desta empresa.</div>
                </div>
            </div>
            <div class="col-12 col-md-7">
                <div class="form-group">
                    <label for="curso" class="obrigatorio">Curso</label>
                    <select id="curso" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">As disciplinas do curso (na ordem de prioridade) viram as aulas da pré-pauta.</div>
                </div>
            </div>
            <div class="col-12 col-md-5 d-none" id="grupo_pacote">
                <div class="form-group">
                    <label for="pacote" class="obrigatorio">Pacote</label>
                    <select id="pacote" class="form-control" <?= $bloqueio ?>></select>
                    <div class="ajuda">Só as disciplinas deste pacote entram na pré-pauta.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="status">Status</label>
                    <select id="status" class="form-control" <?= $bloqueio ?>><option value="">Status inicial da empresa</option></select>
                    <div class="ajuda" id="ajuda_status">Vazio: o status inicial definido nos parâmetros da empresa.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="data_inicio" class="obrigatorio">Data de início</label>
                    <input type="date" class="form-control" id="data_inicio" <?= $bloqueio ?>>
                    <div class="ajuda">A pré-pauta começa nesta data.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="data_termino">Término previsto</label>
                    <input type="text" class="form-control" id="data_termino" readonly tabindex="-1" placeholder="Calculado ao gravar">
                    <div class="ajuda">Data da última aula prevista.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="capacidade">Capacidade de alunos</label>
                    <input type="number" min="0" max="99999" step="1" class="form-control" id="capacidade" <?= $bloqueio ?>>
                    <div class="ajuda">0 = sem limite. Com a turma lotada, incluir aluno pede confirmação.</div>
                </div>
            </div>
            <div class="col-6 col-md-4 d-flex align-items-center">
                <div class="custom-control custom-switch mb-3">
                    <input type="checkbox" class="custom-control-input" id="permitir_matricula" <?= $bloqueio ?>>
                    <label class="custom-control-label" for="permitir_matricula">Permitir matrículas</label>
                </div>
            </div>
            <div class="col-12 col-md-4 d-none" id="grupo_id_saxweb">
                <div class="form-group">
                    <label for="id_saxweb">Código no SAXWeb</label>
                    <input type="text" inputmode="numeric" class="form-control" id="id_saxweb" maxlength="9" <?= $bloqueio ?>>
                    <div class="ajuda">Só com a integração SAXWeb ativa.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
        <h2 class="card-title mb-0">Horários da semana <span class="badge badge-light border" id="qtd_horarios"></span></h2>
        <span class="text-muted small" id="total_semana"></span>
        <?php if (!$leitura): ?>
            <button type="button" id="btn_adicionar_horario" class="btn btn-outline-primary btn-sm ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar horário</button>
        <?php endif ?>
    </div>
    <div class="card-body pb-1">
        <div id="lista_horarios"></div>
        <div id="avisos_horarios" class="alert alert-warning d-none" role="status"></div>
        <?php if (!$leitura): ?>
            <div class="ajuda mb-2">Cada horário gera aulas toda semana no dia escolhido. Com aulas já lançadas, altere o dia, a hora, a sala ou o professor do horário em vez de removê-lo.</div>
        <?php endif ?>
    </div>
</div>

<div class="secoes-recolhiveis">
    <div class="card" id="card_obs">
        <div class="card-header"><a data-toggle="collapse" href="#secao_obs" role="button" aria-expanded="true" aria-controls="secao_obs">
            <span>Observações</span><i class="fas fa-angle-down"></i></a></div>
        <div id="secao_obs" class="collapse show"><div class="card-body pb-1">
            <div class="form-group">
                <label for="obs" class="sr-only">Observações</label>
                <textarea id="obs" class="form-control" rows="3" maxlength="5000" placeholder="Ex.: material necessário, avisos aos professores" <?= $bloqueio ?>></textarea>
            </div>
        </div></div>
    </div>
</div>
