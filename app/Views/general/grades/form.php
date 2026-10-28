<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova grade', 'edit' => 'Editar grade', 'view' => 'Grade'][$method] ?? '';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false) use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($obrigatorio ? '' : '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . '</div>';
};

/** Campo numérico com vírgula decimal. */
$numero = function (string $campo, string $rotulo, int $casas = 2) use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" inputmode="decimal" class="form-control text-right campo-numero" data-casas="' . $casas . '" id="' . $campo . '" name="' . $campo . '" autocomplete="off" ' . $bloqueio . '>'
        . '</div>';
};

/** Seção recolhível. */
$secao = function (string $id, string $titulo, string $resumo, string $corpo) {
    return '<div class="card"><div class="card-header">'
        . '<a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . esc($titulo) . ' <small class="d-none d-md-inline">· ' . esc($resumo) . '</small></span><i class="fas fa-angle-down"></i></a>'
        . '</div><div id="' . $id . '" class="collapse"><div class="card-body">' . $corpo . '</div></div></div>';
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
                <label class="custom-control-label" for="ativo">Grade ativa</label>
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
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control text-uppercase" id="descricao" name="descricao" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Base do nome dos produtos: ex.: CAMISETA BÁSICA gera CAMISETA BÁSICA AZUL M.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($tipos as $valor => $nome): ?>
                                        <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="descr_reduz">Descrição reduzida</label>
                                <input type="text" class="form-control text-uppercase" id="descr_reduz" name="descr_reduz" maxlength="60" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="num_original">Referência</label>
                                <input type="text" class="form-control text-uppercase" id="num_original" name="num_original" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="outro_cod">Outro código</label>
                                <input type="text" class="form-control text-uppercase" id="outro_cod" name="outro_cod" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="carac_descr">Características no nome do produto</label>
                                <select class="form-control" id="carac_descr" name="carac_descr" <?= $bloqueio ?>>
                                    <option value="C">Incluir na descrição do produto</option>
                                    <option value="I">Só nas impressões</option>
                                    <option value="N">Não incluir</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('grupo', 'Grupo', 'Escolha o grupo', true) ?></div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="subgrupo">Subgrupo</label>
                                <select class="form-control" id="subgrupo" name="subgrupo" <?= $bloqueio ?>>
                                    <option value="0">Sem subgrupo</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6"><?= $busca('marca', 'Marca', 'Sem marca') ?></div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="categoria">Categoria</label>
                                <select class="form-control" id="categoria" name="categoria" <?= $bloqueio ?>>
                                    <option value="0">Sem categoria</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Variações <small class="text-muted ml-1" id="resumo_variacoes"></small></h2></div>
                <div class="card-body">
                    <?php if (!$leitura): ?>
                        <p class="ajuda mt-0">Escolha as características (ex.: COR e TAMANHO), marque os valores e clique em <b>Gerar variações</b>: cada combinação vira um produto. Combinações que já existem não são repetidas. As características e os valores são cadastrados em <a href="<?= base_url('general/grade_characteristics') ?>" target="_blank" rel="noopener">Características de grade</a>.</p>
                        <div class="form-group">
                            <label class="obrigatorio">Características</label>
                            <div id="lista_eixos" class="d-flex flex-wrap" style="gap: .25rem 1rem"><span class="text-muted">Carregando...</span></div>
                        </div>
                        <div id="valores_eixos" class="row"></div>
                        <button type="button" id="btn_gerar" class="btn btn-outline-primary btn-sm mb-3"><i class="fas fa-cogs mr-1"></i> Gerar variações</button>
                    <?php endif ?>
                    <div id="lista_variacoes"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title">Unidades de medida <small class="text-muted ml-1" id="resumo_unidades"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btn_adicionar_unidade" class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar unidade</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Valem para todos os produtos da grade. Ao alterar aqui, as unidades dos produtos são atualizadas.</p>
                    <div id="lista_unidades" class="lista-editavel"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Preços</h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">O preço alterado aqui é copiado para todos os produtos da grade. Um preço ajustado num produto só é sobrescrito quando o preço daquela tabela muda na grade.</p>
                    <div id="lista_precos" class="lista-editavel"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Fiscal</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('class_fiscal', 'Classificação fiscal (NCM)', 'Escolha o NCM', true) ?></div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="origem">Origem da mercadoria</label>
                                <select class="form-control" id="origem" name="origem" <?= $bloqueio ?>>
                                    <?php foreach ($origens as $valor => $nome): ?>
                                        <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="produto_sem_gtin" name="produto_sem_gtin" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="produto_sem_gtin">Produtos sem GTIN (envia "SEM GTIN" na nota)</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $secao('secao_estoque', 'Estoque', 'controle, mínimo e máximo', '
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="mov_saldo" name="mov_saldo" checked ' . $bloqueio . '>
                                <label class="custom-control-label" for="mov_saldo">Movimenta estoque</label>
                            </div>
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="contr_lote_serie" name="contr_lote_serie" ' . $bloqueio . '>
                                <label class="custom-control-label" for="contr_lote_serie">Controla lote / número de série</label>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">' . $numero('estoque_min', 'Estoque mínimo', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('estoque_max', 'Estoque máximo', 3) . '</div>
                    </div>') ?>

                <?= $secao('secao_medidas', 'Medidas e garantia', 'peso, volume, volumes e garantia', '
                    <div class="row">
                        <div class="col-6 col-md-3">' . $numero('peso', 'Peso (kg)', 4) . '</div>
                        <div class="col-6 col-md-3">' . $numero('cm_cubico', 'Volume (cm³)', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('volumes', 'Volumes', 2) . '</div>
                        <div class="col-6 col-md-3">' . $numero('garantia', 'Garantia (meses)', 0) . '</div>
                    </div>') ?>

                <?= $secao('secao_ecommerce', 'E-commerce', 'descrição detalhada', '
                    <div class="form-group">
                        <label for="descricao_ecommerce">Descrição para e-commerce</label>
                        <textarea class="form-control" id="descricao_ecommerce" name="descricao_ecommerce" rows="3" maxlength="200" ' . $bloqueio . '></textarea>
                    </div>
                    <div class="form-group">
                        <label for="informacao_html">Informações técnicas (HTML)</label>
                        <textarea class="form-control" id="informacao_html" name="informacao_html" rows="4" ' . $bloqueio . '></textarea>
                    </div>') ?>

                <?= $secao('secao_observacoes', 'Observações', 'mensagem ao vender e anotações internas', '
                    <div class="form-group">
                        <label for="msg_produto">Mensagem ao vender</label>
                        <input type="text" class="form-control" id="msg_produto" name="msg_produto" maxlength="255" autocomplete="off" ' . $bloqueio . '>
                    </div>
                    <div class="form-group">
                        <label for="observacoes">Observações</label>
                        <textarea class="form-control" id="observacoes" name="observacoes" rows="3" ' . $bloqueio . '></textarea>
                    </div>') ?>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/grades') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('300.03') ?> href="<?= base_url('general/grades/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/grades') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
