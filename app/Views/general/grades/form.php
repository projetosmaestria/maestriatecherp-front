<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova grade', 'edit' => 'Editar grade', 'view' => 'Grade'][$method] ?? '';
$pode_precos = $pode_precos ?? true;

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($obrigatorio ? '' : '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};

/** Campo numérico com vírgula decimal. */
$numero = function (string $campo, string $rotulo, int $casas = 2, string $ajuda = '') use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" inputmode="decimal" class="form-control text-right campo-numero" data-casas="' . $casas . '" id="' . $campo . '" name="' . $campo . '" autocomplete="off" ' . $bloqueio . '>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};

/** Campo de texto simples. */
$texto = function (string $campo, string $rotulo, int $max, string $ajuda = '', string $extra = '') use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '" id="rotulo_' . $campo . '">' . esc($rotulo) . '</label>'
        . '<input type="text" class="form-control" id="' . $campo . '" name="' . $campo . '" maxlength="' . $max . '" autocomplete="off" ' . $bloqueio . ' ' . $extra . '>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};

/** Chave liga/desliga. */
$chave = function (string $campo, string $rotulo, string $ajuda = '') use ($bloqueio) {
    return '<div class="custom-control custom-switch mb-2">'
        . '<input type="checkbox" class="custom-control-input" id="' . $campo . '" name="' . $campo . '" ' . $bloqueio . '>'
        . '<label class="custom-control-label" for="' . $campo . '">' . esc($rotulo) . '</label>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};

/** Área de texto. */
$area = function (string $campo, string $rotulo, int $linhas = 3, string $ajuda = '', int $max = 0) use ($bloqueio) {
    return '<div class="form-group">'
        . '<label for="' . $campo . '">' . esc($rotulo) . '</label>'
        . '<textarea class="form-control" id="' . $campo . '" name="' . $campo . '" rows="' . $linhas . '"' . ($max ? ' maxlength="' . $max . '"' : '') . ' ' . $bloqueio . '></textarea>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};

/** Seção recolhível. */
$secao = function (string $id, string $titulo, string $resumo, string $corpo) {
    return '<div class="card"><div class="card-header">'
        . '<a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . esc($titulo) . ' <small class="d-none d-md-inline" id="resumo_' . $id . '">· ' . esc($resumo) . '</small></span><i class="fas fa-angle-down"></i></a>'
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
        <?php if ($method == 'create'): ?>
            <div class="alert alert-info d-none" id="aviso_copia" role="status"><i class="fas fa-clone mr-2"></i><span></span></div>
        <?php endif ?>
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
                                <input type="text" class="form-control" id="descricao" name="descricao" maxlength="150" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Base do nome dos produtos: ex.: Camiseta básica gera "Camiseta básica - Azul/M" (ou o modelo do card Variações).</div>
                                <div class="campo-alerta d-none" id="descricao_alerta"></div>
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
                        <div class="col-12 col-md-4"><?= $texto('descr_reduz', 'Descrição reduzida', 60) ?></div>
                        <div class="col-6 col-md-2"><?= $texto('num_original', 'Identificação 1', 20) ?></div>
                        <div class="col-6 col-md-2"><?= $texto('outro_cod', 'Identificação 2', 20) ?></div>
                        <div class="col-12 col-md-4"><?= $texto('num_fabricante', 'Código de barras da grade', 20, 'Código da grade (o de cada produto fica no card Variações).', 'style="text-transform: uppercase"') ?></div>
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
                        <p class="ajuda mt-0">Escolha as características (ex.: cor e tamanho), marque os valores e clique em <b>Gerar variações</b>: cada combinação vira um produto. Combinações que já existem não são repetidas. As características e os valores são cadastrados em <a href="<?= base_url('general/grade_characteristics') ?>" target="_blank" rel="noopener">Características de grade</a>.</p>
                        <div class="form-group">
                            <label class="obrigatorio">Características</label>
                            <div id="lista_eixos" class="d-flex flex-wrap" style="gap: .25rem 1rem"><span class="text-muted">Carregando...</span></div>
                        </div>
                        <div id="valores_eixos" class="row"></div>
                        <button type="button" id="btn_gerar" class="btn btn-outline-primary btn-sm mb-3"><i class="fas fa-cogs mr-1"></i> Gerar variações</button>
                    <?php endif ?>
                    <div id="lista_variacoes"></div>
                    <p class="ajuda mb-3">Código de barras vazio: ao salvar, o produto recebe o próprio código com 6 dígitos (ex.: 000123). Peso vazio: vale o peso da grade (card Medidas e garantia).</p>

                    <h3 class="h6 mt-2">Descrição dos produtos</h3>
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo_identificacao">Onde gravar a descrição montada</label>
                                <select class="form-control" id="tipo_identificacao" name="tipo_identificacao" <?= $bloqueio ?>>
                                    <option value="0">Na descrição do produto</option>
                                    <option value="1" id="opcao_identificacao_1">Na Identificação 1</option>
                                    <option value="2" id="opcao_identificacao_2">Na Identificação 2</option>
                                </select>
                                <div class="ajuda">Nas identificações, a descrição do produto fica "descrição da grade - valores".</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="configuracao_nome_produto">Modelo da descrição</label>
                                <input type="text" class="form-control" id="configuracao_nome_produto" name="configuracao_nome_produto" maxlength="255" autocomplete="off" placeholder="[GRADE.DESCRIÇÃO] - [COR.VALOR] / [TAMANHO.VALOR]" <?= $bloqueio ?>>
                                <div class="ajuda">Vazio: "descrição da grade - valor/valor". Clique num marcador abaixo para incluí-lo onde está o cursor.</div>
                            </div>
                        </div>
                    </div>
                    <?php if (!$leitura): ?>
                        <div id="marcadores" class="d-flex flex-wrap mb-2" style="gap: .25rem"></div>
                    <?php endif ?>
                    <div class="tela-resumo" id="previa_descricao"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center" style="gap: .5rem">
                    <h2 class="card-title">Unidades de medida <small class="text-muted ml-1" id="resumo_unidades"></small></h2>
                    <?php if (!$leitura): ?>
                        <div class="ml-auto d-flex flex-wrap" style="gap: .5rem">
                            <button type="button" id="btn_copiar_unidades" class="btn btn-sm btn-outline-secondary"><i class="fas fa-copy mr-1"></i> Copiar de outra grade</button>
                            <button type="button" id="btn_adicionar_unidade" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Adicionar unidade</button>
                        </div>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0">Valem para todos os produtos da grade. Ao alterar aqui, as unidades dos produtos são atualizadas.<span id="ajuda_barras_auto" class="d-none"> Unidade sem código de barras recebe um código automático ao salvar (990 + código da grade + quantidade).</span></p>
                    <div id="lista_unidades" class="lista-editavel"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Preços</h2></div>
                <div class="card-body">
                    <p class="ajuda mt-0">O cálculo é o mesmo do cadastro de produtos. Ao salvar, o preço de cada tabela alterada aqui vai também para todos os produtos da grade (com a margem, a promoção e os descontos); o lucro de cada produto é calculado pelo custo dele.</p>
                    <div class="row">
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-md-3"><?= $numero('custo_medio', 'Custo médio da grade', 4) ?></div>
                            <div class="col-6 col-md-3"><?= $numero('ult_custo', 'Último custo da grade', 4) ?></div>
                            <div class="col-12 col-md-6 d-flex align-items-end">
                                <div class="form-group w-100">
                                    <?php if (!$leitura): ?>
                                        <button type="button" id="btn_custo_engenharia" class="btn btn-sm btn-outline-secondary" <?= bloqueio_permissao('009.24') ?>><i class="fas fa-calculator mr-1"></i> Usar o custo da engenharia</button>
                                    <?php endif ?>
                                    <div class="ajuda" id="ajuda_custo">O custo médio novo recalcula os preços das tabelas pela regra de cada uma; ao salvar, você escolhe se os produtos da grade recebem o custo novo.</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="nivel">Nível</label>
                                <select class="form-control" id="nivel" name="nivel" <?= $bloqueio ?>><option value="">Sem nível</option></select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 d-flex align-items-center"><?= $chave('usar_desc', 'Usar desconto máximo') ?></div>
                        <div class="col-6 col-md-3 d-flex align-items-center"><?= $chave('indexado', 'Indexado', 'Custo e preço pelo índice financeiro.') ?></div>
                        <?php if (!$pode_precos && !$leitura): ?>
                            <div class="col-12">
                                <div class="campo-alerta" id="aviso_precos">Para mudar preços, custo médio e nível é preciso a permissão "Acessar a guia Custos Preços" (009.17) ou "Preços/promoções do produto" (009.22), em Cadastros &gt; Produtos &gt; 009 - Cadastro. O cálculo continua visível para consulta.</div>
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
                        <div class="col-12 col-md-6"><?= $busca('class_fiscal', 'Classificação fiscal (NCM)', 'Escolha o NCM', true) ?></div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="origem">Origem da mercadoria</label>
                                <select class="form-control" id="origem" name="origem" <?= $bloqueio ?>>
                                    <?php foreach ($origens as $valor => $nome): ?>
                                        <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-2"><?= $texto('ppb', 'PPB', 20, 'Processo produtivo básico.') ?></div>
                        <div class="col-12"><?= $chave('produto_sem_gtin', 'Produtos sem GTIN (envia "SEM GTIN" na nota)') ?></div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $secao('secao_estoque', 'Estoque', 'controle, mínimo, máximo e local', '
                    <div class="row">
                        <div class="col-12 col-md-6">' . $chave('mov_saldo', 'Movimenta M.P.T. (mercadoria em poder de terceiros)') . $chave('contr_lote_serie', 'Controla lote / número de série') . '</div>
                        <div class="col-6 col-md-3">' . $numero('estoque_min', 'Estoque mínimo', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('estoque_max', 'Estoque máximo', 3) . '</div>
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="local_produto">Local do produto</label>
                                <select class="form-control" id="local_produto" name="local_produto" ' . $bloqueio . '><option value="">Não informado</option></select>
                                <div class="ajuda">Setor onde os produtos ficam (PCP e separação).</div>
                            </div>
                        </div>
                    </div>') ?>

                <?= $secao('secao_medidas', 'Medidas e garantia', 'peso, volume, volumes e garantia', '
                    <div class="row">
                        <div class="col-6 col-md-3">' . $numero('peso', 'Peso (kg)', 4, 'Vale para as variações sem peso próprio.') . '</div>
                        <div class="col-6 col-md-3">' . $numero('cm_cubico', 'Volume (cm³)', 3) . '</div>
                        <div class="col-6 col-md-3">' . $numero('volumes', 'Volumes', 2) . '</div>
                        <div class="col-6 col-md-3">' . $numero('garantia', 'Garantia (meses)', 0) . '</div>
                    </div>') ?>

                <?= $secao('secao_caracteristicas', 'Características técnicas', 'medidas e dados técnicos dos produtos', '
                    <p class="ajuda mt-0">Marque as características dos produtos da grade e informe o valor (cadastradas em Produtos &gt; Características). Ao salvar, vão para todos os produtos da grade.</p>
                    <div id="lista_caracteristicas_tecnicas"></div>
                    <div class="form-group mt-2" style="max-width: 26rem">
                        <label for="carac_descr">Características técnicas na descrição</label>
                        <select class="form-control" id="carac_descr" name="carac_descr" ' . $bloqueio . '>
                            <option value="C">Durante a inclusão do produto</option>
                            <option value="I">Apenas nas impressões</option>
                            <option value="N">Não incluir</option>
                        </select>
                        <div class="ajuda">"Apenas nas impressões": na grade nova, os valores marcados entram no fim da descrição da grade (ex.: " - 10MM x 3UND"), como no SAX desktop.</div>
                    </div>') ?>

                <div class="card"><div class="card-header">
                    <a data-toggle="collapse" href="#secao_engenharia" role="button" aria-expanded="false" aria-controls="secao_engenharia">
                        <span>Estrutura e serviços <small id="resumo_estrutura">· componentes e serviços para fabricar os produtos</small></span><i class="fas fa-angle-down"></i></a>
                </div><div id="secao_engenharia" class="collapse"><div class="card-body">
                    <p class="ajuda mt-0">Componentes (subprodutos) e serviços para fazer <b>uma unidade</b> de cada produto da grade. Ao salvar, vão para todos os produtos da grade (os componentes vindos dos valores das características ficam).</p>
                    <?php if (!$leitura): ?>
                        <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                            <button type="button" id="btn_adicionar_componente" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Adicionar componente</button>
                            <button type="button" id="btn_copiar_estrutura" class="btn btn-sm btn-outline-secondary"><i class="fas fa-copy mr-1"></i> Copiar estrutura de um produto</button>
                        </div>
                    <?php endif ?>
                    <div id="lista_estrutura" class="lista-editavel"></div>
                    <div id="estrutura_totais" class="tela-resumo mt-2 d-none"></div>

                    <div class="d-flex flex-wrap align-items-center mt-3 mb-2" style="gap:.5rem">
                        <h3 class="h6 mb-0">Serviços</h3>
                        <?php if (!$leitura): ?>
                            <button type="button" id="btn_adicionar_servico" class="btn btn-sm btn-outline-primary ml-auto"><i class="fas fa-plus mr-1"></i> Adicionar serviço</button>
                        <?php endif ?>
                    </div>
                    <div id="lista_servicos" class="lista-editavel"></div>
                    <div id="engenharia_total" class="tela-resumo mt-2"></div>
                </div></div></div>

                <?php if ($method != 'create'): ?>
                    <?= $secao('secao_fotos', 'Fotos', 'valem para todos os produtos da grade', '
                        <p class="ajuda mt-0" id="fotos_situacao"></p>
                        <div class="campo-alerta d-none mb-2" id="fotos_aviso"></div>
                        <div id="lista_fotos" class="fotos-produto"></div>
                        ' . ($leitura ? '' : '<div class="mt-2">
                            <input type="file" id="foto_arquivo" accept="image/jpeg,image/png,image/gif,image/webp" class="d-none" multiple>
                            <button type="button" id="btn_adicionar_foto" class="btn btn-sm btn-outline-primary" ' . bloqueio_permissao('300.03') . '><i class="fas fa-camera mr-1"></i> Adicionar fotos</button>
                            <span class="ajuda ml-2"><span id="fotos_formatos">JPG ou PNG</span> de até 5 MB. As fotos são gravadas na hora (sem precisar salvar) e vão para todos os produtos da grade.</span>
                        </div>')) ?>
                <?php endif ?>

                <?= $secao('secao_etiquetas', 'Etiquetas', 'imagens impressas nas etiquetas dos produtos', '
                    <p class="ajuda mt-0">Imagens cadastradas em Produtos &gt; Etiquetas do produto. Ao salvar, valem para todos os produtos da grade, nesta ordem.</p>
                    <div id="lista_etiquetas" class="lista-editavel"></div>
                    ' . ($leitura ? '' : '<div class="d-flex flex-wrap mt-2" style="gap:.5rem">
                        <button type="button" id="btn_adicionar_etiqueta" class="btn btn-sm btn-outline-primary"><i class="fas fa-plus mr-1"></i> Adicionar etiqueta</button>
                        <button type="button" id="btn_copiar_etiquetas" class="btn btn-sm btn-outline-secondary"><i class="fas fa-copy mr-1"></i> Copiar de outra grade</button>
                    </div>')) ?>

                <?= $secao('secao_ecommerce', 'E-commerce', 'site, descrições e integrações', '
                    <div class="row">
                        <div class="col-12">' . $chave('destacar', 'Destacar no site') . '</div>
                        <div class="col-12 col-md-6">' . $area('descricao_ecommerce', 'Descrição para e-commerce', 3, 'Nos produtos sai com os valores da variação (ex.: "... - Azul/M").', 200) . '</div>
                        <div class="col-12 col-md-6">' . $area('descricao_ecommerce_lingua_2', 'Descrição para e-commerce (2ª língua)', 3) . '</div>
                        <div class="col-12">' . $area('informacao_html', 'Informações técnicas (HTML)', 4) . '</div>
                        <div class="col-12 col-md-6">
                            <label class="d-block">Integrações</label>
                            ' . $chave('integrar_saxweb', 'Integrar com o Maestria ERP (loja)') . $chave('integrar_corpem', 'Integrar com a CorpEM') . $chave('integrar_wapstore', 'Integrar com a Wapstore') . $chave('integrar_skyhub', 'Integrar com a Skyhub') . '
                        </div>
                        <div class="col-6 col-md-3">' . $numero('crossdocking_skyhub', 'Crossdocking Skyhub (dias)', 0) . '</div>
                        <div class="col-6 col-md-3 d-none" id="bloco_wapstore">
                            <div class="form-group"><label for="wapstore_id">Código na Wapstore</label><input type="text" class="form-control" id="wapstore_id" disabled></div>
                        </div>
                    </div>') ?>

                <div id="bloco_projeto" class="d-none">
                    <?= $secao('secao_projeto', 'Projeto', 'projeto e atividade dos produtos', '
                        <div class="row">
                            <div class="col-12 col-md-6">' . $busca('id_projeto', 'Projeto', 'Sem projeto') . '</div>
                            <div class="col-12 col-md-6">' . $busca('id_atividade', 'Atividade', 'Sem atividade', false, 'Escolha antes o projeto.') . '</div>
                        </div>') ?>
                </div>

                <?= $secao('secao_observacoes', 'Observações e informações', 'mensagem ao vender, informações e observações', '
                    <div class="form-group">
                        <label for="msg_produto">Mensagem ao vender</label>
                        <input type="text" class="form-control" id="msg_produto" name="msg_produto" maxlength="255" autocomplete="off" ' . $bloqueio . '>
                    </div>
                    ' . $area('aplicacao', 'Informações', 3, 'Informações do produto (aplicação), como no SAX desktop.') . '
                    <div class="row">
                        <div class="col-12 col-md-4">' . $area('observacoes', 'Observação 1', 3) . '</div>
                        <div class="col-12 col-md-4">' . $area('observacoes2', 'Observação 2', 3) . '</div>
                        <div class="col-12 col-md-4">' . $area('observacoes3', 'Observação 3', 3) . '</div>
                    </div>') ?>

                <?= $secao('secao_datas', 'Datas e fornecedor', 'lançamento, recadastro e último fornecedor', '
                    <div class="row">
                        <div class="col-6 col-md-3"><div class="form-group"><label for="data_lancamento">Data de lançamento</label><input type="date" class="form-control" id="data_lancamento" name="data_lancamento" ' . $bloqueio . '></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="data_cadastro">Data de cadastro</label><input type="date" class="form-control" id="data_cadastro" disabled></div></div>
                        <div class="col-6 col-md-3"><div class="form-group"><label for="data_recadastro">Data de recadastro</label><input type="date" class="form-control" id="data_recadastro" disabled><div class="ajuda">Atualizada ao salvar.</div></div></div>
                        <div class="col-12 col-md-6"><div class="form-group"><label for="ult_fornecedor_texto">Último fornecedor</label><input type="text" class="form-control" id="ult_fornecedor_texto" disabled><div class="ajuda">Atualizado pelas compras.</div></div></div>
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
