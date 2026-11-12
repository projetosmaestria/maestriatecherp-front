<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo tipo de OS', 'edit' => 'Alterar tipo de OS', 'view' => 'Tipo de OS'][$method] ?? '';
?>

<style>
    .lista-status td { vertical-align: middle; }
    .cor-status { display: inline-block; width: .9rem; height: .9rem; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .2); vertical-align: middle; margin-right: .4rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_tipo"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('058.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('058.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Tipo de ordem de serviço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control text-uppercase" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: GARANTIA, EXTERNO, RETORNO. Não se repete.</div>
                            </div>
                        </div>
                    </div>
                    <div class="custom-control custom-switch mb-1">
                        <input type="checkbox" class="custom-control-input" id="exigir_laudo" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="exigir_laudo">Exigir laudo</label>
                    </div>
                    <p class="ajuda mt-0 ml-5">A OS deste tipo só pode ser finalizada com o laudo cadastrado.</p>
                    <div class="custom-control custom-switch mb-1">
                        <input type="checkbox" class="custom-control-input" id="exigir_status" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="exigir_status">Exigir status</label>
                    </div>
                    <p class="ajuda mt-0 ml-5">Cada OS deste tipo recebe a lista de status abaixo, na ordem, para acompanhar o andamento.</p>
                </div>
            </div>

            <div class="card" id="cartao_status">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                    <h2 class="card-title mb-0">Status desta ordem de serviço <small class="text-muted" id="qtd_status"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_adicionar_status"><i class="fas fa-plus mr-1"></i> Adicionar status</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao lista-status mb-1">
                            <thead>
                                <tr>
                                    <th style="width:4rem">Ordem</th><th>Status</th>
                                    <th class="text-center" style="width:8rem">
                                        <?php if ($leitura): ?>Obrigatório<?php else: ?>
                                            <div class="custom-control custom-checkbox d-inline-block"><input type="checkbox" class="custom-control-input" id="obrigatorio_todos">
                                                <label class="custom-control-label" for="obrigatorio_todos" title="Marcar ou desmarcar todos">Obrigatório</label></div>
                                        <?php endif ?>
                                    </th>
                                    <th style="width:3rem"></th>
                                </tr>
                            </thead>
                            <tbody id="lista_status"></tbody>
                        </table>
                    </div>
                    <p class="ajuda mb-0">Os status entram no fim da lista. Ao remover um, os outros mantêm a ordem que já tinham nas OS abertas.</p>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body" id="uso_tipo"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/os_types') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_tipo"></div>
                    </div>
                    <a <?= bloqueio_permissao('058.03') ?> href="<?= base_url('general/os_types/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/os_types' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
