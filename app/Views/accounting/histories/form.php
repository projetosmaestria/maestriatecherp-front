<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo histórico contábil', 'edit' => 'Editar histórico contábil', 'view' => 'Histórico contábil'][$method] ?? 'Histórico contábil';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('164.01', 'data-aviso-lancamentos') ?> <?= bloqueio_permissao('122.01', 'data-aviso-contas') ?> <?= bloqueio_permissao('460.01', 'data-aviso-imobiliaria') ?>>
    <div class="container-fluid">
        <form id="form-historico" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Histórico</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="255" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Texto que aparece no lançamento contábil (ex.: Pagamento a fornecedores). Não pode se repetir.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-4">
                            <div class="form-group">
                                <label for="cod_relacional">Código relacional</label>
                                <input type="text" class="form-control" id="cod_relacional" name="cod_relacional" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?>
                                    <div class="ajuda">Código deste histórico no sistema da contabilidade, enviado na exportação contábil.</div>
                                <?php endif ?>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="imprimir_descricao" name="imprimir_descricao" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="imprimir_descricao">Imprimir a descrição antes do complemento</label>
                                </div>
                                <div class="ajuda">Na integração contábil (baixas do contas a pagar e a receber e arquivo retorno da imobiliária), o lançamento gerado começa com a descrição deste histórico, seguida do texto do movimento. Desligado, o lançamento leva só o texto do movimento.</div>
                            </div>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_relacional"></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Onde é usado</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Lançamentos contábeis</label>
                                    <div class="form-control-plaintext" id="uso_lancamentos">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Lotes contábeis</label>
                                    <div class="form-control-plaintext" id="uso_lotes">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Históricos por serviço da imobiliária</label>
                                    <div class="form-control-plaintext" id="uso_imobiliaria">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-lg-3">
                                <div class="form-group">
                                    <label>Cadastro</label>
                                    <div class="form-control-plaintext" id="datas">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label>Contas movimento</label>
                                    <div id="uso_contas" class="form-control-plaintext">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-lg-6">
                                <div class="form-group">
                                    <label>Parâmetros da integração contábil</label>
                                    <div id="uso_parametros" class="form-control-plaintext">—</div>
                                </div>
                            </div>
                        </div>
                        <div class="ajuda mb-3" id="uso_aviso">Lançamentos, lotes e parâmetros contam só as empresas liberadas para você. Histórico em uso não pode ser excluído.</div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/histories') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a href="<?= base_url('accounting/histories/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/histories') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
