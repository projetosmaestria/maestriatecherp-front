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

<?php /* Bloco de preços: demonstrativo do cálculo em linhas (exclusivo desta tela; o restante segue telas.css) */ ?>
<style>
    .bloco-precos .pr-custos { display: flex; gap: 1.5rem; justify-content: flex-end; margin-bottom: .5rem; }
    .bloco-precos .pr-custos > div { display: flex; flex-direction: column; text-align: right; }
    .bloco-precos .pr-rotulo { font-size: .8rem; color: #6c757d; }
    .bloco-precos .pr-destaque .grid-numero { font-weight: 600; font-size: 1.05rem; }
    .bloco-precos .pr-demo { border: 1px solid #e3e7eb; border-radius: 8px; overflow: hidden; }
    .bloco-precos .pr-linha { display: grid; grid-template-columns: minmax(150px, 1.5fr) repeat(3, minmax(0, 1fr)); gap: .5rem; align-items: center; padding: .3rem .75rem; border-top: 1px solid #eef1f4; }
    .bloco-precos .pr-linha:first-child { border-top: 0; }
    .bloco-precos .pr-cabecalho { background: #f6f8fa; font-size: .8rem; color: #6c757d; font-weight: 600; }
    .bloco-precos .pr-valor, .bloco-precos .pr-perc { text-align: right; font-variant-numeric: tabular-nums; position: relative; }
    .bloco-precos .pr-sinal { display: inline-block; width: 1.1rem; color: #6c757d; font-weight: 600; }
    .bloco-precos .pr-subtotal { background: #fafbfc; }
    .bloco-precos .pr-total { background: #eef4f7; font-size: 1.05rem; }
    .bloco-precos .pr-discreta { color: #6c757d; font-size: .9rem; }
    .bloco-precos .pr-sigla { display: none; }
    .bloco-precos .pr-rotulo-col { display: none; }
    .bloco-precos .pr-campo { max-width: 9rem; margin-left: auto; }
    .bloco-precos .pr-alterado { border-color: #1e1d3f; background: #f3f8fb; }
    .bloco-precos .pr-apagado { opacity: .55; }
    .bloco-precos .pr-unidades { display: grid; gap: .25rem; }
    .bloco-precos .pr-unidade { display: grid; grid-template-columns: minmax(120px, 1.3fr) repeat(4, minmax(0, 1fr)); gap: .5rem; align-items: center; padding: .3rem .5rem; border: 1px solid #eef1f4; border-radius: 6px; text-align: right; }
    .bloco-precos .pr-unidade .pr-nome { text-align: left; }
    .bloco-precos .pr-unidade .pr-rotulo-col { display: block; font-size: .7rem; color: #6c757d; }
    .bloco-precos .pr-unidade .pr-campo, .bloco-precos .form-group .pr-campo { max-width: none; }
    .bloco-precos .pr-outras-busca { max-width: 16rem; }
    .bloco-precos .pr-outra { cursor: pointer; }
    @media (max-width: 575.98px) {
        .bloco-precos .pr-custos { justify-content: space-between; }
        .bloco-precos .pr-linha { grid-template-columns: repeat(3, minmax(0, 1fr)); padding: .4rem .5rem; }
        .bloco-precos .pr-linha .pr-nome { grid-column: 1 / -1; }
        .bloco-precos .pr-cabecalho .pr-valor, .bloco-precos .pr-cabecalho .pr-perc { display: none; }
        .bloco-precos .pr-rotulo-col { display: block; font-size: .7rem; color: #6c757d; }
        .bloco-precos .pr-linha.pr-simples { grid-template-columns: minmax(0, 1fr) auto; }
        .bloco-precos .pr-linha.pr-simples .pr-nome { grid-column: auto; }
        .bloco-precos .pr-linha.pr-simples .pr-perc { display: none; }
        .bloco-precos .pr-linha.pr-simples .pr-valor::before { display: none; }
        .bloco-precos .pr-linha.pr-simples .pr-campo { width: 9rem; }
        .bloco-precos .pr-valor::before { content: "R$"; display: block; font-size: .7rem; color: #6c757d; }
        .bloco-precos .pr-perc:empty, .bloco-precos .pr-linha .pr-perc:not(:has(*)) { visibility: hidden; }
        .bloco-precos .pr-campo { max-width: none; }
        .bloco-precos .pr-unidade { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .bloco-precos .pr-unidade .pr-nome { grid-column: 1 / -1; }
        .bloco-precos .pr-outras-busca { max-width: none; }
    }
</style>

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
        <form id="form-cadastro" novalidate onsubmit="return false" data-ver-custos="<?= $ver_custos ? 1 : 0 ?>" data-pode-precos="<?= $pode_precos ? 1 : 0 ?>" data-pode-custo-composicao="<?= !empty($pode_custo_composicao) ? 1 : 0 ?>" data-tipo-padrao="<?= (int) $tipo_padrao ?>">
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
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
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
                                <input type="text" class="form-control" id="descr_reduz" name="descr_reduz" maxlength="60" autocomplete="off" <?= $bloqueio ?>>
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
                                <label for="num_original" id="rotulo_num_original">Referência</label>
                                <input type="text" class="form-control" id="num_original" name="num_original" maxlength="80" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="outro_cod" id="rotulo_outro_cod">Outro código</label>
                                <input type="text" class="form-control" id="outro_cod" name="outro_cod" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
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
                    <div class="row">
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="nivel" class="obrigatorio">Nível</label>
                                <select class="form-control" id="nivel" name="nivel" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Nível de margem do produto (Produtos &gt; Níveis).</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label class="d-block">Desconto máximo</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="usar_desc" name="usar_desc" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="usar_desc">Ativar desconto máximo</label>
                                </div>
                                <div class="ajuda">Limita o desconto nas vendas ao desconto máximo de cada tabela de preço.</div>
                            </div>
                        </div>
                        <?php if (!$pode_precos && !$leitura): ?>
                            <div class="col-12 col-md-5">
                                <div class="campo-alerta" id="aviso_precos">Para mudar preços, nível e desconto máximo é preciso a permissão "Acessar a guia Custos Preços" (009.17) ou "Preços/promoções do produto" (009.22), em Cadastros &gt; Produtos &gt; 009 - Cadastro. O cálculo continua visível para consulta.</div>
                            </div>
                        <?php endif ?>
                    </div>
                    <div id="bloco_precos" class="bloco-precos"></div>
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
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="cest">CEST</label>
                                <select class="form-control" id="cest" name="cest" <?= $bloqueio ?>>
                                    <option value="">Sem CEST</option>
                                </select>
                                <div class="ajuda">Os CEST do NCM escolhido (Tributações &gt; Tabela CEST); só para itens com substituição tributária.</div>
                                <div class="campo-alerta d-none" id="cest_alerta"></div>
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
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="tipo_item_sped">Tipo no SPED</label>
                                <select class="form-control" id="tipo_item_sped" name="tipo_item_sped" <?= $bloqueio ?>>
                                    <option value="">Pelo tipo do produto</option>
                                    <option value="MERCADORIA_PARA_REVENDA">00 Mercadoria para revenda</option>
                                    <option value="MATERIA_PRIMA">01 Matéria-prima</option>
                                    <option value="EMBALAGEM">02 Embalagem</option>
                                    <option value="PRODUTO_EM_PROCESSO">03 Produto em processo</option>
                                    <option value="PRODUTO_ACABADO">04 Produto acabado</option>
                                    <option value="SUBPRODUTO">05 Subproduto</option>
                                    <option value="PRODUTO_INTERMEDIARIO">06 Produto intermediário</option>
                                    <option value="USO_E_CONSUMO">07 Material de uso e consumo</option>
                                    <option value="ATIVO_IMOBILIZADO">08 Ativo imobilizado</option>
                                    <option value="OUTROS_INSUMOS">10 Outros insumos</option>
                                    <option value="OUTRAS">99 Outras</option>
                                </select>
                                <div class="ajuda">Preencha só se o SPED Fiscal precisar de um tipo diferente do tipo do produto. Vale também para o estoque do bloco K.</div>
                            </div>
                        </div>
                        <!-- Reforma tributária: some sem o script na base (regras.tem_uso_consumo_pessoal) -->
                        <div class="col-12 col-md-6 d-none" id="grupo_uso_consumo_pessoal">
                            <div class="form-group">
                                <label class="d-block">IBS/CBS</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input type="checkbox" class="custom-control-input" id="uso_consumo_pessoal" name="uso_consumo_pessoal" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="uso_consumo_pessoal">Uso e consumo pessoal (sem crédito na compra)</label>
                                </div>
                                <div class="ajuda">Bem de uso e consumo pessoal: a aquisição não dá direito a crédito de IBS/CBS. Não é o mesmo que o tipo "Material de consumo".</div>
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
                                <input type="checkbox" class="custom-control-input" id="mov_saldo" name="mov_saldo" ' . $bloqueio . '>
                                <label class="custom-control-label" for="mov_saldo">Movimenta M.P.T. (mercadoria em poder de terceiros)</label>
                                <div class="ajuda">Com ele marcado, as notas de transações que movimentam saldo de terceiros registram o saldo deste produto em poder do cliente ou fornecedor. Não muda o estoque, que segue a transação. Produto novo: pelo parâmetro "Produto novo movimenta M.P.T.".</div>
                            </div>
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="contr_lote_serie" name="contr_lote_serie" ' . $bloqueio . '>
                                <label class="custom-control-label" for="contr_lote_serie">Controla lote / número de série</label>
                                <div class="ajuda" id="lote_ajuda">As notas e movimentos pedem a distribuição da quantidade em lotes ou séries. Só muda com o estoque zerado; desligar só é possível enquanto o produto não tem lote ou série cadastrado.</div>
                                <div class="campo-alerta d-none" id="lote_bloqueio"></div>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">' . $numero('estoque_min', 'Estoque mínimo', '', 3) . '</div>
                        <div class="col-4 col-md-2">' . $numero('estoque_max', 'Estoque máximo', '', 3) . '</div>
                        <div class="col-4 col-md-2">' . $numero('lote_economico', 'Lote econômico', '', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('tempo_compra_dias', 'Tempo de compra (dias)', 'Dias corridos entre pedir e receber: preenche a data esperada das solicitações de compra. Em branco, vale o do grupo ou o padrão da empresa.', 0) . '</div>
                        <div class="col-6 col-md-3">' . $numero('prazo_dias_lote_mont', 'Prazo de validade do lote (dias)', 'Usado pelo lote de montagem para calcular a validade. Só com o controle de lote/série ligado.', 0) . '</div>
                    </div>
                    <div id="lote_resumo" class="d-none mb-3">
                        <label class="d-block">Lotes e séries com saldo</label>
                        <div id="lista_lotes"></div>
                        <button type="button" id="btn_ver_lotes" class="btn btn-sm btn-outline-secondary mt-2"><i class="fas fa-barcode mr-1"></i> Ver em Lotes e séries</button>
                    </div>
                    <div id="estoque_setores" class="d-none">
                        <label class="d-block">Saldo por setor</label>
                        <div id="lista_estoque"></div>
                    </div>') ?>
                <?php /* Setores (local e estoque mínimo), códigos extras e comissão de montagem: itens do menu de contexto do desktop */ ?>
                <?= $this->include('general/products/form_secoes_desktop') ?>

                <?= $secao('secao_medidas', 'Medidas e garantia', 'peso, volume, volumes e garantia', '
                    <div class="row">
                        <div class="col-6 col-md-3">' . $numero('peso', 'Peso', 'Da unidade padrão.', 4) . '</div>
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

                <?php /* Seções dos módulos contratados à parte (saxweb-modulos), só com a licença da empresa: a view do módulo usa $secao
                         e o script dele se registra em window.SAX_EXTENSOES.produto (form/principal.js lê e grava os campos) */ ?>
                <?php foreach (modulos_recurso('produto') as $nomeModulo => $produtoModulo): ?>
                    <?php if (!empty($produtoModulo['secao'])): ?>
                        <?= view($produtoModulo['secao'], ['secao' => $secao, 'leitura' => $leitura, 'bloqueio' => $bloqueio, 'method' => $method], ['saveData' => false]) ?>
                    <?php endif ?>
                    <?php if (!empty($produtoModulo['estilo'])): ?>
                        <link rel="stylesheet" href="<?= modulo_arquivo_url($nomeModulo, $produtoModulo['estilo']) ?>">
                    <?php endif ?>
                    <?php if (!empty($produtoModulo['script'])): ?>
                        <script type="module" src="<?= modulo_arquivo_url($nomeModulo, $produtoModulo['script']) ?>"></script>
                    <?php endif ?>
                <?php endforeach ?>

                <?= $secao('secao_beneficios', 'Benefício fiscal', 'código cBenef da NF-e por empresa e CST', '
                    <p class="ajuda mt-0">A NF-e leva o código da linha da <b>empresa emissora</b> que tem o <b>CST do ICMS</b> do item marcado. Cada CST deve estar em uma só linha por empresa.</p>
                    <div id="lista_beneficios" class="lista-editavel"></div>
                    ' . ($leitura ? '' : '<button type="button" id="btn_adicionar_beneficio" class="btn btn-sm btn-outline-primary mt-2"><i class="fas fa-plus mr-1"></i> Adicionar benefício</button>')) ?>

                <?= $secao('secao_fornecedores', 'Fornecedores', 'quem fornece o produto e o código dele no fornecedor', '
                    <p class="ajuda mt-0">O código do produto no fornecedor aparece nos orçamentos e cotações de compra. A última compra e o último custo são atualizados pelas compras.</p>
                    <div id="lista_fornecedores" class="lista-editavel"></div>
                    ' . ($leitura ? '' : '<button type="button" id="btn_adicionar_fornecedor" class="btn btn-sm btn-outline-primary mt-2"><i class="fas fa-plus mr-1"></i> Adicionar fornecedor</button>')) ?>

                <?php /* Autores (módulo Editora, como a aba Edição > Autores do desktop): form/autores.js mostra a seção só com o módulo contratado */ ?>
                <div id="bloco_autores" class="d-none">
                    <?= $secao('secao_autores', 'Autores', 'quem escreveu a obra e a comissão de direitos autorais', '
                        <p class="ajuda mt-0">O autor é escolhido no cadastro de fornecedores. A comissão é o percentual de direitos autorais que a apuração da Editora calcula sobre as vendas deste produto.</p>
                        <div id="lista_autores" class="lista-editavel"></div>
                        <div id="total_autores" class="grid-subtitulo mt-1"></div>
                        ' . ($leitura ? '' : '<button type="button" id="btn_adicionar_autor" class="btn btn-sm btn-outline-primary mt-2"><i class="fas fa-plus mr-1"></i> Adicionar autor</button>')) ?>
                </div>

                <?php /* Especialidades (módulo Editora, como a aba Especialidades do desktop): form/especialidades.js mostra a seção só com o módulo contratado */ ?>
                <div id="bloco_especialidades" class="d-none">
                    <?= $secao('secao_especialidades', 'Especialidades', 'áreas de interesse do produto', '
                        <p class="ajuda mt-0">As especialidades vêm do cadastro Editora &gt; Cadastro &gt; Especialidades, o mesmo usado no cadastro de clientes.</p>
                        <div class="d-flex flex-wrap align-items-center mb-2" id="lista_especialidades" style="gap:.4rem"></div>
                        <p class="text-muted mb-2" id="especialidades_vazio">Nenhuma especialidade.</p>
                        ' . ($leitura ? '' : '<div class="input-group input-group-sm mb-2" style="max-width:420px">
                            <select class="form-control form-control-sm" id="incluir_especialidade" aria-label="Incluir especialidade"><option value="">Incluir especialidade…</option></select>
                            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_add_especialidade" title="Incluir"><i class="fas fa-plus"></i></button></div>
                        </div>')) ?>
                </div>

                <div class="card"><div class="card-header">
                    <a data-toggle="collapse" href="#secao_estrutura" role="button" aria-expanded="false" aria-controls="secao_estrutura">
                        <span>Estrutura (composição) <small id="resumo_estrutura">· componentes, quantidades, perdas e custo</small></span><i class="fas fa-angle-down"></i></a>
                </div><div id="secao_estrutura" class="collapse"><div class="card-body">
                    <p class="ajuda mt-0">Componentes (subprodutos) para fazer <b>uma unidade</b> deste produto, na unidade de saída de cada componente. A ordem de produção do PPCP e o lote de montagem usam a quantidade; o custo pela composição soma (quantidade + perda) × custo médio de cada componente.</p>
                    <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                        <?php if (!$leitura): ?>
                            <button type="button" id="btn_adicionar_componente" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Adicionar componente</button>
                            <button type="button" id="btn_copiar_estrutura" class="btn btn-sm btn-outline-secondary"><i class="fas fa-copy mr-1"></i> Copiar estrutura de outro produto</button>
                        <?php endif ?>
                        <?php if ($method != 'create'): ?>
                            <div class="btn-group">
                                <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-export mr-1"></i> Exportar estrutura</button>
                                <div class="dropdown-menu">
                                    <a class="dropdown-item" <?= bloqueio_permissao('009.05') ?> href="<?= base_url('general/products/estrutura/' . $id . '/pdf') ?>" target="_blank" rel="noopener"><i class="fas fa-file-pdf fa-fw mr-2"></i>Relatório em PDF</a>
                                    <a class="dropdown-item" <?= bloqueio_permissao('009.05') ?> href="<?= base_url('general/products/estrutura/' . $id . '/xlsx') ?>"><i class="fas fa-file-excel fa-fw mr-2"></i>Planilha XLSX</a>
                                </div>
                            </div>
                            <button type="button" id="btn_onde_usado" class="btn btn-sm btn-outline-secondary" <?= bloqueio_permissao('009.08') ?>><i class="fas fa-project-diagram mr-1"></i> Onde é usado</button>
                            <?php if ($leitura): ?>
                                <button type="button" id="btn_custo_composicao" class="btn btn-sm btn-outline-secondary" <?= bloqueio_permissao('009.24') ?>><i class="fas fa-calculator mr-1"></i> Atualizar custo pela composição</button>
                            <?php endif ?>
                        <?php endif ?>
                    </div>
                    <div id="lista_estrutura" class="lista-editavel"></div>
                    <div id="estrutura_totais" class="tela-resumo mt-2 d-none"></div>
                    <?php /* Painéis dos módulos contratados à parte sobre as linhas da estrutura (form/estrutura.js linhasDaEstrutura()) */ ?>
                    <div id="estrutura_extensoes"></div>
                    <?php if ($method != 'create'): ?><div id="estrutura_usado_em" class="ajuda mt-2"></div><?php endif ?>
                    <div class="row mt-3">
                        <div class="col-6 col-md-3"><?= $numero('valor_unidade_produzida', 'Valor por unidade produzida', 'Pago por unidade no apontamento da produção (PPCP).', 4) ?></div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="local_produto">Local do produto</label>
                                <select class="form-control" id="local_produto" name="local_produto" <?= $bloqueio ?>><option value="">Sem local</option></select>
                                <div class="ajuda">Setor onde o produto fica (PCP).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <label class="d-block">Roteiro padrão (PCP)</label>
                            <div id="roteiro_padrao_info" class="text-muted">—</div>
                        </div>
                    </div>
                </div></div></div>

                <?= $secao('secao_observacoes', 'Observações', 'informação, mensagem ao vender e anotações internas', '
                    <div class="form-group">
                        <label for="aplicacao">Informação</label>
                        <textarea class="form-control" id="aplicacao" name="aplicacao" rows="2" ' . $bloqueio . '></textarea>
                        <div class="ajuda">Texto complementar do produto (no SAX desktop, aba Informação). Se ficar vazio, recebe a descrição ao gravar.</div>
                    </div>
                    <div class="form-group">
                        <label for="msg_produto">Mensagem ao vender</label>
                        <input type="text" class="form-control" id="msg_produto" name="msg_produto" maxlength="255" autocomplete="off" ' . $bloqueio . '>
                        <div class="ajuda">Aviso exibido ao incluir o produto num pedido.</div>
                    </div>
                    <div class="form-group">
                        <label for="observacoes">Observação 1</label>
                        <textarea class="form-control" id="observacoes" name="observacoes" rows="3" ' . $bloqueio . '></textarea>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="observacoes2">Observação 2</label>
                                <textarea class="form-control" id="observacoes2" name="observacoes2" rows="3" ' . $bloqueio . '></textarea>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="observacoes3">Observação 3</label>
                                <textarea class="form-control" id="observacoes3" name="observacoes3" rows="3" ' . $bloqueio . '></textarea>
                            </div>
                        </div>
                    </div>') ?>

                <?php if ($method != 'create'): ?>
                    <?= $secao('secao_fotos', 'Fotos', 'a primeira é a principal', '
                        <p class="ajuda mt-0" id="fotos_situacao"></p>
                        <div class="campo-alerta d-none mb-2" id="fotos_aviso"></div>
                        <div id="lista_fotos" class="fotos-produto"></div>
                        ' . ($leitura ? '' : '<div class="mt-2">
                            <input type="file" id="foto_arquivo" accept="image/jpeg,image/png,image/gif,image/webp" class="d-none" multiple>
                            <button type="button" id="btn_adicionar_foto" class="btn btn-sm btn-outline-primary" ' . bloqueio_permissao('009.09') . '><i class="fas fa-camera mr-1"></i> Adicionar fotos</button>
                            <span class="ajuda ml-2"><span id="fotos_formatos">JPG ou PNG</span> de até 5 MB. As fotos são gravadas na hora, sem precisar salvar.</span>
                        </div>')) ?>
                <?php endif ?>

                <?php /* Anexos ("Anexar documentos" do desktop): no produto novo só o aviso para salvar antes */ ?>
                <?= $this->include('general/products/form_anexos') ?>

                <?php if ($method != 'create'): ?>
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
