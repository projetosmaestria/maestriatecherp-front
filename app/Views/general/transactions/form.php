<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova transação', 'edit' => 'Editar transação', 'view' => 'Transação'][$method] ?? 'Transação';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($obrigatorio ? '' : '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativa" name="ativa" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativa">Transação ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-transacao" novalidate onsubmit="return false" data-modelo-inicial="<?= esc($modelo_inicial ?? '', 'attr') ?>">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <?php if ($method == 'create'): ?>
                <!-- Modelo: a transação nova copia todas as configurações dele -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Transação modelo</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label for="filial_modelo">Filial</label>
                                    <select class="form-control" id="filial_modelo"><option value="">Carregando...</option></select>
                                </div>
                            </div>
                            <div class="col-12 col-md-8"><?= $busca('duplicar_de', 'Copiar as configurações de', 'Escolha a transação modelo', true, 'A nova transação herda todas as configurações fiscais, financeiras e de estoque do modelo, as relações de CFOP e os grupos de serviço (as liberações por colaborador não são copiadas); as configurações que não aparecem nesta tela são ajustadas no SAX desktop.') ?></div>
                        </div>
                    </div>
                </div>
            <?php else: ?>
                <div class="alert alert-light border mb-3">
                    <i class="fas fa-info-circle text-primary mr-1"></i>
                    Pelo SAX Web você altera os dados principais da transação. As demais configurações (tributos, CFOPs, custos, estoque, comissão…) aparecem em "Todas as configurações" e continuam sendo alteradas no SAX desktop.
                </div>
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Filial</label>
                                    <div class="form-control-plaintext" id="filial_texto">—</div>
                                    <div class="ajuda">A filial e o código não mudam depois do cadastro.</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="natureza" class="obrigatorio">Natureza da operação</label>
                                <input type="text" class="form-control" id="natureza" name="natureza" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Texto impresso na nota fiscal.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($tipos as $valor => $nome): ?>
                                        <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="ent_sai" class="obrigatorio">Entrada/Saída</label>
                                <select class="form-control" id="ent_sai" name="ent_sai" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="E">Entrada</option>
                                    <option value="S">Saída</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="cli_for" class="obrigatorio">Cliente/Fornecedor</label>
                                <select class="form-control" id="cli_for" name="cli_for" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="C">Cliente</option>
                                    <option value="F">Fornecedor</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Classificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação financeira e setor</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $busca('centro_custo', 'Plano de contas', 'Opcional') ?></div>
                        <div class="col-12 col-md-4"><?= $busca('depart', 'Centro de custo', 'Opcional') ?></div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="setor">Setor</label>
                                <select class="form-control" id="setor" name="setor" <?= $bloqueio ?>><option value="0">Nenhum</option></select>
                                <div class="ajuda">Setores da filial da transação.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Séries -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Séries</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php foreach ([1, 2, 3, 4, 5] as $n): ?>
                            <div class="col-6 col-md">
                                <div class="form-group">
                                    <label for="serie<?= $n ?>">Série <?= $n ?></label>
                                    <select class="form-control campo-serie" id="serie<?= $n ?>" name="serie<?= $n ?>" <?= $bloqueio ?>><option value="0">Nenhuma</option></select>
                                </div>
                            </div>
                        <?php endforeach ?>
                    </div>
                    <p class="ajuda mb-2">Só aparecem as séries da filial da transação.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <!-- Todas as configurações (somente leitura) -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_configuracoes" role="button" aria-expanded="false" aria-controls="secao_configuracoes">
                                <span>Todas as configurações <small class="d-none d-md-inline">· tributos, CFOPs, custos, estoque, comissão e demais (somente consulta)</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_configuracoes" class="collapse">
                            <div class="card-body">
                                <div class="campo-busca-icone mb-3" style="max-width:420px">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="busca_configuracao" class="form-control" autocomplete="off" placeholder="Buscar configuração">
                                </div>
                                <p class="text-muted mb-0" id="configuracoes_status">Carregando...</p>
                                <div id="lista_configuracoes"></div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/transactions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('035.02') ?> href="<?= base_url('general/transactions/create?modelo=' . urlencode($id)) ?>" class="btn btn-outline-primary"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('035.03') ?> href="<?= base_url('general/transactions/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/transactions') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
