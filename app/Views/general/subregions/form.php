<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova sub-região', 'edit' => 'Editar sub-região', 'view' => 'Sub-região'][$method] ?? '';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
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
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Gravado em maiúsculas.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Clientes vinculados</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12 col-md-6"><?= $busca('regiao_id', 'Região', 'Sem região') ?></div>
                        <div class="col-12 col-md-6"><?= $busca('vendedor_id', 'Vendedor', 'Sem vendedor') ?></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cidades <small class="text-muted ml-1" id="resumo_cidades"></small></h2></div>
                <div class="card-body">
                    <?php if (!$leitura): ?>
                        <div class="row">
                            <div class="col-4 col-md-2">
                                <div class="form-group mb-2">
                                    <label for="busca_uf">UF</label>
                                    <select id="busca_uf" class="form-control">
                                        <option value="">Todas</option>
                                        <?php foreach ($estados as $sigla => $nomeUf): ?>
                                            <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                                        <?php endforeach ?>
                                    </select>
                                </div>
                            </div>
                            <div class="col-8 col-md-10">
                                <div class="form-group mb-2">
                                    <label for="busca_cidade">Adicionar cidade</label>
                                    <div class="campo-busca-icone">
                                        <i class="fas fa-search" aria-hidden="true"></i>
                                        <input type="search" id="busca_cidade" class="form-control" autocomplete="off" placeholder="Nome da cidade ou código IBGE">
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div id="resultado_cidades" class="list-group mb-3"></div>
                    <?php endif ?>
                    <p class="text-muted mb-2" id="cidades_vazio">Nenhuma cidade na sub-região.</p>
                    <div id="lista_cidades" class="d-flex flex-wrap" style="gap:.4rem"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/subregions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('348.03') ?> href="<?= base_url('general/subregions/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/subregions') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
