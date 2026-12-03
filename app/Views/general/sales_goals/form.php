<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova meta de vendas', 'edit' => 'Alterar meta de vendas', 'view' => 'Meta de vendas'][$method] ?? '';

/** Lista da meta (vendedores, departamentos, transações): cabeçalho com total e botão, tabela e ajuda. */
$lista = fn(string $id, string $titulo, string $botao, string $colunaValor, string $ajuda) => '<div class="card">
    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
        <h2 class="card-title mr-auto">' . $titulo . ' <small class="text-muted" id="resumo_' . $id . '"></small></h2>
        ' . ($leitura ? '' : '<button type="button" class="btn btn-sm btn-outline-primary btn-adicionar" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>') . '
    </div>
    <div class="card-body">
        <div class="table-responsive"><table class="table table-sm grid-padrao lista-meta mb-1">
            <thead><tr><th style="width:6rem">Código</th><th>Nome</th>' . ($colunaValor ? '<th class="text-right" style="width:12rem">' . $colunaValor . '</th>' : '') . '<th style="width:3rem"></th></tr></thead>
            <tbody id="lista_' . $id . '"></tbody>
        </table></div>
        <p class="ajuda mb-0">' . $ajuda . '</p>
    </div>
</div>';
?>

<style>
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .lista-meta td { vertical-align: middle; }
    .lista-meta .valor-meta { max-width: 11rem; margin-left: auto; }
    .periodo-A { color: #1d7a3e; font-weight: 600; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_meta"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('393.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('393.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('393.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('393.03', 'data-aviso-ativar') ?> <?= bloqueio_permissao('393.03', 'data-aviso-inativar') ?> <?= bloqueio_permissao('393.06', 'data-aviso-dashboard') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Meta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: META NOVEMBRO" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="ativo">Situação</label>
                                <select id="ativo" class="form-control" data-segmentos <?= $bloqueio ?>>
                                    <option value="S" selected>Ativa</option>
                                    <option value="N">Inativa</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_inicial" class="obrigatorio">Data inicial</label>
                                <input type="date" id="data_inicial" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_final" class="obrigatorio">Data final</label>
                                <input type="date" id="data_final" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="filial">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>></select>
                                <div class="ajuda">Na meta de uma empresa só entram as transações dela.</div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mt-0">A meta não pode se sobrepor a outra da mesma empresa ou de todas as empresas: cada período vale para uma meta só.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">O valor vendido considera</h2></div>
                <div class="card-body">
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="considerar_impostos" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="considerar_impostos">Impostos</label>
                    </div>
                    <div class="custom-control custom-switch mb-2">
                        <input type="checkbox" class="custom-control-input" id="considerar_devolucoes" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="considerar_devolucoes">Devoluções (descontam do vendido)</label>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="considerar_fretes" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="considerar_fretes">Fretes</label>
                    </div>
                </div>
            </div>

            <?= $lista('vendedores', 'Vendedores', 'Adicionar vendedor', 'Meta (R$)', 'O valor que cada vendedor deve vender no período.') ?>
            <?= $lista('departamentos', 'Departamentos', 'Adicionar departamento', 'Meta (R$)', 'O valor que cada departamento deve vender no período.') ?>
            <?= $lista('transacoes', 'Transações', 'Adicionar transação', '', 'As transações cujas vendas contam para a meta. Sem nenhuma, todas contam.') ?>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/sales_goals') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_meta"></div>
                    </div>
                    <a <?= bloqueio_permissao('393.03') ?> href="<?= base_url('general/sales_goals/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar"><i class="fas fa-copy mr-1"></i> Copiar de outra meta</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/sales_goals' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
