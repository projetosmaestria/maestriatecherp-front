<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova ocorrência de fornecedor', 'edit' => 'Editar ocorrência de fornecedor', 'view' => 'Ocorrência de fornecedor'][$method] ?? 'Ocorrência de fornecedor';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div id="selo_situacao"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('1030.06', 'data-aviso-encerrar') ?> <?= bloqueio_permissao('002.01', 'data-aviso-fornecedor') ?>>
    <div class="container-fluid">
        <div class="alert alert-light border d-none" id="aviso_avaliacao_desligada" role="status">
            <i class="fas fa-info-circle mr-1 text-primary"></i>
            A ocorrência fica registrada, mas só muda a nota do fornecedor com a <b>avaliação de fornecedores</b> ligada
            (Parâmetros &gt; Parâmetros do sistema &gt; Compras: avaliação de fornecedores).
        </div>
        <div class="alert alert-secondary d-none" id="aviso_encerrada" role="status">
            <i class="fas fa-lock mr-1"></i> Esta ocorrência está encerrada. Para alterar, reabra o plano de ação.
        </div>

        <form id="form-ocorrencia" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Ocorrência -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Ocorrência</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="fornecedor_texto" class="obrigatorio">Fornecedor</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="fornecedor_texto" readonly placeholder="Clique para escolher o fornecedor" <?= $bloqueio ?>>
                                    <input type="hidden" id="fornecedor" name="fornecedor">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_buscar_fornecedor" title="Buscar fornecedor" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="data" class="obrigatorio">Data</label>
                                <input type="date" class="form-control" id="data" name="data" max="<?= date('Y-m-d') ?>" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <option value="">Escolha</option>
                                    <?php foreach ($tipos as $valor => $texto): ?>
                                        <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6 d-none" id="grupo_gravidade">
                            <div class="form-group">
                                <label for="gravidade" class="obrigatorio">Gravidade da não conformidade</label>
                                <select class="form-control" id="gravidade" name="gravidade" <?= $bloqueio ?>>
                                    <option value="">Escolha</option>
                                    <?php foreach ($gravidades as $valor => $texto): ?>
                                        <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="ajuda mb-3" id="efeito_tipo">
                                Como a ocorrência entra na nota do fornecedor (com a avaliação ligada): <b>reclamação</b> e <b>não conformidade</b> descontam pontos
                                da nota de qualidade (os pontos de cada gravidade ficam na Parametrização da avaliação); <b>não conformidade gravíssima</b> e
                                <b>fraude</b> são eliminatórias e levam o fornecedor para a classe D; <b>elogio</b> e <b>auditoria</b> ficam só registrados e não mudam a nota.
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="4" maxlength="5000" <?= $bloqueio ?>
                                    placeholder="O que aconteceu, com quais produtos ou serviços e quem identificou"></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Vínculos -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Pedido e nota fiscal <small class="text-muted">· opcionais</small></h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="pedido_texto">Pedido de compra</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="pedido_texto" readonly placeholder="Nenhum" <?= $bloqueio ?>>
                                    <input type="hidden" id="pedido" name="pedido">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_buscar_pedido" title="Buscar pedido do fornecedor" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                                <div class="ajuda">Ligada a um pedido, a ocorrência pesa só na categoria de compra dos itens dele; sem pedido, em todas as categorias do fornecedor.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="nota_texto">Nota fiscal de entrada</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="nota_texto" readonly placeholder="Nenhuma" <?= $bloqueio ?>>
                                    <input type="hidden" id="nota" name="nota">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_buscar_nota" title="Buscar nota do fornecedor" <?= $bloqueio ?>><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                                <div class="ajuda">Com um pedido escolhido, a busca mostra só as notas desse pedido.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Plano de ação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Plano de ação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-9">
                            <div class="form-group">
                                <label for="plano_acao">O que será feito</label>
                                <textarea class="form-control" id="plano_acao" name="plano_acao" rows="4" maxlength="5000" <?= $bloqueio ?>
                                    placeholder="Ação combinada com o fornecedor ou interna, responsável e como será conferida"></textarea>
                                <div class="ajuda">Ao encerrar, o resultado é registrado no campo "Resultado", abaixo.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-lg-3">
                            <div class="form-group">
                                <label for="prazo_plano">Prazo</label>
                                <input type="date" class="form-control" id="prazo_plano" name="prazo_plano" <?= $bloqueio ?>>
                                <div class="ajuda">Aberta depois do prazo aparece como "Prazo vencido" na listagem.</div>
                            </div>
                        </div>
                    </div>
                    <?php if ($method != 'create'): ?>
                        <div class="form-group d-none" id="grupo_resultado">
                            <label for="resultado">Resultado</label>
                            <textarea class="form-control" id="resultado" rows="3" readonly></textarea>
                            <div class="ajuda">Informado ao encerrar o plano de ação. Ao reabrir, continua registrado e pode ser revisto no próximo encerramento.</div>
                        </div>
                        <div class="d-flex flex-wrap align-items-center mb-3" style="gap:.75rem">
                            <div class="small text-muted" id="info_encerramento"></div>
                            <button type="button" id="btn_encerrar" class="btn btn-outline-primary d-none"><i class="fas fa-check-circle mr-1"></i> Encerrar plano de ação</button>
                            <button type="button" id="btn_reabrir" class="btn btn-outline-secondary d-none"><i class="fas fa-undo mr-1"></i> Reabrir</button>
                        </div>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/supplier_occurrences') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('1030.03') ?> href="<?= base_url('purchase/supplier_occurrences/edit/' . $id) ?>" id="btn_editar" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/supplier_occurrences') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
