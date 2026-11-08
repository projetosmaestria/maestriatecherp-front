<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo pagamento', 'edit' => 'Editar pagamento', 'view' => 'Pagamento'][$method] ?? 'Pagamento';

// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false) use ($leitura) {
    $botao = $leitura ? '' : '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>';
    return '<div class="form-group">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control' . ($leitura ? ' bg-light' : '') . '" tabindex="0" role="button" aria-label="' . $rotulo . '"></span>' . $botao . '</div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <small class="text-muted" id="pagamento_subtitulo"><?= $method == 'create' ? 'Título de contas a pagar lançado manualmente.' : '' ?></small>
            </div>
            <div class="tela-acoes" id="selos_titulo"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('115.16', 'data-aviso-aprovar') ?> <?= bloqueio_permissao('1022.02', 'data-aviso-reenviar') ?>>
    <div class="container-fluid">
        <form id="form-pagamento" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Aviso de título gerado por faturamento -->
            <div class="alert alert-light border d-none" id="aviso_faturamento" role="status"></div>

            <!-- Título -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Título</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-8">
                            <?= $busca('fornecedor', 'Fornecedor', true) ?>
                            <div class="ajuda d-none" id="fornecedor_pix"></div>
                        </div>
                        <div class="col-6 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="documento">Documento</label>
                                <input type="text" id="documento" class="form-control" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-xl-1">
                            <div class="form-group">
                                <label for="parcela">Parcela</label>
                                <input type="number" id="parcela" class="form-control" min="1" step="1" value="1" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="valor" class="obrigatorio">Valor</label>
                                <input type="text" id="valor" class="form-control text-right" inputmode="decimal" placeholder="0,00" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="vencimento" class="obrigatorio">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="competencia">Competência</label>
                                <input type="text" id="competencia" class="form-control" placeholder="MM/AAAA" inputmode="numeric" maxlength="7" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="data_lancamento">Lançamento</label>
                                <input type="date" id="data_lancamento" class="form-control" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Classificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="tipo_pagamento" class="obrigatorio">Forma de pagamento</label>
                                <select id="tipo_pagamento" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('plano_financeiro', 'Plano financeiro', true) ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('centro_custo', 'Centro de custo') ?></div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('comprador', 'Comprador') ?></div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="historico">Histórico</label>
                                <textarea id="historico" class="form-control" rows="3" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">Aparece nos relatórios e na baixa. A liberação pelo WhatsApp do fornecedor também é anotada aqui.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <!-- Aprovação e situação do pagamento -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Aprovação e pagamento</h2></div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-12 col-lg-6">
                                <label>Aprovação do pagamento</label>
                                <div id="aprovacao_info" class="d-flex flex-wrap align-items-center" style="gap:.5rem"></div>
                                <div class="ajuda">Títulos lançados pelo aplicativo nascem aguardando aprovação; aprovar exige a permissão 115.16.</div>
                            </div>
                            <div class="col-12 col-lg-6 mt-3 mt-lg-0">
                                <label>Situação</label>
                                <div id="pagamento_info"></div>
                            </div>
                        </div>
                    </div>
                </div>
            <?php endif ?>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_projeto" role="button" aria-expanded="false" aria-controls="secao_projeto">
                            <span>Projeto <small class="d-none d-md-inline">· projeto e atividade do gasto</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_projeto" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6"><?= $busca('projeto', 'Projeto') ?></div>
                                <div class="col-12 col-md-6"><?= $busca('atividade', 'Atividade do projeto') ?></div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('115.03') ?> href="<?= base_url('financial/payments/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
