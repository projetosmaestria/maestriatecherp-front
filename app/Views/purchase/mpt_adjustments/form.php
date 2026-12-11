<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$avisos = ['estornar' => '324.02', 'cliente' => '001.01', 'fornecedor' => '002.01', 'nota' => '033.01', 'produto' => '009.01', 'estoque' => '049.02'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
$usuario = session()->get('user_data') ?? [];
?>

<style>
    /* Produtos do acerto: um cartão por produto (cada linha vira um movimento) */
    .item-acerto { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-acerto .form-group { margin-bottom: .5rem; }
    .item-acerto .item-saldo { font-size: .85rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $leitura ? 'Movimento MPT <small class="text-muted">nº ' . esc($id) . '</small>' : 'Novo acerto MPT' ?></h1>
                <p id="acerto_subtitulo"><?= $leitura ? '' : 'Entrada ou saída no saldo de mercadoria em poder de um cliente ou fornecedor, sem nota' ?></p>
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
                    <div class="card-header"><h2 class="card-title">Dados do movimento</h2></div>
                    <div class="card-body pb-1" id="dados_acerto">
                        <div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div>
                    </div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php else: ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Dados do acerto</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-4 col-xl-3">
                                <div class="form-group">
                                    <label for="cli_for" class="obrigatorio">Mercadoria de</label>
                                    <select id="cli_for" class="form-control" data-segmentos>
                                        <option value="C"<?= ($tipo ?? 'C') === 'C' ? ' selected' : '' ?>>Cliente</option>
                                        <option value="F"<?= ($tipo ?? 'C') === 'F' ? ' selected' : '' ?>>Fornecedor</option>
                                    </select>
                                </div>
                            </div>
                            <div class="col-12 col-md-8 col-xl-5">
                                <div class="form-group">
                                    <label for="terceiro" class="obrigatorio" id="terceiro_rotulo">Cliente</label>
                                    <div class="input-group">
                                        <span id="terceiro" class="form-control text-truncate" tabindex="0" role="button"><span class="text-muted">Escolher</span></span>
                                        <div class="input-group-append"><button type="button" class="btn btn-default" id="btn_buscar_terceiro" title="Escolher"><i class="fa fa-search"></i></button></div>
                                    </div>
                                    <div class="ajuda">O saldo de cada produto é o deste cliente ou fornecedor.</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-xl-2">
                                <div class="form-group">
                                    <label for="data" class="obrigatorio">Data</label>
                                    <input type="date" id="data" class="form-control">
                                </div>
                            </div>
                            <div class="col-6 col-md-4 col-xl-2">
                                <div class="form-group">
                                    <label for="usuario">Responsável</label>
                                    <input type="text" id="usuario" class="form-control" value="<?= esc($usuario['nome'] ?? '') ?>" disabled>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="form-group">
                                    <label for="historico" class="obrigatorio">Histórico</label>
                                    <textarea id="historico" class="form-control" rows="2" maxlength="255" placeholder="Ex.: conferência do R.M.A., peça devolvida após o conserto"></textarea>
                                    <div class="ajuda">O motivo do acerto (até 255 caracteres). Vale para todos os produtos desta gravação.</div>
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
                        <p class="ajuda mb-2">Cada produto vira um movimento (com número próprio). Entrada soma ao saldo do cliente ou fornecedor e saída subtrai, como nas notas. A quantidade é na unidade base do produto.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header"><h2 class="card-title">Estoque</h2></div>
                    <div class="card-body pb-1">
                        <div class="row align-items-end">
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input" id="acertar_estoque">
                                        <label class="custom-control-label" for="acertar_estoque">Acertar também o estoque</label>
                                    </div>
                                    <div class="ajuda">Grava junto um acerto de estoque no mesmo sentido (entrada ou saída) no setor escolhido, como o SAX desktop oferecia. Precisa da permissão de Acertos de estoque. Produto que controla lote/série não entra: acerte o estoque dele na tela Acertos de estoque.</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6 col-lg-4 d-none" id="grupo_setor">
                                <div class="form-group">
                                    <label for="setor" class="obrigatorio">Setor do estoque</label>
                                    <select id="setor" class="form-control"><option value="">Selecione</option></select>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/mpt_adjustments') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <button <?= bloqueio_permissao('324.02') ?> type="button" id="btn_estornar" class="btn btn-primary d-none"><i class="fas fa-undo mr-1"></i> Estornar</button>
                <?php else: ?>
                    <a href="<?= base_url('purchase/mpt_adjustments') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
