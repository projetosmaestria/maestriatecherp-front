<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Talões de cheques</h1>
                <small class="text-muted">Cadastre de uma vez as folhas de um talão novo. Elas ficam em aberto em Cheques emitidos, prontas para o uso nos pagamentos.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-taloes-de-cheques', 'o cadastro de talões de cheques') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-talao" novalidate onsubmit="return false">

            <div class="card">
                <div class="card-header"><h2 class="card-title">Talão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-xl-6">
                            <div class="form-group">
                                <label for="conta-texto" class="obrigatorio">Conta</label>
                                <div class="input-group">
                                    <input type="hidden" id="conta" name="conta">
                                    <span id="conta-texto" class="form-control" tabindex="0" role="button" aria-label="Escolher a conta"></span>
                                    <div class="input-group-append">
                                        <button type="button" id="conta-buscar" class="btn btn-default" title="Buscar conta">
                                            <i class="fa fa-search"></i>
                                        </button>
                                    </div>
                                </div>
                                <div class="ajuda">Só aparecem as contas ativas que não são caixa e que estão liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-xl-3">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data de cadastro</label>
                                <input type="date" class="form-control" id="data" name="data">
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="primeiro" class="obrigatorio">Primeiro cheque</label>
                                <input type="text" class="form-control text-right" id="primeiro" name="primeiro" inputmode="numeric" maxlength="10" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="ultimo" class="obrigatorio">Último cheque</label>
                                <input type="text" class="form-control text-right" id="ultimo" name="ultimo" inputmode="numeric" maxlength="10" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="quantidade">Quantidade</label>
                                <input type="text" class="form-control text-right" id="quantidade" readonly tabindex="-1">
                                <div class="ajuda">Calculada pelo primeiro e o último cheque (até 500 por vez).</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center justify-content-between flex-wrap">
                    <h2 class="card-title">Cheques do talão</h2>
                    <button type="button" id="btn_listar" class="btn btn-outline-secondary btn-sm ml-auto">
                        <i class="fas fa-list-ol mr-1"></i> Listar cheques
                    </button>
                </div>
                <div class="card-body">
                    <div id="resumo_talao" class="tela-resumo tn-resumo mb-2" aria-live="polite">
                        Informe a conta e a sequência e clique em "Listar cheques" para conferir antes de gravar.
                    </div>
                    <div class="table-responsive">
                        <table class="table grid-padrao" id="grid_talao" hidden>
                            <thead>
                                <tr>
                                    <th>Número</th>
                                    <th>Banco</th>
                                    <th>Agência</th>
                                    <th>Conta corrente</th>
                                    <th>Situação</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('financial/home') ?>" class="btn btn-outline-secondary">Cancelar</a>
                <button type="button" id="btn_gravar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Gravar talão</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
