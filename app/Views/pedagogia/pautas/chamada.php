<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/**
 * Pedagogia > Pautas de chamada > chamada da aula (App\Controllers\Pedagogia\Pautas::chamada). Aula prevista: lançar a
 * chamada; lançada: ver (com as ações por aluno: justificar falta, reposição, observação) ou alterar (?alterar=1).
 * O conteúdo é montado por public/dist/js/pedagogia/pautas/chamada.js com GET /pauta/:id/lancamento.
 * @var int  $id
 * @var bool $alterar
 */
$avisos = [
    'lancar' => '1059.02', 'alterar' => '181.01', 'excluir' => '180.01', 'data' => '183.01', 'finalizar' => '1059.04',
    'justificar' => '1059.05', 'reposicao' => '1059.06', 'relatorios' => '1059.03', 'obs-incluir' => '001.19', 'obs-ver' => '001.10', 'turma' => '434.01',
];
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Chamada da aula <small class="text-muted">nº <?= (int) $id ?></small> <span id="selo_situacao"></span></h1>
                <p id="subtitulo_aula">Carregando…</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-pautas-de-chamada', 'a chamada das aulas') ?>
                <a href="#" id="btn_pauta_turma" <?= bloqueio_permissao('1059.03') ?> class="btn btn-outline-secondary"><i class="fas fa-print mr-1"></i> Pauta da turma</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela tela-chamada" id="tela_chamada" data-id="<?= (int) $id ?>" data-alterar="<?= $alterar ? 1 : 0 ?>"
    <?php foreach ($avisos as $acao => $codigo): ?> <?= bloqueio_permissao($codigo, 'data-aviso-' . $acao) ?><?php endforeach ?>>
    <div class="container-fluid">
        <div id="aviso_chamada"></div>
        <form id="form-chamada" novalidate onsubmit="return false" class="d-none">
            <section class="card">
                <div class="card-header"><h2 class="card-title">Aula</h2></div>
                <div class="card-body">
                    <div class="form-row">
                        <div class="form-group col-6 col-md-3">
                            <label for="data_aula" class="obrigatorio">Data da aula</label>
                            <input type="date" id="data_aula" class="form-control">
                            <small class="ajuda" id="ajuda_data"></small>
                        </div>
                        <div class="form-group col-6 col-md-2">
                            <label>Horário</label>
                            <p class="form-control-plaintext" id="horario_aula">—</p>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <label for="professor_nome" class="obrigatorio">Professor</label>
                            <div class="input-group">
                                <input type="text" id="professor_nome" class="form-control" readonly>
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btn_professor" title="Trocar o professor desta aula"><i class="fas fa-exchange-alt"></i></button></div>
                            </div>
                        </div>
                        <div class="form-group col-12 col-md-3">
                            <label>Sala</label>
                            <p class="form-control-plaintext" id="sala_aula">—</p>
                        </div>
                        <div class="form-group col-12 d-none" id="grupo_justificativa">
                            <label for="justificativa_professor" class="obrigatorio">Justificativa da troca de professor</label>
                            <input type="text" id="justificativa_professor" class="form-control" maxlength="100" placeholder="Ex.: professor titular em capacitação">
                            <div class="campo-alerta d-none" id="alerta_justificativa"></div>
                        </div>
                    </div>
                </div>
            </section>

            <section class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h2 class="card-title mr-auto">Alunos <small class="text-muted" id="contagem_alunos"></small></h2>
                    <div class="btn-group edicao-chamada">
                        <button type="button" class="btn btn-outline-success btn-sm" id="btn_todos_presentes"><i class="fas fa-check-double mr-1"></i> Todos presentes</button>
                        <button type="button" class="btn btn-light border btn-sm" id="btn_limpar_marcas">Limpar</button>
                    </div>
                </div>
                <div class="card-body p-0">
                    <ul class="list-unstyled mb-0 lista-chamada" id="lista_alunos"></ul>
                </div>
            </section>

            <section class="card d-none" id="card_reposicoes">
                <div class="card-header"><h2 class="card-title">Reposições nesta turma no dia <small class="text-muted">alunos de outras aulas que vêm repor</small></h2></div>
                <div class="card-body p-0">
                    <ul class="list-unstyled mb-0 lista-chamada" id="lista_reposicoes"></ul>
                </div>
            </section>

            <section class="card">
                <div class="card-header"><h2 class="card-title">Conteúdos dados <small class="text-muted" id="contagem_conteudos"></small></h2></div>
                <div class="card-body" id="lista_conteudos"></div>
            </section>

            <section class="card">
                <div class="card-header"><h2 class="card-title">Diário de classe</h2></div>
                <div class="card-body">
                    <textarea id="diario" class="form-control" rows="4" maxlength="20000" placeholder="Como foi a aula, combinados, lição de casa…"></textarea>
                    <small class="ajuda">Marque os conteúdos dados ou escreva o diário: um dos dois é obrigatório.</small>
                </div>
            </section>

            <section class="card edicao-chamada" id="card_finalizar">
                <div class="card-body">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="finalizar_disciplina">
                        <label class="custom-control-label" for="finalizar_disciplina">Finalizar a disciplina <b id="nome_disciplina_finalizar"></b> nesta turma ao salvar</label>
                    </div>
                    <div class="custom-control custom-checkbox mt-1 d-none" id="grupo_apagar_previstas">
                        <input type="checkbox" class="custom-control-input" id="apagar_previstas">
                        <label class="custom-control-label" for="apagar_previstas">Tirar da pré-pauta as aulas previstas que sobraram desta disciplina</label>
                    </div>
                    <small class="ajuda">Disciplina finalizada não aceita mais lançamento nem alteração de chamada, até estornar.</small>
                </div>
            </section>

            <div class="secoes-recolhiveis mt-3">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes" id="barra_acoes"></div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
