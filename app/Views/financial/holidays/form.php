<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo feriado', 'edit' => 'Editar feriado', 'view' => 'Feriado'][$method] ?? 'Feriado';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-feriado" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-info d-none" id="aviso_pedagogico" role="status">
                <i class="fas fa-graduation-cap mr-1"></i>
                Dia sem aula só da turma <b id="aviso_turma"></b> (aula justificada em Pedagogia &gt; Turmas). Ao alterar ou excluir, a pré-pauta da turma é recalculada.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Feriado</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="data_inicial" class="obrigatorio">Período inicial</label>
                                <input type="date" class="form-control" id="data_inicial" name="data_inicial" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="data_final" class="obrigatorio">Período final</label>
                                <input type="date" class="form-control" id="data_final" name="data_final" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_dias">Para um só dia, repita a data inicial.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="administrativo" name="administrativo" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="administrativo">Feriado administrativo</label>
                                </div>
                                <div class="ajuda">Marca o dia como sem recebimentos (feriado do financeiro).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="pedagogico" name="pedagogico" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="pedagogico">Feriado pedagógico (sem aula)</label>
                                </div>
                                <div class="ajuda">Dia sem aula nas turmas da empresa: ao gravar, a pré-pauta das turmas no período é recalculada e as aulas passam para os próximos horários.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Ativo</label>
                                </div>
                                <div class="ajuda">Desmarque para inativar o feriado sem excluí-lo.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Outras informações</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Turma</label>
                                    <div class="form-control-plaintext" id="turma_texto">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/holidays') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1026.03') ?> href="<?= base_url('financial/holidays/edit/' . $id) ?>" id="btn_editar" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/holidays') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
