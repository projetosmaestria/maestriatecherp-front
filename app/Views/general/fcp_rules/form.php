<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de FCP', 'edit' => 'Editar regra de FCP', 'view' => 'Regra de FCP'][$method] ?? 'Regra de FCP';
if (isset($origem)) {
    $titulo = 'Nova regra de FCP <small class="text-muted">a partir da nº ' . esc($origem) . '</small>';
}
// Selects preenchidos pelo JS com GET /regra_fcp/opcoes
$select = fn(string $id, string $rotulo, string $ajuda = '') =>
    '<div class="form-group"><label for="' . $id . '">' . $rotulo . '</label><select class="form-control" id="' . $id . '" name="' . $id . '" ' . $bloqueio . '></select>'
    . ($ajuda !== '' ? '<div class="ajuda">' . $ajuda . '</div>' : '') . '</div>';
// Cadastro opcional da aplicação condicional, escolhido pela busca (vazio = todos)
$escolha = fn(string $id, string $rotulo, string $todos) =>
    '<div class="form-group"><label for="' . $id . '_texto">' . $rotulo . '</label><div class="input-group">'
    . '<input type="text" class="form-control" id="' . $id . '_texto" readonly placeholder="' . $todos . '" ' . $bloqueio . '>'
    . '<input type="hidden" id="' . $id . '" value="">'
    . ($leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-escolher" data-campo="' . $id . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar-escolha" data-campo="' . $id . '" title="' . $todos . '"><i class="fas fa-times"></i></button></div>')
    . '</div></div>';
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
        <form id="form-regra-fcp" novalidate onsubmit="return false" <?= isset($origem) ? 'data-origem="' . esc($origem, 'attr') . '"' : '' ?>>
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-lg-4">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_regra">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Condições</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0 mb-3">A regra vale para o produto que atende a todas as condições. "(Indiferente)" aceita qualquer valor.</p>
                    <h3 class="h6 text-muted mt-1">Destinatário</h3>
                    <div class="row">
                        <div class="col-6 col-md-2"><?= $select('uf_dest', 'UF') ?></div>
                        <div class="col-6 col-md-3"><?= $select('contribuinte', 'Contribuinte') ?></div>
                        <div class="col-6 col-md-3"><?= $select('consumidor_final', 'Consumidor final') ?></div>
                        <div class="col-6 col-md-4"><?= $select('atividade_empresa', 'Tipo de empresa') ?></div>
                    </div>
                    <h3 class="h6 text-muted mt-1">Transação</h3>
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $select('tipo_trans', 'Tipo de transação') ?></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8"><?= $select('aplic_prod', 'Aplicação', 'A regra de menor número de prioridade vale antes: específica (1), condicional (2) e geral (3).') ?></div>
                    </div>

                    <div class="aplicacao-condicional d-none">
                        <div class="row">
                            <div class="col-12 col-md-6 col-lg-3"><?= $escolha('grupo', 'Grupo', 'Todos') ?></div>
                            <div class="col-12 col-md-6 col-lg-3"><?= $escolha('subgrupo', 'Subgrupo', 'Todos') ?></div>
                            <div class="col-12 col-md-6 col-lg-3"><?= $escolha('marca', 'Marca', 'Todas') ?></div>
                            <div class="col-12 col-md-6 col-lg-3"><?= $escolha('class_fiscal', 'Classificação fiscal', 'Todas') ?></div>
                        </div>
                        <div class="form-group">
                            <label class="obrigatorio">Tipos de produto</label>
                            <div class="row" id="tipos_produto"></div>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-link btn-sm px-0" id="btn_marcar_tipos">Marcar todos</button>
                            <?php endif ?>
                        </div>
                    </div>

                    <div class="aplicacao-especifica d-none mb-3">
                        <div class="row">
                            <div class="col-12 col-md-6"><?= $select('subaplic_prod', 'Aplicar a') ?></div>
                        </div>
                        <div class="d-flex flex-wrap align-items-center justify-content-between mb-2">
                            <strong id="titulo_itens">Itens</strong>
                            <?php if (!$leitura): ?>
                                <button type="button" id="btn_incluir_item" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Incluir</button>
                            <?php endif ?>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-sm table-hover mb-0" id="tabela_itens">
                                <thead><tr><th style="width: 110px">Código</th><th id="cab_nome">Nome</th><th id="cab_detalhe">Detalhe</th><?= $leitura ? '' : '<th style="width: 50px"></th>' ?></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Aplicação do FCP</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="aliquota">Alíquota do FCP (%)</label>
                                <input type="text" class="form-control text-right" id="aliquota" name="aliquota" inputmode="decimal" maxlength="5" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">De 0 a 99,99%.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5"><?= $select('base_aliquota', 'Aplicar a alíquota sobre') ?></div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label class="d-block">Total da nota</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="somar_total_nota" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="somar_total_nota">Somar o valor do FCP no total da nota</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/fcp_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('391.02') ?> href="<?= base_url('general/fcp_rules/duplicate/' . $id) ?>" class="btn btn-outline-primary"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('391.03') ?> href="<?= base_url('general/fcp_rules/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/fcp_rules') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
