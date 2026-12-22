<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo bem no CIAP', 'edit' => 'Editar bem do CIAP', 'view' => 'Bem do CIAP'][$method] ?? 'Bem do CIAP';
// Campo de busca: [id, rótulo, texto vazio, dica, largura]
$busca = function (string $id, string $rotulo, string $vazio, string $dica, string $largura) use ($leitura, $bloqueio) { ?>
    <div class="col-12 <?= $largura ?>">
        <div class="form-group">
            <label for="<?= $id ?>_texto" class="obrigatorio"><?= $rotulo ?></label>
            <div class="input-group">
                <button type="button" id="<?= $id ?>_texto" class="form-control text-left text-truncate campo-busca text-muted" data-busca="<?= $id ?>" data-vazio="<?= $vazio ?>" <?= $bloqueio ?>><?= $vazio ?></button>
                <?php if (!$leitura): ?>
                    <div class="input-group-append"><button type="button" class="btn btn-default campo-busca" data-busca="<?= $id ?>" title="Buscar" aria-label="Buscar: <?= $rotulo ?>"><i class="fa fa-search"></i></button></div>
                <?php endif ?>
            </div>
            <?php if (!$leitura && $dica): ?><div class="ajuda"><?= $dica ?></div><?php endif ?>
        </div>
    </div>
<?php };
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

<?php
// Sem a permissão, o item do menu continua visível e o clique mostra o caminho (data-aviso-* lidos pelo JS)
$avisos = [];
foreach (['alterar' => '398.03', 'creditar' => '398.03', 'gerar' => '399.05', 'gerar-todos' => '399.06', 'baixa' => '399.02', 'desfazer-baixa' => '399.04',
    'duplicar' => '399.02', 'parcela' => '399.03', 'excluir-parcela' => '399.04', 'indice' => '399.03'] as $acao => $codigo) {
    $avisos[] = bloqueio_permissao($codigo, 'data-aviso-' . $acao);
}
?>
<div class="content tela" <?= implode(' ', array_filter($avisos)) ?>>
    <div class="container-fluid">
        <form id="form-ciap" novalidate onsubmit="return false">
            <?php if ($method != 'create'): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="campo-alerta d-none mb-3" id="avisos_bem" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Nota de compra</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="mb-3">
                            <button type="button" class="btn btn-outline-primary" id="btn_nota"><i class="fas fa-file-invoice mr-1"></i> Preencher por uma nota</button>
                            <span class="ajuda ml-2">Escolha a nota de compra e o item. Os campos abaixo são preenchidos.</span>
                        </div>
                    <?php endif ?>
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>></select>
                            </div>
                        </div>
                        <?php $busca('fornecedor', 'Fornecedor', 'Selecione o fornecedor', '', 'col-md-6 col-lg-8') ?>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="numero_nf" class="obrigatorio">Número</label>
                                <input type="text" class="form-control" id="numero_nf" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="item" class="obrigatorio">Item da nota</label>
                                <input type="text" class="form-control" id="item" inputmode="numeric" maxlength="4" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="chave">Chave de acesso</label>
                                <input type="text" class="form-control" id="chave" inputmode="numeric" maxlength="54" autocomplete="off" placeholder="44 números" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="data_emissao" class="obrigatorio">Emissão</label>
                                <input type="date" class="form-control" id="data_emissao" min="1996-01-01" max="2099-12-31" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="data_entrada" class="obrigatorio">Entrada</label>
                                <input type="date" class="form-control" id="data_entrada" min="1996-01-01" max="2099-12-31" <?= $bloqueio ?>>
                                <?php if (!$leitura): ?><div class="ajuda">A 1ª parcela é deste mês.</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Bem</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php $busca('produto', 'Produto', 'Selecione o produto', '', 'col-lg-8') ?>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="quantidade" class="obrigatorio">Quantidade</label>
                                <input type="text" class="form-control text-right" id="quantidade" inputmode="decimal" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-2">
                            <div class="form-group">
                                <label for="unidade" class="obrigatorio">Unidade</label>
                                <input type="text" class="form-control" id="unidade" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php $busca('plano', 'Plano financeiro', 'Selecione a conta', 'Conta do ativo ligada ao plano contábil.', 'col-lg-6') ?>
                        <?php $busca('centro', 'Centro de custo', 'Selecione o centro de custo', '', 'col-lg-6') ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Crédito do ICMS</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor_icms" class="obrigatorio">ICMS da nota</label>
                                <input type="text" class="form-control text-right valor" id="valor_icms" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="valor_difal">Diferencial de alíquota</label>
                                <input type="text" class="form-control text-right valor" id="valor_difal" inputmode="decimal" autocomplete="off" placeholder="0,00" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label for="total_parcelas" class="obrigatorio">Parcelas</label>
                                <input type="number" class="form-control text-right" id="total_parcelas" min="1" max="48" value="48" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-lg-3">
                            <div class="form-group">
                                <label>Parcela mensal</label>
                                <div class="form-control-plaintext text-right" id="valor_parcela">—</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="creditar" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="creditar">Creditar o ICMS deste bem</label>
                                </div>
                                <?php if (!$leitura): ?><div class="ajuda">Ligado, as parcelas são geradas ao salvar e o bem entra no SPED Fiscal. A diferença de centavos fica na última parcela.</div><?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($leitura): ?>
                <div class="card">
                    <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                        <h2 class="card-title mb-0">Parcelas <small class="text-muted" id="resumo_parcelas"></small></h2>
                        <div class="btn-group ml-auto">
                            <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">Mais ações</button>
                            <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_bem"></div>
                        </div>
                    </div>
                    <div class="card-body" id="lista_parcelas"></div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('accounting/ciap') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('accounting/ciap/edit/' . $id) ?>" class="btn btn-primary" <?= bloqueio_permissao('398.03') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('accounting/ciap') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
