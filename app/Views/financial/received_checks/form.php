<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$titulo = ['create' => 'Novo cheque recebido', 'edit' => 'Alterar cheque recebido', 'view' => 'Cheque recebido'][$method] ?? '';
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

<div class="content tela" <?= bloqueio_permissao('103.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('103.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('103.06', 'data-aviso-devolver') ?> <?= bloqueio_permissao('103.06', 'data-aviso-desfazer') ?>
    <?= bloqueio_permissao('103.06', 'data-aviso-trocar') ?> <?= bloqueio_permissao('103.07', 'data-aviso-origem_destino') ?>
    <?= bloqueio_permissao('103.08', 'data-aviso-cancelar_desconto') ?> <?= bloqueio_permissao('103.08', 'data-aviso-estornar_cancelamento') ?>
    <?= bloqueio_permissao('103.09', 'data-aviso-exportar_rgbsys') ?> <?= bloqueio_permissao('001.01', 'data-aviso-cliente') ?>
    data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-light border d-none" id="aviso_campos" role="status"></div>
            <div class="alert alert-info d-none" id="aviso_caixa" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cheque</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="form-group">
                            <label for="cmc7">Leitura do cheque (CMC7)</label>
                            <div class="input-group">
                                <div class="input-group-prepend"><span class="input-group-text"><i class="fas fa-barcode" aria-hidden="true"></i></span></div>
                                <input type="text" id="cmc7" class="form-control" autocomplete="off" placeholder="Passe o cheque no leitor ou digite a linha de números do rodapé">
                            </div>
                            <div class="ajuda">Preenche banco, agência, conta e número. Também dá para digitar cada campo abaixo.</div>
                        </div>
                    <?php endif ?>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="cliente_texto" class="obrigatorio">Cliente</label>
                                <div class="input-group">
                                    <input type="hidden" id="cliente">
                                    <input type="text" id="cliente_texto" class="form-control" readonly placeholder="Clique para escolher o cliente">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Buscar cliente"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="emitente" class="obrigatorio">Emitente</label>
                                <input type="text" id="emitente" class="form-control" maxlength="100" autocomplete="off">
                                <div class="ajuda">Quem assinou o cheque. Vem com o nome do cliente; troque se o cheque for de terceiro.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="banco" class="obrigatorio">Banco</label>
                                <div class="input-group">
                                    <input type="text" id="banco" class="form-control" maxlength="5" autocomplete="off" placeholder="000-0" inputmode="numeric">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="banco" data-campo="banco_busca" title="Buscar banco"><i class="fas fa-search"></i></button></div>
                                    <input type="hidden" id="banco_busca">
                                    <input type="hidden" id="banco_busca_texto">
                                </div>
                                <div class="ajuda" id="banco_nome">Com 3 dígitos o dígito verificador é calculado.</div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="agencia" class="obrigatorio">Agência</label>
                                <input type="text" id="agencia" class="form-control" maxlength="10" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="conta" class="obrigatorio">Conta</label>
                                <input type="text" id="conta" class="form-control" maxlength="20" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="numero" class="obrigatorio">Número do cheque</label>
                                <input type="text" id="numero" class="form-control" maxlength="20" autocomplete="off">
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor (R$)</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" maxlength="16">
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control">
                                <div class="ajuda">Bom para depósito em.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6" id="grupo_conta_origem">
                            <div class="form-group">
                                <label for="conta_origem_texto" class="obrigatorio" id="rotulo_conta_origem">Conta ou caixa de origem</label>
                                <div class="input-group">
                                    <input type="hidden" id="conta_origem">
                                    <input type="text" id="conta_origem_texto" class="form-control" readonly placeholder="Clique para escolher" data-busca="conta" data-campo="conta_origem">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="conta" data-campo="conta_origem" title="Buscar conta"><i class="fas fa-search"></i></button></div>
                                </div>
                                <div class="ajuda">Onde o cheque entrou. Com o seu caixa aberto, ele entra no caixa.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row d-none" id="grupo_empresa">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial">Empresa do cheque</label>
                                <select id="filial" class="form-control"><option value="0">(Nenhuma)</option></select>
                                <div class="ajuda">Parâmetro "Empresa no cheque descontado" ligado.</div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="historico">Histórico</label>
                        <textarea id="historico" class="form-control" rows="2" maxlength="5000"></textarea>
                    </div>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Situação, origem e destino</h2></div>
                    <div class="card-body" id="resumo_cheque">—</div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/received_checks') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_cheque"></div>
                    </div>
                    <a href="#" class="btn btn-primary d-none" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/received_checks' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<style>
    #modal-acao-registro .obrigatorio::after { content: " *"; color: #dc3545; }
</style>
<?= $this->endSection() ?>
