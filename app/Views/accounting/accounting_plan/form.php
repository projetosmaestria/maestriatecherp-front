<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova conta contábil', 'edit' => 'Editar conta contábil', 'view' => 'Conta contábil'][$method] ?? 'Conta contábil';
$relatorios = [
    'rel_balancete' => 'Balancete',
    'rel_razao' => 'Razão',
    'rel_diario' => 'Diário',
    'rel_demonstrativo' => 'Demonstrativo',
    'rel_patrimonio' => 'Balanço patrimonial',
];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_conta"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('064.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('174.01', 'data-aviso-gerar') ?>>
    <div class="container-fluid">
        <form id="form-plano" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-info d-none" id="aviso_identico" role="status"></div>
            <div class="alert alert-warning d-none" id="aviso_estrutura" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Conta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5 col-lg-4">
                            <div class="form-group">
                                <label for="cod_contabil" class="obrigatorio">Código contábil</label>
                                <input type="text" class="form-control grid-numero" id="cod_contabil" name="cod_contabil" maxlength="23" inputmode="decimal" autocomplete="off" placeholder="00.00.000.000.0000.0000" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda" id="ajuda_codigo">Com pontos ou só os números de um nível (0101001 = 01.01.001). Cada nível tem 2, 2, 3, 3, 4 e 4 dígitos.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-md-7 col-lg-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome da conta</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="200" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                    <div class="pc-superior" id="info_superior" aria-live="polite"></div>
                    <div class="campo-alerta d-none" id="alerta_codigo"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo_conta" class="obrigatorio">Tipo de conta</label>
                                <select class="form-control" id="tipo_conta" name="tipo_conta" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Vem da conta superior quando ela já tem o tipo.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="deb_cre">Natureza</label>
                                <select class="form-control" id="deb_cre" name="deb_cre" <?= $bloqueio ?>>
                                    <option value="">Não informada</option>
                                    <option value="D">Devedora</option>
                                    <option value="C">Credora</option>
                                </select>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Conta de resultado sem natureza recebe a da conta superior.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label>Sintética ou analítica</label>
                                <div class="form-control-plaintext" id="info_ana_sin">—</div>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Automático: a conta de primeiro nível e a que tem subcontas ficam sintéticas.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativa" name="ativa" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativa">Conta ativa</label>
                                </div>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Conta inativa continua nos lançamentos já feitos; use quando ela não deve mais ser usada.</div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Na estrutura do plano</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Código reduzido</label><div class="form-control-plaintext grid-numero" id="info_reduzido">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Nível</label><div class="form-control-plaintext" id="info_nivel">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Subcontas</label><div class="form-control-plaintext" id="info_subcontas">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Plano financeiro ligado</label><div class="form-control-plaintext" id="info_financeiro">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Cadastro</label><div class="form-control-plaintext" id="info_cadastro">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Última alteração</label><div class="form-control-plaintext" id="info_alteracao">—</div></div></div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_relatorios" role="button" aria-expanded="<?= $method == 'create' ? 'false' : 'true' ?>" aria-controls="secao_relatorios">
                            <span>Relatórios e exportação <small class="d-none d-md-inline">· relatórios em que a conta sai, código relacional</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_relatorios" class="collapse <?= $method == 'create' ? '' : 'show' ?>">
                        <div class="card-body pb-1">
                            <label class="d-block">A conta sai nos relatórios contábeis</label>
                            <div class="row">
                                <?php foreach ($relatorios as $chave => $nome): ?>
                                    <div class="col-6 col-md-4 col-lg">
                                        <div class="custom-control custom-checkbox mb-2">
                                            <input type="checkbox" class="custom-control-input campo-relatorio" id="<?= $chave ?>" data-relatorio="<?= $chave ?>" checked <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="<?= $chave ?>"><?= $nome ?></label>
                                        </div>
                                    </div>
                                <?php endforeach ?>
                            </div>
                            <div class="row mt-2">
                                <div class="col-12 col-md-5 col-lg-4">
                                    <div class="form-group">
                                        <label for="cod_relacional">Código relacional</label>
                                        <input type="text" class="form-control" id="cod_relacional" name="cod_relacional" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                        <?php if (!$leitura): ?>
                                            <div class="ajuda">Código da conta no sistema do escritório de contabilidade, usado na exportação dos lançamentos.</div>
                                        <?php endif ?>
                                    </div>
                                </div>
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
                    <a href="<?= base_url('accounting/accounting_plan') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a href="<?= base_url('accounting/accounting_plan/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar" <?= bloqueio_permissao('064.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/accounting_plan') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
