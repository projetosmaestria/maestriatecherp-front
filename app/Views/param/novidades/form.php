<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova novidade', 'edit' => 'Editar novidade', 'view' => 'Novidade'][$method] ?? '';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Novidade ativa</label>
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

            <div class="alert alert-info d-none" id="aviso_xkey" role="status">
                <i class="fas fa-info-circle mr-1"></i> Novidade da MaestriaTech: vale para todas as empresas e vem com a atualização do sistema. Aqui ela é só para consulta.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Novidade</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="titulo" class="obrigatorio">Título</label>
                                <input type="text" class="form-control" id="titulo" name="titulo" maxlength="120" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Curto e direto, como aparece no modal (ex.: Conciliação bancária pelo extrato).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="modulo" class="obrigatorio">Módulo</label>
                                <select class="form-control" id="modulo" name="modulo" <?= $bloqueio ?>>
                                    <?php foreach (\App\Libraries\MapaTelas::modulos() as $codigo => $modulo): ?>
                                        <option value="<?= (int) $codigo ?>"><?= esc($modulo[0]) ?></option>
                                    <?php endforeach ?>
                                    <option value="0">Todos os módulos</option>
                                </select>
                                <div class="ajuda">O modal aparece quando o usuário entra neste módulo.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <textarea class="form-control" id="descricao" name="descricao" rows="5" maxlength="4000" <?= $bloqueio ?>></textarea>
                                <div class="ajuda">O que é, para que serve e onde fica (menu &gt; tela). <span id="contador_descricao"></span></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="link_wiki">Link da wiki</label>
                                <input type="url" class="form-control" id="link_wiki" name="link_wiki" maxlength="255" autocomplete="off" placeholder="https://www.xkeysti.com.br/wiki/..." <?= $bloqueio ?>>
                                <div class="ajuda">Opcional: o post que explica a novidade. Aparece no modal como "Saiba mais na wiki".</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Período</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_inicio" class="obrigatorio">Início</label>
                                <input type="date" class="form-control" id="data_inicio" name="data_inicio" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="data_fim" class="obrigatorio">Fim</label>
                                <input type="date" class="form-control" id="data_fim" name="data_fim" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label>Situação</label>
                                <div class="form-control-plaintext" id="situacao_periodo">—</div>
                                <div class="ajuda">Aparece do início até o fim, inclusive. No dia seguinte ao fim já não aparece.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Prints</h2></div>
                <div class="card-body">
                    <p class="ajuda mb-2">De 1 a 3 imagens da funcionalidade (PNG, JPG, WebP ou GIF), na ordem em que aparecem no modal. Imagens grandes são reduzidas para até 1920 px.</p>
                    <div id="lista_prints" class="novidade-prints" aria-live="polite"></div>
                    <?php if (!$leitura): ?>
                        <input type="file" id="arquivo_print" accept="image/png,image/jpeg,image/webp,image/gif" multiple class="d-none">
                        <button type="button" id="btn_incluir_print" class="btn btn-outline-primary mt-2"><i class="fas fa-image mr-1"></i> Incluir print</button>
                        <span class="ajuda ml-2">Também dá para arrastar as imagens para cá ou colar (Ctrl+V).</span>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Uso</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Origem</label>
                                    <div class="form-control-plaintext" id="origem">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3">
                                <div class="form-group">
                                    <label>Já viram</label>
                                    <div class="form-control-plaintext" id="qtd_vistos">—</div>
                                </div>
                            </div>
                            <div class="col-12 col-md-6">
                                <div class="form-group">
                                    <label>Cadastro</label>
                                    <div class="form-control-plaintext" id="cadastro">—</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <button type="button" id="btn_previa" class="btn btn-outline-info"><i class="fas fa-eye mr-1"></i> Ver como o usuário vê</button>
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/novidades') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a href="<?= base_url('param/novidades/edit/' . $id) ?>" class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/novidades') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
