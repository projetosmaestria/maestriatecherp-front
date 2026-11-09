<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$avisos = ['estornar' => '049.02', 'produto' => '009.01', 'movimentacao' => '051.01', 'lotes' => '051.03'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$usuario = session()->get('user_data') ?? [];
?>

<style>
    /* Produtos do acerto: um cartão por produto (cada linha com quantidade vira um acerto) */
    .item-acerto { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-acerto .form-group { margin-bottom: .5rem; }
    .item-acerto .item-saldo { font-size: .85rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $leitura ? 'Acerto de estoque <small class="text-muted">nº ' . esc($id) . '</small>' : 'Novo acerto de estoque' ?></h1>
                <p id="acerto_subtitulo"><?= $leitura ? '' : 'Entrada ou saída avulsa no estoque de um setor: cada produto com quantidade vira um acerto' ?></p>
            </div>
            <div class="tela-acoes" id="selos_acerto"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-acerto" novalidate onsubmit="return false">
            <?php if ($leitura): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
                <div class="card card-body py-2 mb-3 d-none" id="aviso_estorno" role="status"></div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do acerto</h2></div>
                    <div class="card-body pb-1" id="dados_acerto">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Lotes/séries</h2></div>
                    <div class="card-body pb-1" id="lotes_acerto"></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do acerto</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-6 col-xl-4">
                                <div class="form-group">
                                    <label for="setor" class="obrigatorio">Setor</label>
                                    <select id="setor" class="form-control">
                                        <option value="">Selecione</option>
                                    </select>
                                    <div class="ajuda">Setor de estoque que recebe a entrada ou de onde sai o produto. Só aparecem os setores ativos das empresas liberadas para você.</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="data">Data</label>
                                    <input type="text" id="data" class="form-control" disabled>
                                    <div class="ajuda">Data e hora da gravação.</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-xl-2">
                                <div class="form-group">
                                    <label for="usuario">Usuário</label>
                                    <input type="text" id="usuario" class="form-control" value="<?= esc($usuario['nome'] ?? '') ?>" disabled>
                                </div>
                            </div>
                            <div class="col-12 col-xl-4">
                                <div class="form-group">
                                    <label for="historico" class="obrigatorio">Histórico</label>
                                    <textarea id="historico" class="form-control" rows="2" maxlength="900" placeholder="Ex.: inventário do setor, avaria, ajuste da contagem"></textarea>
                                    <div class="ajuda">O motivo do acerto. Vale para todos os produtos desta gravação e é gravado com "ENTRADA" ou "SAÍDA" no fim, como no SAX desktop.</div>
                                    <div class="campo-alerta d-none" id="historico_alerta"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Produtos <small class="text-muted" id="resumo_itens"></small></h2></div>
                    <div class="card-body pb-2">
                        <div id="lista_itens"></div>
                        <p class="ajuda mb-2">Cada produto com quantidade vira um acerto (com número próprio). A quantidade é na unidade padrão de entrada (entrada) ou de saída (saída) do produto. Produto que controla lote/série pede os lotes. Na grade, os produtos sem quantidade ficam de fora.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                        <button type="button" class="btn btn-light border" id="btn_carregar_grade"><i class="fas fa-th mr-1"></i> Carregar grade</button>
                    </div>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/stock_adjustments') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <button <?= bloqueio_permissao('049.02') ?> type="button" id="btn_estornar" class="btn btn-primary d-none"><i class="fas fa-undo mr-1"></i> Estornar</button>
                <?php else: ?>
                    <a href="<?= base_url('purchase/stock_adjustments') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
