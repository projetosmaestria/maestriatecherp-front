<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$titulo = $leitura ? 'Inventário' : 'Digitar itens do inventário';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_inventario"></small></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('096.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('096.05', 'data-aviso-relatorio') ?>
    <?= bloqueio_permissao('096.06', 'data-aviso-encerrar') ?> <?= bloqueio_permissao('096.07', 'data-aviso-reabrir') ?>
    <?= bloqueio_permissao('096.08', 'data-aviso-corrigir') ?> <?= bloqueio_permissao('096.09', 'data-aviso-zerar') ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <input type="hidden" id="modo" value="<?= esc($method) ?>">

        <div class="alert alert-warning d-none" id="alerta_situacao" role="alert"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Inventário</h2></div>
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-lg-4"><div class="form-group"><label>Empresa</label><div class="form-control-plaintext" id="info_empresa">—</div></div></div>
                    <div class="col-6 col-lg-3"><div class="form-group"><label>Período</label><div class="form-control-plaintext" id="info_periodo">—</div></div></div>
                    <div class="col-6 col-lg-2"><div class="form-group"><label>Gerado em</label><div class="form-control-plaintext" id="info_cadastro">—</div></div></div>
                    <div class="col-6 col-lg-2"><div class="form-group"><label>Custo base</label><div class="form-control-plaintext" id="info_custo">—</div></div></div>
                    <div class="col-6 col-lg-1"><div class="form-group"><label>Situação</label><div class="form-control-plaintext" id="info_situacao">—</div></div></div>
                </div>
                <div class="row">
                    <div class="col-6 col-md-3"><div class="form-group"><label>Valor do inventário</label><div class="form-control-plaintext font-weight-bold" id="info_valor">—</div></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label>Itens</label><div class="form-control-plaintext" id="info_itens">—</div></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label>Com quantidade negativa</label><div class="form-control-plaintext" id="info_negativos">—</div></div></div>
                    <div class="col-6 col-md-3"><div class="form-group"><label id="rotulo_k280">Diferenças do bloco K280</label><div class="form-control-plaintext" id="info_k280">—</div></div></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
                <h2 class="card-title mr-auto">Itens</h2>
                <?php if (!$leitura): ?>
                    <button type="button" class="btn btn-outline-danger btn-sm" id="btn_remover_itens" disabled><i class="fas fa-trash-alt mr-1"></i> Remover selecionados</button>
                <?php endif ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary btn-sm dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar itens
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com a busca e o filtro de estoque</h6>
                        <a class="dropdown-item btn-exportar-itens" href="#" data-formato="xlsx" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar-itens" href="#" data-formato="csv" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="#" id="btn_livro" <?= bloqueio_permissao('096.05') ?>><i class="fas fa-book text-primary mr-2"></i>Livro de inventário</a>
                    </div>
                </div>
                <?php if (!$leitura): ?>
                    <button type="button" class="btn btn-primary btn-sm" id="btn_incluir_item"><i class="fas fa-plus mr-1"></i> Incluir produto</button>
                <?php endif ?>
            </div>
            <div class="card-body">
                <form id="filtros-itens" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="itens_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="itens_texto" class="form-control" autocomplete="off" placeholder="Código, descrição, referência ou nº do fabricante">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="itens_estoque">Estoque</label>
                        <select id="itens_estoque" class="form-control" data-segmentos>
                            <option value="">Todos</option>
                            <option value="positivo">Positivo</option>
                            <option value="negativo">Negativo</option>
                            <option value="zerado">Zerado</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_itens" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btn_limpar_itens" class="btn btn-light border" title="Limpar a busca e o filtro de estoque">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="grade_itens"></div>
                <?php if (!$leitura): ?>
                    <div class="ajuda mt-2">Inclua um produto pelo botão "Incluir produto" (se ele já estiver no inventário, a quantidade e o custo são alterados) e altere a quantidade e o custo pelo lápis de cada linha. Para tirar um produto do inventário, use Remover: a quantidade precisa ser maior que zero.</div>
                <?php endif ?>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('accounting/inventories') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                    <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                </button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
            </div>
            <?php if ($leitura): ?>
                <a href="<?= base_url('accounting/inventories/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Digitar itens</a>
            <?php else: ?>
                <a href="<?= base_url('accounting/inventories/view/' . $id) ?>" class="btn btn-primary" id="btn_concluir"><i class="fas fa-check mr-1"></i> Concluir digitação</a>
            <?php endif ?>
        </div>
    </div>

<?php if (!$leitura): ?>
    <?php // Dentro da .tela: o padrão das telas (asterisco dos obrigatórios, alturas) vale também no modal ?>
    <div class="modal fade" id="modal_item" tabindex="-1" role="dialog" aria-labelledby="titulo_item" aria-hidden="true">
        <div class="modal-dialog" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="titulo_item">Item do inventário</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Produto</label>
                        <div class="form-control-plaintext font-weight-bold" id="item_produto">—</div>
                        <div class="grid-subtitulo" id="item_produto_detalhe"></div>
                    </div>
                    <div class="alert alert-info small d-none" id="item_existente"></div>
                    <div class="row">
                        <div class="col-6">
                            <div class="form-group">
                                <label for="item_quantidade" class="obrigatorio">Quantidade</label>
                                <input type="text" class="form-control text-right" id="item_quantidade" inputmode="decimal" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-6">
                            <div class="form-group">
                                <label for="item_custo" class="obrigatorio">Custo unitário</label>
                                <input type="text" class="form-control text-right" id="item_custo" inputmode="decimal" autocomplete="off">
                            </div>
                        </div>
                    </div>
                    <div class="ajuda" id="item_ajuda"></div>
                    <div class="mt-2" id="item_total" aria-live="polite"></div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline-secondary mr-auto" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-outline-primary d-none" id="item_salvar_outro"><i class="fas fa-plus mr-1"></i> Gravar e incluir outro</button>
                    <button type="button" class="btn btn-primary" id="item_salvar"><i class="fas fa-check mr-1"></i> Gravar</button>
                </div>
            </div>
        </div>
    </div>
<?php endif ?>
</div>
<?= $this->endSection() ?>
