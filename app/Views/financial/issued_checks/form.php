<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => 'Novo cheque emitido', 'edit' => 'Alterar cheque emitido', 'view' => 'Cheque emitido'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_numero"></small></h1>
            </div>
            <div class="tela-acoes" id="selos_cheque"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('117.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('117.02', 'data-aviso-preencher') ?>
    <?= bloqueio_permissao('117.04', 'data-aviso-excluir') ?> <?= bloqueio_permissao('117.06', 'data-aviso-descontar') ?>
    <?= bloqueio_permissao('117.07', 'data-aviso-cancelar') ?> <?= bloqueio_permissao('117.09', 'data-aviso-destino') ?>
    <?= bloqueio_permissao('117.10', 'data-aviso-devolver') ?> <?= bloqueio_permissao('117.10', 'data-aviso-reapresentar') ?>
    <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?> <?= bloqueio_permissao('117.08', 'data-aviso-imprimir') ?>
    data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-folha="<?= (int) ($folha ?? 0) ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-light border d-none" id="aviso_campos" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Folha do talão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-7">
                            <div class="form-group">
                                <label for="conta_texto" class="obrigatorio">Conta</label>
                                <div class="input-group">
                                    <input type="hidden" id="conta">
                                    <input type="text" id="conta_texto" class="form-control" readonly placeholder="Clique para escolher a conta do talão">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarConta" title="Buscar conta"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Contas com talão liberadas para você (Colaboradores &gt; Contas do colaborador).</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="folha" class="obrigatorio">Número do cheque</label>
                                <select id="folha" class="form-control"><option value="">Escolha a conta</option></select>
                                <div class="ajuda" id="ajuda_folha">Folhas em branco do talão (cadastradas em Talões de cheques).</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cheque</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="fornecedor_texto" class="obrigatorio" id="rotulo_favorecido">Fornecedor</label>
                                <div class="input-group">
                                    <input type="hidden" id="fornecedor">
                                    <input type="text" id="fornecedor_texto" class="form-control" readonly placeholder="Clique para escolher o fornecedor">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarFornecedor" title="Buscar fornecedor"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor (R$)</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16">
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="emissao">Emissão</label>
                                <input type="date" id="emissao" class="form-control">
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control">
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="plano_texto" class="obrigatorio">Plano financeiro</label>
                                <div class="input-group">
                                    <input type="hidden" id="plano">
                                    <input type="text" id="plano_texto" class="form-control" readonly placeholder="Clique para escolher" data-busca="plano" data-campo="plano">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="plano" data-campo="plano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Do lançamento de débito na conta.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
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
                        <label for="historico">Histórico</label>
                        <textarea id="historico" class="form-control" rows="2" maxlength="230"></textarea>
                        <div class="ajuda"><span id="historico_qtd">0</span> de 230 caracteres. Vazio: "Pagamento do Fornecedor: código/nome", como no desktop.</div>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação e lançamento</h2></div>
                    <div class="card-body" id="resumo_cheque">—</div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/issued_checks') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Ocorrências</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_cheque"></div>
                    </div>
                    <a href="#" class="btn btn-primary d-none" id="btn_editar"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/issued_checks' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> <?= $novo ? 'Gravar cheque' : 'Salvar' ?></button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<style>
    #modal-acao-registro .obrigatorio::after { content: " *"; color: #dc3545; }
</style>
<?= $this->endSection() ?>
