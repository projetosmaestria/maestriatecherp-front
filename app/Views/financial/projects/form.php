<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo projeto (obra)', 'edit' => 'Editar projeto (obra)', 'view' => 'Projeto (obra)'][$method] ?? 'Projeto (obra)';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto" id="' . $campo . '_rotulo">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
$data = function (string $campo, string $rotulo) use ($bloqueio) {
    return '<div class="form-group"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="date" class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Projeto ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Nome da obra ou do projeto, até 100 caracteres. Não pode repetir a de outro projeto. Aparece nas contas a pagar, nas alçadas de aprovação e nos relatórios.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Em uso</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <?= $busca('cliente_id', 'Cliente', 'Sem cliente', 'Cliente para quem a obra é feita (opcional).') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('responsavel_id', 'Responsável', 'Sem responsável', 'Colaborador responsável pela obra.') ?>
                        </div>
                        <div class="col-12 col-md-4">
                            <?= $busca('centro_custo_id', 'Centro de custo', 'Sem centro de custo', 'Centro de custo da obra (opcional).') ?>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Prazos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('data_inicio_estimado', 'Início estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_estimado', 'Fim estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_inicio_real', 'Início real') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_real', 'Fim real') ?></div>
                    </div>
                    <div class="ajuda mb-3">O fim não pode ser antes do início. Deixe o fim real em branco enquanto a obra estiver em andamento.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Implantação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('data_visita_tecnica', 'Visita técnica (VT)') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_survey', 'Survey') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_projeto', 'Projeto concluído') ?></div>
                    </div>
                    <div class="ajuda mb-3">Datas em que a visita técnica, o survey (levantamento no local) e o projeto foram feitos. Em branco = ainda não feito. Valem para todos os pedidos ligados a este projeto e aparecem na Previsão de carregamento do PPCP.</div>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacao" role="button" aria-expanded="false" aria-controls="secao_observacao">
                            <span>Observação <small class="d-none d-md-inline">· anotações sobre a obra</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacao" class="collapse">
                        <div class="card-body">
                            <div class="form-group mb-1">
                                <label for="observacao" class="sr-only">Observação</label>
                                <textarea class="form-control" id="observacao" name="observacao" rows="4" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">É a mesma observação da aba "Descrição" do cadastro de projetos do SAX desktop.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_atividades" role="button" aria-expanded="false" aria-controls="secao_atividades">
                                <span>Atividades do projeto <small class="d-none d-md-inline" id="atividades_resumo">· etapas da obra</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_atividades" class="collapse">
                            <div class="card-body">
                                <ul class="list-unstyled mb-2" id="lista_atividades"><li class="text-muted">Carregando...</li></ul>
                                <div>
                                    <a <?= bloqueio_permissao('1033.01') ?> href="<?= base_url('financial/project_activities?projeto=' . $id) ?>" class="btn btn-outline-secondary btn-sm mr-2 mb-1"><i class="fas fa-list mr-1"></i> Ver todas</a>
                                    <a <?= bloqueio_permissao('1033.02') ?> href="<?= base_url('financial/project_activities/create?projeto=' . $id) ?>" class="btn btn-outline-primary btn-sm mb-1"><i class="fas fa-plus mr-1"></i> Nova atividade</a>
                                </div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/projects') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1023.03') ?> href="<?= base_url('financial/projects/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/projects') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
