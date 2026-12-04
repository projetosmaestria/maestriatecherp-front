<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova característica de grade', 'edit' => 'Editar característica de grade', 'view' => 'Característica de grade'][$method] ?? '';
// Ações do "Mais ações" (variações fora da lista): sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = ['grades' => '300.01', 'substituir' => '057.03'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <?php if ($method != 'create'): ?>
                <div class="tela-acoes">
                    <div class="btn-group">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                </div>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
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
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Ex.: Cor, Tamanho, Voltagem. Não pode repetir outra característica (maiúsculas e acentos não contam).</div>
                            </div>
                        </div>
                        <div class="col-8 col-md-4">
                            <div class="form-group">
                                <label for="descricao_reduzida">Descrição reduzida</label>
                                <input type="text" class="form-control" id="descricao_reduzida" name="descricao_reduzida" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="ordem" class="obrigatorio">Ordem</label>
                                <input type="number" min="1" max="99999" step="1" class="form-control text-right" id="ordem" name="ordem" <?= $bloqueio ?>>
                                <div class="ajuda" id="ajuda_ordem">Posição nas variações das grades.</div>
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
                    <div id="aviso_fora_lista" class="alert alert-warning d-none"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title">Valores <small class="text-muted ml-1" id="resumo_valores"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btn_adicionar_valor" class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar valor</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Cada valor vira uma opção ao montar as variações de uma grade (ex.: Azul, Verde). A ordem da lista é a ordem das opções. Renomear um valor em uso atualiza as variações das grades e refaz a descrição dos produtos pelo modelo da grade. A estrutura do item lista os subprodutos que compõem o valor (usada ao criar os produtos da grade).</p>
                    <div id="lista_valores" class="lista-editavel"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card d-none" id="card_integracoes">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_integracoes" role="button" aria-expanded="false" aria-controls="secao_integracoes">
                            <span>Integrações <small class="d-none d-md-inline">· site, característica visual e tipo no MaestriaTech Marketplace / Mercos</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_integracoes" class="collapse">
                        <div class="card-body">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <div class="custom-control custom-checkbox">
                                            <input type="checkbox" class="custom-control-input" id="site" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="site">Enviar para o site</label>
                                        </div>
                                        <div class="ajuda">Só a característica marcada vai para as lojas integradas (Mercos, Magento, Wapstore). Ao salvar, entra na fila de envio.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <div class="custom-control custom-checkbox">
                                            <input type="checkbox" class="custom-control-input" id="caracteristica_visual" <?= $bloqueio ?>>
                                            <label class="custom-control-label" for="caracteristica_visual">Característica visual</label>
                                        </div>
                                        <div class="ajuda">Indica para a loja que a característica muda a aparência do produto (ex.: cor), para mostrar as fotos por valor.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4 d-none" id="grupo_tipo_xplug">
                                    <div class="form-group">
                                        <label for="tipo_xplug">Tipo no MaestriaTech Marketplace / Mercos</label>
                                        <select id="tipo_xplug" class="form-control" <?= $bloqueio ?>>
                                            <option value="">Não informado</option>
                                            <option value="COR">Cor</option>
                                            <option value="TAMANHO">Tamanho</option>
                                            <option value="VOLTAGEM">Voltagem</option>
                                            <option value="SABOR">Sabor</option>
                                            <option value="GENERO">Gênero</option>
                                            <option value="CAMPO_EXTRA">Campo extra</option>
                                        </select>
                                        <div class="ajuda">Como a integração classifica a característica.</div>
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
                    <a href="<?= base_url('general/grade_characteristics') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('057.03') ?> href="<?= base_url('general/grade_characteristics/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/grade_characteristics') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
