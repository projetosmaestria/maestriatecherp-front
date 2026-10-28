<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo produto', 'edit' => 'Editar produto', 'view' => 'Produto'][$method] ?? '';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', bool $obrigatorio = false) use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($obrigatorio ? '' : '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '<div class="campo-alerta d-none" id="' . $campo . '_alerta"></div>'
        . '</div>';
};

/** Campo numérico com vírgula decimal. */
$numero = function (string $campo, string $rotulo, string $ajuda = '', int $casas = 2) use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" inputmode="decimal" class="form-control text-right campo-numero" data-casas="' . $casas . '" id="' . $campo . '" name="' . $campo . '" autocomplete="off" ' . $bloqueio . '>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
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
                <div id="aviso_grade" class="text-muted small d-none"></div>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Produto ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false" data-ver-custos="<?= $ver_custos ? 1 : 0 ?>">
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
                                <div class="ajuda">Nome do produto como aparece em pedidos e notas fiscais.</div>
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
                                <div class="ajuda">Usada em cupons e etiquetas com pouco espaço.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="num_fabricante">Código de barras</label>
                                <input type="text" class="form-control" id="num_fabricante" name="num_fabricante" maxlength="80" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Não pode repetir o de outro produto.</div>
                                <div class="campo-alerta d-none" id="num_fabricante_alerta"></div>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="num_original">Referência</label>
                                <input type="text" class="form-control text-uppercase" id="num_original" name="num_original" maxlength="80" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="outro_cod">Outro código</label>
                                <input type="text" class="form-control text-uppercase" id="outro_cod" name="outro_cod" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Classificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('grupo', 'Grupo', 'Escolha o grupo', '', true) ?></div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="subgrupo">Subgrupo</label>
                                <select class="form-control" id="subgrupo" name="subgrupo" <?= $bloqueio ?>>
                                    <option value="0">Sem subgrupo</option>
                                </select>
                                <div class="ajuda">Os subgrupos do grupo escolhido.</div>
                                <div class="campo-alerta d-none" id="subgrupo_alerta"></div>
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
                <div class="card-header d-flex align-items-center justify-content-between">
                    <h2 class="card-title">Unidades de medida <small class="text-muted ml-1" id="resumo_unidades"></small></h2>
                    <?php if (!$leitura): ?>
                        <button type="button" id="btn_adicionar_unidade" class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar unidade</button>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">A unidade <b>padrão de saída</b> é a usada nas vendas e a <b>padrão de entrada</b>, nas compras. A quantidade diz quantas unidades básicas cabem na unidade (ex.: CX com 12).</p>
                    <div id="lista_unidades" class="lista-editavel"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Preços</h2></div>
                <div class="card-body">
                    <div id="lista_precos" class="lista-editavel"></div>
                    <div class="row mt-2" id="linha_custos">
                        <div class="col-6 col-md-3">
                            <div class="form-group mb-1">
                                <label>Último custo</label>
                                <div class="form-control-plaintext grid-numero" id="ult_custo">—</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group mb-1">
                                <label>Custo médio</label>
                                <div class="form-control-plaintext grid-numero" id="custo_medio">—</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="ajuda mt-md-4" id="ajuda_custos">Os custos são atualizados pelas compras. Margens, lucro e preço mínimo continuam calculados pelo SAX desktop.</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Fiscal</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('class_fiscal', 'Classificação fiscal (NCM)', 'Escolha o NCM', '', true) ?></div>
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
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="cest">CEST</label>
                                <input type="text" inputmode="numeric" class="form-control" id="cest" name="cest" maxlength="7" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">7 dígitos; só para itens com substituição tributária.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="cbenef">Benefício fiscal (cBenef)</label>
                                <input type="text" class="form-control text-uppercase" id="cbenef" name="cbenef" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label class="d-block">GTIN na NF-e</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="produto_sem_gtin" name="produto_sem_gtin" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="produto_sem_gtin">Produto sem GTIN (envia "SEM GTIN" na nota)</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $secao('secao_estoque', 'Estoque', 'controle, mínimo, máximo e saldo por setor', '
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
                        <div class="col-4 col-md-2">' . $numero('estoque_min', 'Estoque mínimo', '', 3) . '</div>
                        <div class="col-4 col-md-2">' . $numero('estoque_max', 'Estoque máximo', '', 3) . '</div>
                        <div class="col-4 col-md-2">' . $numero('lote_economico', 'Lote econômico', '', 3) . '</div>
                    </div>
                    <div id="estoque_setores" class="d-none">
                        <label class="d-block">Saldo por setor</label>
                        <div id="lista_estoque"></div>
                    </div>') ?>

                <?= $secao('secao_medidas', 'Medidas e garantia', 'peso, volume, volumes e garantia', '
                    <div class="row">
                        <div class="col-6 col-md-3">' . $numero('peso', 'Peso (kg)', '', 4) . '</div>
                        <div class="col-6 col-md-3">' . $numero('cm_cubico', 'Volume (cm³)', '', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('volumes', 'Volumes', 'Quantidade de volumes por unidade.', 2) . '</div>
                        <div class="col-6 col-md-3">' . $numero('garantia', 'Garantia (meses)', '', 0) . '</div>
                    </div>') ?>

                <?= $secao('secao_ecommerce', 'E-commerce', 'descrição detalhada e vídeo', '
                    <div class="form-group">
                        <label for="descricao_ecommerce">Descrição para e-commerce</label>
                        <textarea class="form-control" id="descricao_ecommerce" name="descricao_ecommerce" rows="4" ' . $bloqueio . '></textarea>
                    </div>
                    <div class="form-group">
                        <label for="informacao_html">Informações técnicas (HTML)</label>
                        <textarea class="form-control" id="informacao_html" name="informacao_html" rows="4" ' . $bloqueio . '></textarea>
                        <div class="ajuda">Aceita marcação HTML simples; é enviada às integrações de loja virtual.</div>
                    </div>
                    <div class="form-group">
                        <label for="url_video">Endereço do vídeo</label>
                        <input type="url" class="form-control" id="url_video" name="url_video" autocomplete="off" ' . $bloqueio . '>
                    </div>') ?>

                <?= $secao('secao_observacoes', 'Observações', 'mensagem ao vender e anotações internas', '
                    <div class="form-group">
                        <label for="msg_produto">Mensagem ao vender</label>
                        <input type="text" class="form-control" id="msg_produto" name="msg_produto" maxlength="255" autocomplete="off" ' . $bloqueio . '>
                        <div class="ajuda">Aviso exibido ao incluir o produto num pedido.</div>
                    </div>
                    <div class="form-group">
                        <label for="observacoes">Observações</label>
                        <textarea class="form-control" id="observacoes" name="observacoes" rows="3" ' . $bloqueio . '></textarea>
                    </div>') ?>

                <?php if ($method != 'create'): ?>
                    <?= $secao('secao_fotos', 'Fotos', 'a primeira é a principal', '
                        <div id="lista_fotos" class="fotos-produto"></div>
                        ' . ($leitura ? '' : '<div class="mt-2">
                            <input type="file" id="foto_arquivo" accept="image/jpeg,image/png,image/gif,image/webp" class="d-none" multiple>
                            <button type="button" id="btn_adicionar_foto" class="btn btn-sm btn-outline-primary" ' . bloqueio_permissao('009.09') . '><i class="fas fa-camera mr-1"></i> Adicionar fotos</button>
                            <span class="ajuda ml-2">JPG, PNG, GIF ou WebP de até 5 MB. As fotos são gravadas na hora, sem precisar salvar.</span>
                        </div>')) ?>

                    <?= $secao('secao_uso', 'Uso do produto', 'movimentos e vínculos que impedem a exclusão', '
                        <div id="uso" class="text-muted">—</div>') ?>

                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/products') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('009.03') ?> href="<?= base_url('general/products/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/products') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
