<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo lote de lançamentos', 'edit' => 'Editar lote', 'view' => 'Lote de lançamentos'][$method] ?? 'Lote de lançamentos';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_lote"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('164.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao(['164.03', '164.06'], 'data-aviso-integracao') ?> <?= bloqueio_permissao('164.05', 'data-aviso-relatorio') ?>>
    <div class="container-fluid">
        <form id="form-lote" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-warning d-none" id="alerta_bloqueio" role="alert"></div>
            <div class="alert alert-info d-none" id="alerta_integracao" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Lote</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial" <?= $bloqueio ?>>
                                    <option value="">Selecione a empresa</option>
                                </select>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Só aparecem as empresas liberadas para você (Colaboradores &gt; Liberação de filial).</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-4">
                            <div class="form-group">
                                <label for="competencia" class="obrigatorio">Competência</label>
                                <select class="form-control" id="competencia" name="competencia" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Só as abertas aceitam lançamentos (Contábil &gt; Competências).</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_lancamento" class="obrigatorio">Data do lançamento</label>
                                <input type="date" class="form-control" id="data_lancamento" name="data_lancamento" min="1901-01-01" max="2099-12-31" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-9">
                            <div class="form-group">
                                <label for="historico" class="obrigatorio">Histórico do lote</label>
                                <input type="text" class="form-control" id="historico" name="historico" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-3">
                            <div class="form-group">
                                <label for="total_conferencia">Total de conferência</label>
                                <input type="text" class="form-control text-right" id="total_conferencia" name="total_conferencia" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Opcional: o total dos documentos, para conferir com a soma dos lançamentos ao salvar.</div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_competencia"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
                    <h2 class="card-title mr-auto">Lançamentos</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-primary btn-sm" id="btn_incluir_lancamento"><i class="fas fa-plus mr-1"></i> Incluir lançamento</button>
                    <?php endif ?>
                </div>
                <div class="card-body pt-2">
                    <div class="lote-lancamentos" id="lista_lancamentos" aria-live="polite"></div>
                    <div class="lote-total" id="total_lancamentos"></div>
                    <?php if (!$leitura): ?>
                        <div class="ajuda mt-2">Cada lançamento debita uma conta e credita outra pelo mesmo valor. As contas vêm do plano financeiro (só as analíticas) e aparecem com o código contábil.</div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação e origem</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Situação</label><div class="form-control-plaintext" id="info_situacao">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Origem</label><div class="form-control-plaintext" id="info_origem">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Cadastro</label><div class="form-control-plaintext" id="info_cadastro">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Última alteração</label><div class="form-control-plaintext" id="info_alteracao">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Exportados para a contabilidade</label><div class="form-control-plaintext" id="info_exportados">—</div></div></div>
                            <div class="col-6 col-lg-3"><div class="form-group"><label>Recalculado em</label><div class="form-control-plaintext" id="info_recalculo">—</div></div></div>
                        </div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/lots') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a href="<?= base_url('accounting/lots/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/lots') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>

<?php if (!$leitura): ?>
    <?php // Dentro da .tela: o padrão das telas (asterisco dos obrigatórios, alturas) vale também no modal ?>
    <div class="modal fade" id="modal_lancamento" tabindex="-1" role="dialog" aria-labelledby="titulo_lancamento" aria-hidden="true">
        <div class="modal-dialog modal-lg" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="titulo_lancamento">Lançamento</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body">
                    <div class="alert alert-info small d-none" id="lanc_integracao"></div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="lanc_debito_texto" class="obrigatorio">Conta a débito</label>
                                <div class="input-group">
                                    <input type="hidden" id="lanc_debito">
                                    <button type="button" id="lanc_debito_texto" class="form-control text-left text-truncate" aria-describedby="ajuda_contas"></button>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-default" id="lanc_debito_buscar" title="Buscar a conta a débito"><i class="fa fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="lanc_credito_texto" class="obrigatorio">Conta a crédito</label>
                                <div class="input-group">
                                    <input type="hidden" id="lanc_credito">
                                    <button type="button" id="lanc_credito_texto" class="form-control text-left text-truncate" aria-describedby="ajuda_contas"></button>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-default" id="lanc_credito_buscar" title="Buscar a conta a crédito"><i class="fa fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="ajuda mb-3" id="ajuda_contas">As contas vêm do plano financeiro (só as analíticas ativas) e precisam ser diferentes.</div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="lanc_valor" class="obrigatorio">Valor</label>
                                <input type="text" class="form-control text-right" id="lanc_valor" inputmode="decimal" autocomplete="off" placeholder="0,00">
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="lanc_historico_texto">Histórico padrão</label>
                                <div class="input-group">
                                    <input type="hidden" id="lanc_historico">
                                    <button type="button" id="lanc_historico_texto" class="form-control text-left text-truncate"></button>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-default" id="lanc_historico_buscar" title="Buscar o histórico padrão"><i class="fa fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group mb-0">
                                <label for="lanc_complemento">Complemento</label>
                                <textarea class="form-control" id="lanc_complemento" rows="3" maxlength="2000"></textarea>
                                <div class="ajuda">Em branco, o lançamento grava a descrição do histórico padrão (ou um ponto, sem histórico), como no SAX desktop.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline-secondary mr-auto" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-outline-primary" id="lanc_salvar_outro"><i class="fas fa-plus mr-1"></i> Confirmar e incluir outro</button>
                    <button type="button" class="btn btn-primary" id="lanc_salvar"><i class="fas fa-check mr-1"></i> Confirmar</button>
                </div>
            </div>
        </div>
    </div>
<?php endif ?>
</div>
<?= $this->endSection() ?>
