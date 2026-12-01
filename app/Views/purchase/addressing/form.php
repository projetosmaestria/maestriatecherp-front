<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
// Edição só com Vincular produtos (1039.06): a identificação fica travada e só os produtos mudam
$bloqueio = $leitura || ($method == 'edit' && !$permissoes['pode_alterar']) ? 'disabled' : '';
$titulo = ['create' => 'Novo endereço', 'edit' => 'Editar endereço', 'view' => 'Endereço'][$method] ?? 'Endereço';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1039.06', 'data-aviso-vincular') ?> <?= bloqueio_permissao('1039.07', 'data-aviso-repor') ?>
    data-modo="<?= esc($method, 'attr') ?>" data-pode-alterar="<?= $permissoes['pode_alterar'] ? 1 : 0 ?>" data-pode-vincular="<?= $permissoes['pode_vincular'] ? 1 : 0 ?>">
    <div class="container-fluid">
        <form id="form-endereco" novalidate onsubmit="return false">
            <input type="hidden" name="id" id="id" value="<?= esc($id ?? '') ?>">

            <?php if ($method == 'edit' && !$permissoes['pode_alterar']): ?>
                <div class="alert alert-light border mb-3">
                    <i class="fas fa-lock text-muted mr-1"></i> Você pode alterar só os produtos deste endereço. Para mudar a identificação, peça a permissão
                    <b>Alterar (1039.03)</b> em Cadastros &gt; Colaboradores &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Estoque &gt; 1039 - Endereços.
                </div>
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Endereço</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" placeholder="Ex.: A1-2" <?= $bloqueio ?>>
                                <div class="ajuda">Nome que aparece na etiqueta e na separação; não pode repetir na mesma empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="id_setor" class="obrigatorio">Setor de endereçamento</label>
                                <select class="form-control" id="id_setor" name="id_setor" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda" id="ajuda_setor">A área, o setor de estoque e a empresa vêm do setor escolhido.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="area_nome">Área</label>
                                <input type="text" class="form-control" id="area_nome" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="setor_estoque_nome">Setor de estoque</label>
                                <input type="text" class="form-control" id="setor_estoque_nome" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="empresa_nome">Empresa</label>
                                <input type="text" class="form-control" id="empresa_nome" readonly tabindex="-1">
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="seta">Seta</label>
                                <select class="form-control" id="seta" name="seta" <?= $bloqueio ?>>
                                    <option value="">Sem seta</option>
                                    <?php foreach ($setas as $valor => $nome): ?>
                                        <option value="<?= esc($valor, 'attr') ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">Direção impressa na etiqueta do endereço (indica a prateleira de cima, de baixo...).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group pt-md-4">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Endereço ativo</label>
                                </div>
                                <div class="ajuda">Endereço inativo não aparece na separação de pedidos e não pode receber pedidos de reposição.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Produtos do endereço (antiga tela "Vincular produtos"): gravados juntos, em transação, ao salvar -->
            <div class="card" id="produtos">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h2 class="card-title">Produtos do endereço <small class="text-muted ml-1" id="resumo_produtos"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" <?= $permissoes['pode_vincular'] ? 'id="btn_adicionar_produto"' : bloqueio_permissao('1039.06') ?>>
                            <i class="fas fa-plus mr-1"></i> Adicionar produto
                        </button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div class="alert alert-light border py-2 d-none" id="aviso_exige"><i class="fas fa-info-circle text-primary mr-1"></i>A área deste endereço exige quantidade mínima e máxima para os produtos incluídos ou alterados.</div>
                    <div class="row d-none grid-subtitulo border-bottom pb-1" id="cabecalho_produtos">
                        <div class="col-md-5">Produto</div>
                        <div class="col-md-2 text-right">Mínimo</div>
                        <div class="col-md-2 text-right">Máximo</div>
                        <div class="col-md-2 text-center">Principal</div>
                        <div class="col-md-1"></div>
                    </div>
                    <div class="list-group list-group-flush" id="lista_produtos"></div>
                    <p class="ajuda mb-0 mt-2" id="produtos_vazio">Nenhum produto neste endereço.</p>
                    <p class="ajuda mb-0 mt-2">Mínimo, máximo e saldo na unidade base do produto; o saldo é o do setor de estoque da área.
                        <b>Principal</b>: o endereço mostrado na separação de pedidos e gravado como local do produto neste setor de estoque
                        (sem principal, vale o primeiro pelo nome); marcar aqui desmarca o principal do produto nos outros endereços do mesmo
                        setor de estoque.</p>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Reposição do endereço (antiga tela "Requisições solicitadas"): só um aviso para o repositor -->
                <div class="card" id="reposicao">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                        <h2 class="card-title">Reposição <small class="text-muted ml-1" id="resumo_reposicao"></small></h2>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" <?= $permissoes['pode_repor'] ? 'id="btn_pedir_reposicao"' : bloqueio_permissao('1039.07') ?>>
                            <i class="fas fa-bell mr-1"></i> Pedir reposição
                        </button>
                    </div>
                    <div class="card-body">
                        <div id="lista_reposicao"><p class="text-muted mb-0">Carregando...</p></div>
                        <p class="ajuda mb-0 mt-2">O pedido avisa quem repõe o endereço; não movimenta estoque. Um pedido pendente por produto. Pedir e finalizar valem na hora, sem precisar salvar.</p>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                    <?php if (has_permission('065.01')): ?>
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#secao_historico_produtos" role="button" aria-expanded="false" aria-controls="secao_historico_produtos">
                                    <span>Histórico dos produtos do endereço <small class="d-none d-md-inline">· inclusões, retiradas, mínimo, máximo e principal <span class="historico-total"></span></small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="secao_historico_produtos" class="collapse">
                                <div class="card-body">
                                    <p class="historico-status text-muted mb-0">Carregando...</p>
                                    <ul class="historico-lista"></ul>
                                    <div class="text-center">
                                        <button type="button" class="btn btn-outline-secondary btn-sm historico-mais d-none">Carregar mais</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/addressing') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= $permissoes['pode_alterar'] || $permissoes['pode_vincular'] ? '' : bloqueio_permissao('1039.03') ?> href="<?= base_url('purchase/addressing/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/addressing') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
