<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo custo/hora', 'edit' => 'Editar custo/hora', 'view' => 'Custo/hora'][$method] ?? 'Custo/hora';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <div id="selos_custo" class="mt-1"></div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form_custo" onsubmit="return false" novalidate>
            <input type="hidden" id="id" value="<?= esc($id ?? '') ?>">
            <input type="hidden" id="colaborador_inicial" value="<?= (int) ($colaborador ?? 0) ?>">
            <div class="card">
                <div class="card-header"><h3 class="card-title">Custo da hora</h3></div>
                <div class="card-body">
                    <div class="form-row">
                        <div class="form-group col-md-6">
                            <label for="colaborador_id_texto" class="obrigatorio">Colaborador</label>
                            <input type="hidden" id="colaborador_id">
                            <div class="input-group">
                                <input type="text" class="form-control" id="colaborador_id_texto" readonly placeholder="<?= $leitura ? '' : 'Escolha o colaborador' ?>" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarColaborador" aria-label="Escolher o colaborador"><i class="fas fa-search"></i></button></div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="vigencia_inicio" class="obrigatorio">Vale a partir de</label>
                            <input type="date" class="form-control" id="vigencia_inicio" <?= $bloqueio ?>>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="custo_hora" class="obrigatorio">Custo/hora (R$)</label>
                            <input type="text" class="form-control text-right" id="custo_hora" inputmode="decimal" autocomplete="off" placeholder="<?= $leitura ? '' : '0,00' ?>" <?= $bloqueio ?>>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="observacao">Observação</label>
                        <input type="text" class="form-control" id="observacao" maxlength="255" placeholder="<?= $leitura ? '' : 'Ex.: salário e encargos ÷ 176 horas' ?>" <?= $bloqueio ?>>
                        <div class="ajuda">O custo vale até o dia anterior à próxima vigência do colaborador. Inclua uma vigência nova a cada reajuste, para as horas antigas manterem o custo da época.</div>
                    </div>
                    <?php if (!$leitura): ?>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="atualizar_apontamentos">
                            <label class="custom-control-label" for="atualizar_apontamentos">Atualizar as horas já lançadas no período desta vigência</label>
                        </div>
                        <div class="ajuda" id="previa_atualizacao">As horas guardam o custo da data em que foram lançadas. Marque para refazer o custo delas com este valor (os meses fechados não mudam).</div>
                    <?php endif ?>
                    <div class="campo-alerta d-none mt-3" id="erros_form" role="alert"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h3 class="card-title">Histórico de custo do colaborador</h3></div>
                <div class="card-body" id="historico_custo"><span class="text-muted">Escolha o colaborador para ver as vigências.</span></div>
            </div>

            <div class="secoes-recolhiveis">
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('project/hourly_cost') ?>" class="btn btn-outline-secondary btn-voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1047.02') ?> href="<?= base_url('project/hourly_cost/edit/' . (int) $id) ?>" class="btn btn-primary" id="btnEditar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('project/hourly_cost') ?>" class="btn btn-outline-secondary btn-voltar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
