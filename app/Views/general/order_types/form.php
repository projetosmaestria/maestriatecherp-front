<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo tipo de pedido', 'edit' => 'Editar tipo de pedido', 'view' => 'Tipo de pedido'][$method] ?? 'Tipo de pedido';

/** Caixa de seleção S/N com dica. */
$opcao = function (string $campo, string $rotulo, string $ajuda, string $classe = '') use ($bloqueio) {
    return '<div class="col-12 col-md-6"><div class="form-group">'
        . '<div class="custom-control custom-checkbox">'
        . '<input type="checkbox" class="custom-control-input ' . $classe . '" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '>'
        . '<label class="custom-control-label" for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '</div><div class="ajuda">' . esc($ajuda) . '</div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Tipo ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-tipo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 100 caracteres. É gravada em maiúsculas, como no SAX desktop.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="dias_parcela_faturamento">Dias para a parcela no faturamento</label>
                                <input type="number" class="form-control" id="dias_parcela_faturamento" name="dias_parcela_faturamento" min="0" max="999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda">Prazo, em dias, da parcela gerada no faturamento dos pedidos deste tipo.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Onde o tipo vale -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Onde o tipo é usado</h2></div>
                <div class="card-body pb-1">
                    <label class="obrigatorio d-block mb-2">Aplicar em</label>
                    <div class="row">
                        <?= $opcao('vendas', 'Vendas', 'Disponível em orçamentos e pedidos de venda.', 'campo-uso') ?>
                        <?= $opcao('compras', 'Compras', 'Disponível em pedidos de compra.', 'campo-uso') ?>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_uso">Marque vendas, compras ou ambos.</div>
                    <div class="row">
                        <?= $opcao('obrigatorio_anexo_pedido', 'Anexo obrigatório no pedido', 'Exige um arquivo anexado nos pedidos deste tipo.') ?>
                    </div>
                </div>
            </div>

            <!-- Integração (recolhível) -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_integracao" role="button" aria-expanded="false" aria-controls="secao_integracao">
                            <span>Integração com o site <small class="d-none d-md-inline">· site e código externo</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_integracao" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $opcao('site', 'Enviar ao site', 'O tipo é usado na integração com o site.') ?>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="codigo_externo">Código externo</label>
                                        <input type="text" class="form-control" id="codigo_externo" name="codigo_externo" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                                        <div class="ajuda">Código do tipo no sistema integrado (até 10 caracteres).</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/order_types') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <?php if ($permissoes['pode_alterar'] ?? true): ?>
                        <a href="<?= base_url('general/order_types/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= base_url('general/order_types') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
