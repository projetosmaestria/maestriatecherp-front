<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$avisos = [
    'alterar' => '063.03', 'excluir' => '063.04', 'imprimir' => '063.05', 'finalizar' => '063.07', 'reabrir' => '063.08',
    'produto' => '009.01', 'pedido' => '017.01', 'estoque' => '051.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$titulos = ['create' => 'Novo lote de montagem', 'edit' => 'Alterar lote de montagem', 'view' => 'Lote de montagem'];
?>

<style>
    /* Produtos do lote: um cartão por produto, com a composição */
    .item-lote { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-lote .form-group { margin-bottom: .5rem; }
    .item-lote .comp-lote td { vertical-align: middle; }
    .item-lote .comp-lote input { max-width: 9rem; margin-left: auto; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($titulos[$method] ?? $titulos['view']) ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="lote_subtitulo"><?= $method === 'create' ? 'Ao finalizar o lote, os produtos montados entram no estoque do setor e os componentes saem dele' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_lote"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-chave-preferencias="<?= esc($chave_preferencias, 'attr') ?>">
    <div class="container-fluid">
        <form id="form-lote" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id ?? '') ?>">
            <?php // Data e hora de abertura só com a 063.11 (Alterar data de abertura do lote), como o desktop ?>
            <input type="hidden" id="pode_data" value="<?= has_permission('063.11') ? 'S' : 'N' ?>">
            <div class="card card-body py-2 mb-3 d-none" id="aviso_situacao" role="status"></div>

            <?php if ($leitura): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do lote</h2></div>
                    <div class="card-body pb-1" id="dados_lote">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produtos a montar <small class="text-muted" id="resumo_itens"></small></h2></div>
                    <div class="card-body pb-1" id="itens_lote"></div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Movimentos de estoque</h2></div>
                    <div class="card-body pb-1" id="movimentos_lote"></div>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do lote</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="setor" class="obrigatorio">Setor de origem</label>
                                    <select id="setor" class="form-control"><option value="">Selecione</option></select>
                                    <div class="ajuda">Onde o produto montado entra e de onde os componentes saem ao finalizar.</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="data_abertura">Data de abertura</label>
                                    <input type="date" id="data_abertura" class="form-control">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="hora_abertura">Hora</label>
                                    <input type="time" id="hora_abertura" class="form-control">
                                </div>
                            </div>
                            <div class="col-12 col-xl-4">
                                <div class="ajuda mt-xl-4" id="ajuda_data"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produtos a montar <small class="text-muted" id="resumo_itens"></small></h2></div>
                    <div class="card-body pb-2">
                        <div id="lista_itens"></div>
                        <p class="ajuda mb-2">A composição vem da engenharia do produto × a quantidade (ou da composição personalizada do item do pedido de venda, quando o produto vem de um pedido); ajuste as quantidades, remova ou acrescente componentes só para este lote. Produto ou componente que controla lote/série pede os lotes ao finalizar.</p>
                        <div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                            <button type="button" class="btn btn-light border" id="btn_trazer_necessidades" <?= bloqueio_permissao('335.01') ?> title="Itens de pedidos de venda do setor do lote que precisam ser montados (Necessidades de montagem)"><i class="fas fa-tasks mr-1"></i> Trazer necessidades</button>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Responsáveis</h2></div>
                    <div class="card-body pb-2">
                        <div id="lista_responsaveis" class="d-flex flex-wrap mb-2" style="gap:.5rem"></div>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_responsavel"><i class="fas fa-user-plus mr-1"></i> Adicionar responsável</button>
                        <div class="ajuda">Quem monta o lote. O mesmo colaborador não se repete.</div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method !== 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/assembly_batch') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('063.03') ?> href="<?= base_url('purchase/assembly_batch/edit/' . (int) ($id ?? 0)) ?>" id="btn_editar" class="btn btn-outline-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <button <?= bloqueio_permissao('063.07') ?> type="button" id="btn_finalizar" class="btn btn-primary d-none"><i class="fas fa-check-double mr-1"></i> Finalizar</button>
                <?php else: ?>
                    <a href="<?= base_url('purchase/assembly_batch' . ($method === 'edit' ? '/view/' . (int) $id : '')) ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
