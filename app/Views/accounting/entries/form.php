<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = $leitura ? 'Lançamento contábil' : 'Alterar lançamento contábil';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_lancamento"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('164.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao(['164.03', '164.06'], 'data-aviso-integracao') ?>>
    <div class="container-fluid">
        <form id="form-lancamento" novalidate onsubmit="return false">
            <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">

            <div class="alert alert-warning d-none" id="alerta_bloqueio" role="alert"></div>
            <div class="alert alert-info d-none" id="alerta_integracao" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="debito_texto" class="obrigatorio">Conta a débito</label>
                                <div class="input-group">
                                    <input type="hidden" id="debito">
                                    <button type="button" id="debito_texto" class="form-control text-left text-truncate" aria-describedby="ajuda_contas" <?= $bloqueio ?>></button>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-default" id="debito_buscar" title="Buscar a conta a débito"><i class="fa fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="credito_texto" class="obrigatorio">Conta a crédito</label>
                                <div class="input-group">
                                    <input type="hidden" id="credito">
                                    <button type="button" id="credito_texto" class="form-control text-left text-truncate" aria-describedby="ajuda_contas" <?= $bloqueio ?>></button>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-default" id="credito_buscar" title="Buscar a conta a crédito"><i class="fa fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <?php if (!$leitura): ?>
                            <div class="col-12">
                                <div class="ajuda mb-3" id="ajuda_contas">As contas vêm do plano financeiro (só as analíticas) e precisam ser diferentes.</div>
                            </div>
                        <?php endif ?>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" class="form-control text-right" id="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="historico_texto">Histórico padrão</label>
                                <div class="input-group">
                                    <input type="hidden" id="historico">
                                    <button type="button" id="historico_texto" class="form-control text-left text-truncate" <?= $bloqueio ?>></button>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-default" id="historico_buscar" title="Buscar o histórico padrão"><i class="fa fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="complemento">Complemento</label>
                                <textarea class="form-control" id="complemento" rows="3" maxlength="2000" <?= $bloqueio ?>></textarea>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Em branco, o lançamento grava a descrição do histórico padrão (ou um ponto, sem histórico), como no SAX desktop.</div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_contas"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
                    <h2 class="card-title mr-auto">Lote</h2>
                    <a href="#" class="btn btn-outline-secondary btn-sm d-none" id="link_lote"><i class="fas fa-layer-group mr-1"></i> Abrir o lote</a>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Lote</label><div class="form-control-plaintext" id="info_lote">—</div></div></div>
                        <div class="col-6 col-lg-4"><div class="form-group"><label>Empresa</label><div class="form-control-plaintext" id="info_empresa">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Data do lançamento</label><div class="form-control-plaintext" id="info_data">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Competência</label><div class="form-control-plaintext" id="info_competencia">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Situação</label><div class="form-control-plaintext" id="info_situacao">—</div></div></div>
                        <div class="col-12 col-lg-6"><div class="form-group"><label>Histórico do lote</label><div class="form-control-plaintext" id="info_historico_lote">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Origem</label><div class="form-control-plaintext" id="info_origem">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Total do lote</label><div class="form-control-plaintext" id="info_total_lote">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Exportação do lançamento</label><div class="form-control-plaintext" id="info_exportacao">—</div></div></div>
                    </div>
                </div>
            </div>

            <div class="card d-none" id="card_titulo">
                <div class="card-header"><h2 class="card-title" id="titulo_card_titulo">Título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Código</label><div class="form-control-plaintext" id="info_titulo">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Documento</label><div class="form-control-plaintext" id="info_documento">—</div></div></div>
                        <div class="col-12 col-lg-4"><div class="form-group"><label id="rotulo_pessoa">Cliente / fornecedor</label><div class="form-control-plaintext" id="info_pessoa">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Vencimento</label><div class="form-control-plaintext" id="info_vencimento">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Valor do título</label><div class="form-control-plaintext" id="info_valor_titulo">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Baixa</label><div class="form-control-plaintext" id="info_baixa">—</div></div></div>
                        <div class="col-6 col-lg-2"><div class="form-group"><label>Tipo</label><div class="form-control-plaintext" id="info_tipo">—</div></div></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lançamentos do lote</h2></div>
                <div class="card-body pt-2">
                    <div class="lote-lancamentos" id="lista_lancamentos" aria-live="polite"></div>
                    <div class="lote-total" id="total_lancamentos"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/entries') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('accounting/entries/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/entries') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
