<?php
/* Atividades extra classe (pedagogico.extra_classe e extra_classe_horario): campos do formulário de
 * app/Views/pedagogia/cadastros/form.php. Listas de GET /extra_classe/opcoes (tipos e salas das empresas liberadas);
 * aulas e regras em public/dist/js/pedagogia/cadastros/extra_classe.js; a API confere tudo de novo (422 com a lista). */
?>
<div class="card d-none" id="resumo_atividade">
    <div class="card-body py-2">
        <div class="d-flex flex-wrap align-items-center" style="gap:1.5rem">
            <div><small class="text-muted d-block">Matrículas ativas</small><strong id="res_matriculas">—</strong></div>
            <div><small class="text-muted d-block">Aulas com chamada</small><strong id="res_chamadas">—</strong></div>
            <div><small class="text-muted d-block">Próxima aula</small><strong id="res_proxima">—</strong></div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Dados da atividade</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-8">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Oficina de planilhas" <?= $bloqueio ?>>
                    <div class="ajuda">É o nome que sai na pauta e no certificado.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="tipo" class="obrigatorio">Tipo de atividade</label>
                    <select id="tipo" class="form-control" <?= $bloqueio ?>><option value="">Escolha</option></select>
                    <div class="ajuda">Tipos vêm de Cadastros &gt; Status, com a opção "Atividade extra classe".</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="form-group">
                    <label for="responsavel_texto" class="obrigatorio">Responsável</label>
                    <div class="input-group">
                        <input type="text" class="form-control" id="responsavel_texto" readonly placeholder="Clique para buscar" <?= $bloqueio ?>>
                        <div class="input-group-append">
                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_responsavel" title="Buscar responsável" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                        </div>
                    </div>
                    <div class="ajuda">Colaborador que conduz a atividade.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="capacidade" class="obrigatorio">Capacidade</label>
                    <input type="number" min="0" max="99999" step="1" class="form-control" id="capacidade" <?= $bloqueio ?>>
                    <div class="ajuda">Só matrículas ativas contam. 0 = sem limite.</div>
                </div>
            </div>
            <div class="col-6 col-md-4">
                <div class="form-group">
                    <label for="valor">Valor</label>
                    <div class="input-group">
                        <div class="input-group-prepend"><span class="input-group-text">R$</span></div>
                        <input type="text" class="form-control" id="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                    </div>
                    <div class="ajuda">Informativo: a matrícula não gera cobrança.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="custom-control custom-switch mb-3">
                    <input type="checkbox" class="custom-control-input" id="concluido" <?= $bloqueio ?>>
                    <label class="custom-control-label" for="concluido">Atividade concluída</label>
                    <div class="ajuda">Concluída não aceita novas matrículas e sai da listagem inicial.</div>
                </div>
            </div>
            <div class="col-12 col-md-4">
                <div class="custom-control custom-switch mb-3">
                    <input type="checkbox" class="custom-control-input" id="permite_aluno" <?= $bloqueio ?>>
                    <label class="custom-control-label" for="permite_aluno">Permitir registro de alunos</label>
                    <div class="ajuda">Só informação: não bloqueia matrículas.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
        <h2 class="card-title mb-0">Aulas <span class="badge badge-light border" id="qtd_aulas"></span></h2>
        <span class="text-muted small" id="total_aulas"></span>
        <?php if (!$leitura): ?>
            <button type="button" id="btn_adicionar_aula" class="btn btn-outline-primary btn-sm ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar aula</button>
        <?php endif ?>
    </div>
    <div class="card-body pb-1">
        <div id="lista_aulas"></div>
        <?php if (!$leitura): ?>
            <div class="ajuda mb-2">A soma das aulas é a carga horária do certificado. Aula de data que já tem chamada não pode ser removida nem mudar de data.</div>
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
                <textarea id="obs" class="form-control" rows="3" maxlength="5000" placeholder="Ex.: material necessário, público da atividade" <?= $bloqueio ?>></textarea>
            </div>
        </div></div>
    </div>
</div>
