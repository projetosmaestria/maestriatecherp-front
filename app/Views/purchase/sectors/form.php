<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo setor de estoque', 'edit' => 'Editar setor de estoque', 'view' => 'Setor de estoque'][$method] ?? '';
// Estoque atual e setores padrão pedem a função 06 (sem ela a chave continua visível e o clique mostra o aviso)
$bloqueio06 = $leitura ? '' : bloqueio_permissao('050.06');

$chave = function (string $campo, string $rotulo, string $ajuda, bool $da06 = false) use ($bloqueio, $bloqueio06) {
    $trava = $da06 ? $bloqueio06 : '';
    return '<div class="form-group">'
        . '<div class="custom-control custom-switch" ' . $trava . '>'
        . '<input type="checkbox" class="custom-control-input" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '>'
        . '<label class="custom-control-label" for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '</div><div class="ajuda">' . esc($ajuda) . '</div></div>';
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
                <label class="custom-control-label" for="ativo">Setor ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Até 20 caracteres. Não pode repetir o nome de outro setor.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial" <?= $bloqueio ?>>
                                    <option value="">Selecione…</option>
                                </select>
                                <div class="ajuda" id="ajuda_filial">Empresa dona do estoque deste setor.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12">
                                <div class="form-group">
                                    <label>Em uso</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Estoque</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4"><?= $chave('est_atual', 'Compõe o estoque atual', 'Marcação de setor de estoque atual, a mesma do SAX desktop.', true) ?></div>
                        <div class="col-12 col-md-4"><?= $chave('estoque_real_vendas', 'Estoque real nas vendas', 'Marcação de estoque real para vendas, a mesma do SAX desktop.') ?></div>
                        <div class="col-12 col-md-4"><?= $chave('considerar_necessidade_compra', 'Considerar na necessidade de compra', 'O setor entra na necessidade de compra do SAX desktop e do Maestria ERP (Compras > Necessidade de compra).') ?></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a href="#secao_padroes" data-toggle="collapse" role="button" aria-expanded="false" aria-controls="secao_padroes">
                            <span>Setor padrão <small>· vendas, compras e produção</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_padroes" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4"><?= $chave('padrao_venda', 'Setor padrão de vendas', 'Marcação do SAX desktop.', true) ?></div>
                                <div class="col-12 col-md-4"><?= $chave('padrao_compra', 'Setor padrão de compras', 'Marcação do SAX desktop.', true) ?></div>
                                <div class="col-12 col-md-4"><?= $chave('padrao_producao', 'Setor padrão de produção', 'Marcação do SAX desktop.', true) ?></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a href="#secao_outras" data-toggle="collapse" role="button" aria-expanded="false" aria-controls="secao_outras">
                            <span>Produção, site e BI <small>· marcações do SAX desktop</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_outras" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-3"><?= $chave('gerar_loteproducao', 'Gerar lote de produção', 'O estoque dos produtos deste setor é conferido no lote de produção do SAX desktop.') ?></div>
                                <div class="col-12 col-md-6 col-xl-3"><?= $chave('site', 'Site', 'Setor usado pelas integrações de loja virtual (estoque enviado ao site).') ?></div>
                                <div class="col-12 col-md-6 col-xl-3"><?= $chave('dropship', 'Dropship', 'Estoque de fornecedor que entrega direto ao cliente (dropshipping).') ?></div>
                                <div class="col-12 col-md-6 col-xl-3"><?= $chave('gerar_bi', 'Gerar BI', 'O setor entra nos dados enviados ao BI.') ?></div>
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
                    <a href="<?= base_url('purchase/sectors') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('050.03') ?> href="<?= base_url('purchase/sectors/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('purchase/sectors') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
