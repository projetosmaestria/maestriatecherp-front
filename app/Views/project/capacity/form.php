<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova jornada', 'edit' => 'Editar jornada', 'view' => 'Jornada do colaborador'][$method] ?? 'Jornada do colaborador';
$dias = ['seg' => 'Seg', 'ter' => 'Ter', 'qua' => 'Qua', 'qui' => 'Qui', 'sex' => 'Sex', 'sab' => 'Sáb', 'dom' => 'Dom'];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <div id="selos_jornada" class="mt-1"></div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1047.02', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <form id="form_jornada" onsubmit="return false" novalidate>
            <input type="hidden" id="id" value="<?= esc($id ?? '') ?>">
            <input type="hidden" id="colaborador_inicial" value="<?= (int) ($colaborador ?? 0) ?>">
            <div class="card">
                <div class="card-header"><h3 class="card-title">Jornada</h3></div>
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
                        <div class="form-group col-md-6">
                            <label for="empresa_feriados">Feriados da empresa</label>
                            <select class="form-control" id="empresa_feriados" <?= $bloqueio ?>>
                                <option value="">Todas as empresas</option>
                            </select>
                            <div class="ajuda">Os feriados ativos do cadastro Financeiro &gt; Cadastros &gt; Feriados desta empresa não contam como dia de trabalho.</div>
                        </div>
                    </div>
                    <label class="obrigatorio mb-1">Horas de trabalho por dia</label>
                    <div class="form-row" id="horas_dias">
                        <?php foreach ($dias as $chave => $rotulo): ?>
                            <div class="form-group col-3 col-md">
                                <label for="dia_<?= $chave ?>" class="small mb-1"><?= $rotulo ?></label>
                                <input type="text" class="form-control text-right campo-horas" id="dia_<?= $chave ?>" data-dia="<?= $chave ?>" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="<?= $leitura ? '' : '0' ?>" <?= $bloqueio ?>>
                            </div>
                        <?php endforeach ?>
                        <div class="form-group col-3 col-md">
                            <span class="d-block small mb-1">Semana</span>
                            <div class="form-control-plaintext text-right font-weight-bold grid-numero" id="total_semana" aria-live="polite">0h</div>
                        </div>
                    </div>
                    <?php if (!$leitura): ?>
                        <div class="mb-2">
                            <button type="button" class="btn btn-sm btn-light border btn-atalho-jornada" data-dias="8,8,8,8,8,0,0">Seg a sex 8h</button>
                            <button type="button" class="btn btn-sm btn-light border btn-atalho-jornada" data-dias="8,8,8,8,8,4,0">Seg a sex 8h + sáb 4h</button>
                            <button type="button" class="btn btn-sm btn-light border btn-atalho-jornada" data-dias="">Limpar</button>
                        </div>
                        <div class="ajuda">Informe as horas como 8, 8:30 ou 4h. Deixe vazio o dia sem expediente.</div>
                    <?php endif ?>
                    <div class="form-group mt-3">
                        <label for="observacao">Observação</label>
                        <input type="text" class="form-control" id="observacao" maxlength="255" placeholder="<?= $leitura ? '' : 'Ex.: meio período às sextas' ?>" <?= $bloqueio ?>>
                    </div>
                    <div class="campo-alerta d-none mt-3" id="erros_form" role="alert"></div>
                </div>
            </div>

            <div class="card" id="ausencias">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h3 class="card-title">Ausências</h3>
                    <?php if ($method != 'create'): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btnNovaAusencia" <?= bloqueio_permissao('1047.02') ?>><i class="fas fa-plus mr-1"></i> Nova ausência</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <?php if ($method == 'create'): ?>
                        <span class="text-muted">Grave a jornada para cadastrar as ausências (folgas, atestados, treinamentos).</span>
                    <?php else: ?>
                        <div id="lista_ausencias"><span class="text-muted">Carregando…</span></div>
                        <div class="ajuda mt-2">Ausências das datas de hoje em diante e as do último ano. No cronograma, os dias de ausência descontam as horas do colaborador.</div>
                        <h4 class="h6 mt-4 mb-2">Férias (Controle de férias)</h4>
                        <div id="lista_ferias"><span class="text-muted">Carregando…</span></div>
                        <div class="ajuda mt-2">As férias vêm de Financeiro &gt; Controle de férias e são alteradas lá.</div>
                    <?php endif ?>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('project/capacity') ?>" class="btn btn-outline-secondary btn-voltar"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1047.02') ?> href="<?= base_url('project/capacity/edit/' . (int) $id) ?>" class="btn btn-primary" id="btnEditar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('project/capacity') ?>" class="btn btn-outline-secondary btn-voltar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
