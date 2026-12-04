<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova etiqueta', 'edit' => 'Alterar etiqueta', 'view' => 'Etiqueta do produto'][$method] ?? '';
?>

<style>
    .previa-etiqueta { display: flex; flex-wrap: wrap; gap: 1.5rem; align-items: flex-end; }
    .previa-etiqueta figure { margin: 0; text-align: center; }
    .previa-etiqueta figcaption { font-size: .75rem; color: #6b7280; margin-top: .25rem; }
    .previa-etiqueta .real { image-rendering: pixelated; border: 1px dashed #c5cbd3; background: #fff; }
    .previa-etiqueta .ampliada { image-rendering: pixelated; border: 1px solid #c5cbd3; background: #fff; max-width: 100%; }
    .area-arquivo { border: 2px dashed #c5cbd3; border-radius: .5rem; padding: 1rem; text-align: center; cursor: pointer; background: #fafbfc; }
    .area-arquivo.arrastando { border-color: #1e1d3f; background: #eef3f7; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_etiqueta"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>"
    <?= bloqueio_permissao('009.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('009.03', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Etiqueta</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control text-uppercase" maxlength="250" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: LAVAR A 30 GRAUS, NÃO USAR ALVEJANTE. Não se repete.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="nome_arquivo">Nome do arquivo</label>
                                <input type="text" id="nome_arquivo" class="form-control" maxlength="250" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group"><label>Cadastro</label><input type="text" id="cadastro" class="form-control" disabled></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Imagem <small class="text-muted" id="medidas"></small></h2></div>
                <div class="card-body">
                    <?php if (!$leitura): ?>
                        <input type="file" id="arquivo" accept="image/*,.bmp" class="d-none">
                        <div class="area-arquivo mb-3" id="area_arquivo" role="button" tabindex="0" aria-label="Escolher a imagem">
                            <i class="fas fa-image fa-2x text-muted mb-2 d-block"></i>
                            <b>Clique ou arraste a imagem aqui</b>
                            <div class="ajuda">PNG, JPG ou BMP. A tela converte para bitmap monocromático, o formato que a impressora de etiquetas aceita.</div>
                        </div>
                        <div class="row" id="ajustes" hidden>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label for="limiar">Contraste (o que fica preto) <span class="text-muted small" id="valor_limiar">50%</span></label>
                                    <input type="range" class="custom-range" id="limiar" min="10" max="245" value="128">
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="custom-control custom-switch mt-md-4">
                                    <input type="checkbox" class="custom-control-input" id="inverter">
                                    <label class="custom-control-label" for="inverter">Inverter cores</label>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>
                    <div class="previa-etiqueta" id="previa">
                        <p class="text-muted mb-0" id="sem_imagem"><?= $novo ? 'Nenhuma imagem escolhida.' : 'Carregando…' ?></p>
                    </div>
                    <p class="ajuda mb-0 mt-2" id="ajuda_imagem">Como sai na impressora: preto imprime, branco não. Até 64 KB (cerca de 700 × 700 pixels).</p>
                </div>
            </div>

            <?php if (!$novo): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso nos produtos</h2></div>
                    <div class="card-body" id="uso_etiqueta"><p class="text-muted mb-0">Carregando…</p></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/product_labels') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_etiqueta"></div>
                    </div>
                    <a <?= bloqueio_permissao('009.03') ?> href="<?= base_url('general/product_labels/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/product_labels' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
