<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo status', 'edit' => 'Editar status', 'view' => 'Status'][$method] ?? 'Status';

/** Caixa de seleção padrão para os campos de uso (S/N ou True/False, conforme $valorMarcado). */
$opcao = function (string $campo, string $rotulo, string $ajuda, string $valorMarcado) use ($bloqueio) {
    return '<div class="col-12 col-md-6 col-xl-4"><div class="form-group">'
        . '<div class="custom-control custom-checkbox">'
        . '<input type="checkbox" class="custom-control-input campo-uso" id="' . $campo . '" name="' . $campo . '" data-marcado="' . $valorMarcado . '" ' . $bloqueio . '>'
        . '<label class="custom-control-label" for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '</div><div class="ajuda">' . esc($ajuda) . '</div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="situacao" name="situacao" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="situacao">Status ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-status" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 50 caracteres.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="cor" class="obrigatorio">Cor</label>
                                <input type="color" class="form-control p-1" id="cor" name="cor" value="#3d5170" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="ordem">Ordem</label>
                                <input type="number" class="form-control" id="ordem" name="ordem" min="0" max="99" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda">Posição nas listas; vazio vai para o fim.</div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-2">
                            <div class="form-group">
                                <label>Prévia</label>
                                <div><span id="previa" class="badge" style="font-size:.9rem;padding:.45em .75em">STATUS</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Onde aparece no Maestria ERP -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Onde o status aparece</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $opcao('exibir_em_orcamentos', 'Orçamentos', 'Disponível para escolher em orçamentos.', 'S') ?>
                        <?= $opcao('exibir_em_pedidos', 'Pedidos', 'Disponível para escolher em pedidos.', 'S') ?>
                        <?= $opcao('aprovar_ordem_servico', 'Aprova ordem de serviço', 'Ao receber este status, a O.S. é considerada aprovada.', 'S') ?>
                        <?= $opcao('site', 'Site', 'Usado na integração com o site.', 'S') ?>
                        <?= $opcao('visivel_cliente_online', 'Visível ao cliente online', 'O cliente vê este status ao acompanhar o pedido.', 'S') ?>
                    </div>
                </div>
            </div>

            <!-- Outros módulos (recolhível) -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_outros" role="button" aria-expanded="false" aria-controls="secao_outros">
                            <span>Outros módulos <small class="d-none d-md-inline">· projetos, financeiro, CRM e PPCP</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_outros" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $opcao('status_projeto', 'Projetos', 'Situação de projetos.', 'True') ?>
                                <?= $opcao('mostrar_financeiro', 'Financeiro', 'Usado no módulo financeiro.', 'True') ?>
                                <?= $opcao('mostrar_fase', 'CRM: fase', 'Fase de estratégias e oportunidades.', 'True') ?>
                                <?= $opcao('mostrar_lead', 'CRM: situação do lead', 'Situação dos leads.', 'True') ?>
                                <?= $opcao('encerra_estrategia', 'CRM: encerra a estratégia', 'A fase encerra a estratégia.', 'True') ?>
                                <?= $opcao('mostrar_historico_obs', 'CRM: tipo de nota', 'Tipo das notas das oportunidades (ligação, visita…).', 'True') ?>
                                <?= $opcao('mostrar_motivo_pausa', 'PPCP: motivo de pausa', 'Aparece na lista de motivos ao pausar uma operação de produção.', 'True') ?>
                            </div>
                            <p class="ajuda mb-2">Os usos da editora continuam sendo configurados no SAX desktop e não são alterados por esta tela.</p>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pedagogico" role="button" aria-expanded="false" aria-controls="secao_pedagogico">
                            <span>Pedagógico <small class="d-none d-md-inline">· contratos de aluno, turmas, chamada, avaliações e cursos</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pedagogico" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $opcao('mostrar_contrato', 'Contratos de aluno', 'Status dos contratos de matrícula (movimentações de contrato).', 'True') ?>
                                <?= $opcao('mostrar_pauta', 'Aluno aparece na chamada', 'O aluno com este status entra na pauta de chamada das aulas.', 'True') ?>
                                <?= $opcao('frequencia_aluno_turma', 'Aluno frequente', 'Conta como aluno frequente na evasão por turma.', 'True') ?>
                                <?= $opcao('contar_aluno_turma', 'Conta o aluno na turma', 'O aluno com este status ocupa vaga na turma.', 'True') ?>
                                <?= $opcao('mostrar_turma', 'Turmas', 'Status das turmas (em andamento, concluída…).', 'True') ?>
                                <?= $opcao('nao_exibir_turma_consulta', 'Oculta a turma na consulta', 'A turma com este status sai da consulta de turmas (no Maestria ERP, fica no filtro "Status ocultos").', 'True') ?>
                                <?= $opcao('mostrar_avaliacao', 'Tipo de avaliação', 'Tipo usado nas avaliações das turmas (prova, trabalho, participação…).', 'True') ?>
                                <?= $opcao('mostrar_curso', 'Categoria de curso', 'Categoria usada no cadastro de cursos.', 'True') ?>
                                <?= $opcao('mostrar_extra_classe', 'Atividade extra classe', 'Status das atividades extra classe.', 'True') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/status') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1004.03') ?> href="<?= base_url('general/status/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/status') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
