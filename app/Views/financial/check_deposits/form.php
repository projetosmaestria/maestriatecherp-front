<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => 'Novo depósito de cheques', 'edit' => 'Alterar depósito de cheques', 'view' => 'Depósito de cheques'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="tela-acoes" id="selos_deposito"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('126.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('126.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('126.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('126.06', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('103.01', 'data-aviso-cheque') ?>
    data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Depósito</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data_deposito" class="obrigatorio">Data do depósito</label>
                                <input type="date" id="data_deposito" class="form-control">
                                <div class="ajuda">Os cheques saem da carteira nesta data e os créditos entram na conta nela.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3" id="grupo_empresa">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control"></select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="conta_texto" class="obrigatorio">Conta do depósito</label>
                                <div class="input-group">
                                    <input type="hidden" id="conta">
                                    <input type="text" id="conta_texto" class="form-control" readonly placeholder="Clique para escolher" data-busca="conta" data-campo="conta">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="conta" data-campo="conta" title="Buscar conta"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Conta bancária onde os cheques foram depositados (caixas não entram).</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="plano_texto" class="obrigatorio">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="hidden" id="plano">
                                    <input type="text" id="plano_texto" class="form-control" readonly placeholder="Clique para escolher" data-busca="plano" data-campo="plano">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="plano" data-campo="plano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Plano dos créditos lançados na conta ao efetuar.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="centro_texto">Centro de custo</label>
                                <div class="input-group">
                                    <input type="hidden" id="centro">
                                    <input type="text" id="centro_texto" class="form-control" readonly placeholder="Opcional" data-busca="centro" data-campo="centro">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="centro" data-campo="centro" title="Buscar centro de custo"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="historico" class="obrigatorio">Histórico</label>
                        <textarea id="historico" class="form-control" rows="2" maxlength="5000"></textarea>
                        <div class="ajuda">Vai no lançamento de cada cheque: "Dep. cheque nº 000123, &lt;histórico&gt;".</div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Cheques do depósito</h2>
                    <div class="tela-resumo tn-resumo mb-0" id="total_cheques" aria-live="polite">Nenhum cheque marcado</div>
                </div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="tela-filtros mb-2" id="filtros_cheques">
                            <div class="form-group filtro-largo">
                                <label for="cheques_texto">Buscar cheques em carteira</label>
                                <div class="campo-busca-icone">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="cheques_texto" class="form-control" autocomplete="off" placeholder="Número, agência, conta, emitente, cliente ou valor">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="cheques_vencimento_inicial">Vencimento de</label>
                                <input type="date" id="cheques_vencimento_inicial" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="cheques_vencimento_final">até</label>
                                <input type="date" id="cheques_vencimento_final" class="form-control">
                            </div>
                            <div class="form-group filtro-largo d-none" id="grupo_cheques_filial">
                                <label for="cheques_filial">Empresa do cheque</label>
                                <select id="cheques_filial" class="form-control"><option value="">(Todas)</option></select>
                            </div>
                            <div class="form-group filtro-botoes">
                                <button type="button" class="btn btn-outline-secondary" id="btnMarcarTodos"><i class="far fa-check-square mr-1"></i> Marcar os listados</button>
                                <button type="button" class="btn btn-light border" id="btnDesmarcarTodos"><i class="far fa-square mr-1"></i> Desmarcar todos</button>
                            </div>
                        </div>
                        <div class="ajuda mt-0 mb-2">Aparecem os cheques em carteira que não estão em outro depósito. Marque os que foram ao banco.</div>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-2" id="tabela_cheques">
                            <thead>
                                <tr>
                                    <?php if (!$leitura): ?><th style="width:2.5rem"><span class="sr-only">Marcar</span></th><?php endif ?>
                                    <th>Nº cheque</th>
                                    <th>Cliente / emitente</th>
                                    <th class="d-none d-md-table-cell">Banco / agência / conta</th>
                                    <th class="d-none d-sm-table-cell">Vencimento</th>
                                    <?php if ($leitura): ?><th class="d-none d-lg-table-cell">Lançamento</th><?php endif ?>
                                    <th class="text-right">Valor</th>
                                </tr>
                            </thead>
                            <tbody><tr><td colspan="7" class="text-center text-muted py-3">Carregando...</td></tr></tbody>
                        </table>
                    </div>
                    <div class="ajuda d-none" id="aviso_mais_cheques">Há mais cheques em carteira do que os listados: use a busca ou o vencimento para achar os outros.</div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card d-none" id="card_resumo">
                    <div class="card-header"><h2 class="card-title">Situação</h2></div>
                    <div class="card-body" id="resumo_deposito">—</div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/check_deposits') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_deposito"></div>
                    </div>
                    <a href="#" class="btn btn-primary d-none" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/check_deposits' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar_efetuar" class="btn btn-outline-primary" <?= bloqueio_permissao('126.04') ?>
                        title="Grava e já lança os créditos na conta"><i class="fas fa-check-double mr-1"></i> Salvar e efetuar</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
