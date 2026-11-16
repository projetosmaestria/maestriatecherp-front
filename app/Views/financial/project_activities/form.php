<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova atividade do projeto', 'edit' => 'Editar atividade do projeto', 'view' => 'Atividade do projeto'][$method] ?? 'Atividade do projeto';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', bool $obrigatorio = false) use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar" aria-label="Buscar ' . esc($rotulo, 'attr') . '"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção" aria-label="Remover ' . esc($rotulo, 'attr') . '"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto" id="' . $campo . '_rotulo"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
$data = function (string $campo, string $rotulo) use ($bloqueio) {
    return '<div class="form-group"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="date" class="form-control" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '></div>';
};
$texto = function (string $campo, string $rotulo, string $placeholder, string $modo = 'decimal') use ($bloqueio, $leitura) {
    // Na visualização, campo vazio fica em branco (o exemplo do formato só ao digitar)
    $placeholder = $leitura ? '' : $placeholder;
    return '<div class="form-group"><label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" class="form-control text-right" id="' . $campo . '" name="' . $campo . '" inputmode="' . $modo . '" autocomplete="off" placeholder="' . esc($placeholder, 'attr') . '" ' . $bloqueio . '></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div id="selo_andamento"></div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false" data-projeto="<?= esc($projeto ?? '') ?>">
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
                                <div class="ajuda">Nome da etapa ou serviço, até 100 caracteres. Não pode repetir a de outra atividade do mesmo projeto. Aparece nas contas a pagar e a receber e nos relatórios do projeto.</div>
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
                        <div class="col-12 col-md-6">
                            <?= $busca('projeto_id', 'Projeto (obra)', 'Escolha o projeto', 'Projeto ao qual a atividade pertence. Só projetos ativos podem receber atividades novas.', true) ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <?= $busca('tipo_id', 'Tipo de atividade', 'Sem tipo', 'Classificação da atividade (opcional), do cadastro de atividades do módulo de projetos do SAX desktop.') ?>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Prazos e esforço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $data('data_inicio_estimado', 'Início estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_estimado', 'Fim estimado') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_inicio_real', 'Início real') ?></div>
                        <div class="col-6 col-md-3"><?= $data('data_fim_real', 'Fim real') ?></div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $texto('esforco_estimado', 'Esforço estimado', 'hh:mm', 'numeric') ?></div>
                        <div class="col-6 col-md-3"><?= $texto('esforco_real', 'Esforço real', 'hh:mm', 'numeric') ?></div>
                    </div>
                    <div class="ajuda mb-3">O fim não pode ser antes do início. O andamento vem das datas reais: sem início real, não iniciada; com início e sem fim real, em andamento; com fim real, concluída. Esforço em horas e minutos (ex.: 12:30), até 838 horas.</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Valores</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $texto('custo_estimado', 'Custo estimado', '0,00') ?></div>
                        <div class="col-6 col-md-3"><?= $texto('custo_real', 'Custo real', '0,00') ?></div>
                        <div class="col-6 col-md-3"><?= $texto('recebimento_estimado', 'Receita estimada', '0,00') ?></div>
                        <div class="col-6 col-md-3"><?= $texto('recebimento_real', 'Receita real', '0,00') ?></div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3"><?= $texto('percentual_honorario_devedor', 'Honorário devedor (%)', '0,00') ?></div>
                    </div>
                    <div class="ajuda mb-3">Valores de controle da atividade, em reais (não geram lançamentos). O honorário devedor é o percentual cobrado do devedor, de 0 a 999,99.</div>
                </div>
            </div>

            <?= $this->include('includes/campo_projuris') ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacao" role="button" aria-expanded="false" aria-controls="secao_observacao">
                            <span>Observação <small class="d-none d-md-inline">· anotações sobre a atividade</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacao" class="collapse">
                        <div class="card-body">
                            <div class="form-group mb-1">
                                <label for="observacao" class="sr-only">Observação</label>
                                <textarea class="form-control" id="observacao" name="observacao" rows="4" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">É a mesma "Observações gerais" da atividade no SAX desktop. A formatação feita no desktop (negrito, cores) é mantida enquanto o texto não for alterado aqui.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/project_activities') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1033.03') ?> href="<?= base_url('financial/project_activities/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/project_activities') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
