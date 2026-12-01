<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova rede/grupo', 'edit' => 'Editar rede/grupo', 'view' => 'Rede/grupo'][$method] ?? '';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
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
                <label class="custom-control-label" for="ativo">Rede/grupo ativo</label>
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
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Clientes vinculados</label>
                                    <div class="form-control-plaintext" id="uso">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="email">E-mail</label>
                                <input type="text" class="form-control text-lowercase" id="email" name="email" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6"><?= $busca('centro_custo_id', 'Centro de custo', 'Sem centro de custo', 'Cada centro de custo pode estar em uma única rede.') ?></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Cores da marca</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda">Usadas no cabeçalho dos pedidos da rede na planilha de carregamento (PPCP &gt; Previsão de carregamento &gt; Exportar &gt; Planilha de carregamento). Sem cor, o cabeçalho sai cinza (#BFBFBF) com a letra preta (#000000).</p>
                    <div class="row">
                        <?php foreach (['cor_fundo' => ['Cor de fundo', '#BFBFBF'], 'cor_texto' => ['Cor da letra', '#000000']] as $campo => [$rotulo, $padrao]): ?>
                            <div class="col-12 col-sm-6 col-lg-3">
                                <div class="form-group">
                                    <label for="<?= $campo ?>"><?= $rotulo ?></label>
                                    <div class="input-group">
                                        <div class="input-group-prepend">
                                            <input type="color" class="form-control seletor-cor" id="<?= $campo ?>_seletor" data-campo="<?= $campo ?>" value="<?= $padrao ?>" title="Escolher a cor" aria-label="<?= $rotulo ?> (seletor)" style="width:3rem;padding:.25rem" <?= $bloqueio ?>>
                                        </div>
                                        <input type="text" class="form-control campo-cor" id="<?= $campo ?>" name="<?= $campo ?>" maxlength="7" autocomplete="off" placeholder="<?= $padrao ?> (padrão)" <?= $bloqueio ?>>
                                        <?php if (!$leitura): ?>
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary btn-limpar-cor" data-campo="<?= $campo ?>" title="Voltar ao padrão"><i class="fas fa-times"></i></button>
                                            </div>
                                        <?php endif ?>
                                    </div>
                                    <div class="ajuda">No formato #RRGGBB.</div>
                                </div>
                            </div>
                        <?php endforeach ?>
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label>Amostra do cabeçalho na planilha</label>
                                <div id="amostra_marca" class="d-flex flex-wrap text-center font-weight-bold" style="border:1px solid #000;font-family:Calibri,Arial,sans-serif;background:#BFBFBF;color:#000">
                                    <span class="px-3 py-2" style="border-right:1px solid #000" id="amostra_nome">Rede</span>
                                    <span class="px-3 py-2" style="border-right:1px solid #000">Cliente</span>
                                    <span class="px-3 py-2" style="border-right:1px solid #000">OP</span>
                                    <span class="px-3 py-2" style="border-right:1px solid #000">Projeto</span>
                                    <span class="px-3 py-2 flex-grow-1">Descrição</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Logo / imagem</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda">Logo ou imagem escolhida para identificar a rede/grupo: aparece na listagem de redes e grupos e no selo da rede na PPCP &gt; Previsão de carregamento.</p>
                    <div class="logo-rede-editor">
                        <div class="logo-rede-area<?= $leitura ? '' : ' editavel' ?>" id="logo_area"<?= $leitura ? '' : ' tabindex="0" role="button" aria-label="Escolher ou arrastar a imagem da logo" title="Clique para escolher ou arraste a imagem aqui"' ?>>
                            <img id="logo_img" class="d-none" alt="Logo da rede/grupo">
                            <div id="logo_vazio" class="logo-rede-vazio">
                                <i class="far fa-image" aria-hidden="true"></i>
                                <span><?= $leitura ? 'Nenhuma imagem cadastrada' : 'Arraste a imagem aqui<br>ou clique para escolher' ?></span>
                            </div>
                        </div>
                        <?php if (!$leitura): ?>
                            <div class="logo-rede-lado">
                                <input type="file" id="logo_arquivo" class="d-none" accept="image/png,image/jpeg,image/webp,image/gif">
                                <div class="logo-rede-botoes">
                                    <button type="button" id="btn_logo_trocar" class="btn btn-outline-secondary"><i class="fas fa-upload mr-1"></i> <span>Escolher imagem</span></button>
                                    <button type="button" id="btn_logo_remover" class="btn btn-outline-danger d-none"><i class="fas fa-trash-alt mr-1"></i> Remover</button>
                                </div>
                                <div class="ajuda">JPG, PNG, WebP ou GIF (SVG não é aceito). A imagem é reduzida para até 512 pixels no lado maior antes de ser enviada e deve ficar com até 1 MB; prefira uma logo com fundo transparente (PNG).</div>
                                <div class="campo-alerta d-none" id="logo_pendente"></div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Clientes da rede <small class="text-muted ml-1" id="resumo_lista"></small></h2></div>
                    <div class="card-body">
                        <p class="ajuda mb-0" id="lista_status">Carregando...</p>
                        <div id="lista_vinculos"></div>
                    </div>
                </div>
            <?php endif ?>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/group_mesh') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('351.03') ?> href="<?= base_url('general/group_mesh/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/group_mesh') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
