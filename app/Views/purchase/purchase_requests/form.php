<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova solicitação de compra', 'edit' => 'Editar solicitação de compra', 'view' => 'Solicitação de compra'][$method] ?? 'Solicitação de compra';
$avisos = [
    'alterar' => '343.03', 'atender' => '343.06', 'rejeitar' => '343.06', 'aguardar' => '343.06', 'excluir' => '343.04',
    'cotacao' => '029.02', 'abrir-cotacao' => '029.01', 'ver-produto' => '009.01', 'outro' => '343.07',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<style>
    /* Produtos da solicitação: um cartão por produto (a inclusão aceita vários; cada um vira uma solicitação) */
    .item-solicitacao { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-solicitacao .form-group { margin-bottom: .5rem; }
    .item-solicitacao .is-solicitacao-aviso { font-size: .8rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="solicitacao_subtitulo"><?= $method == 'create' ? 'O que precisa ser comprado, quanto e para quando' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_solicitacao"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-solicitacao" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-light border d-none" id="aviso_situacao" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da solicitação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Empresa que vai comprar (e receber) os produtos.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-5">
                            <div class="form-group">
                                <label for="solicitante-texto" class="obrigatorio">Solicitante</label>
                                <div class="input-group">
                                    <input type="hidden" id="solicitante_id">
                                    <span id="solicitante-texto" class="form-control<?= $leitura ? ' bg-light' : '' ?>" tabindex="0" role="button" aria-label="Solicitante"></span>
                                    <?php if (! $leitura): ?>
                                        <div class="input-group-append"><button type="button" id="solicitante-buscar" class="btn btn-default" title="Escolher outro solicitante"><i class="fa fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Quem precisa da compra: recebe o aviso quando ela for atendida ou rejeitada.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="data">Data</label>
                                <input type="date" id="data" class="form-control" disabled>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2></div>
                <div class="card-body pb-2">
                    <div id="lista_itens"></div>
                    <?php if ($method == 'create'): ?>
                        <p class="ajuda mb-2">Cada produto vira uma solicitação. A observação é obrigatória: conte para que é a compra.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card d-none" id="card_andamento">
                    <div class="card-header"><h2 class="card-title">Andamento</h2></div>
                    <div class="card-body pb-1" id="andamento"></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/purchase_requests') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('343.03') ?> href="<?= base_url('purchase/purchase_requests/edit/' . $id) ?>" id="btn_editar" class="btn btn-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/purchase_requests' . (isset($id) ? '/view/' . $id : '')) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
