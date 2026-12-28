<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de etiqueta', 'edit' => 'Editar modelo de etiqueta', 'view' => 'Modelo de etiqueta'][$method] ?? 'Modelo de etiqueta';
$avisosAcoes = ['copiar' => '085.02', 'alterar' => '085.03', 'exportar' => '085.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<!-- Fontes com as mesmas medidas das fontes do PDF (Helvetica = Arimo, Times = Tinos, Courier = Cousine) -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400;0,700;1,400;1,700&family=Cousine:ital,wght@0,400;0,700;1,400;1,700&family=Tinos:ital,wght@0,400;0,700;1,400;1,700&display=swap">
<link rel="stylesheet" href="<?= base_url('dist/css/editor_etiquetas.css') ?>?<?= @filemtime(FCPATH . 'dist/css/editor_etiquetas.css') ?>">

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
                <p id="subtitulo_modelo">Parâmetros &gt; Configurações de etiquetas</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-configuracoes-de-etiquetas', 'as configurações de etiquetas') ?>
                <?php if ($method != 'create'): ?>
                    <button type="button" class="btn btn-outline-secondary" id="btn_exportar_configuracao" <?= bloqueio_permissao('085.01') ?> title="Arquivo .json com o layout e a mídia, para importar em outra base"><i class="fas fa-file-code mr-1"></i> Exportar configuração</button>
                    <button type="button" class="btn btn-outline-secondary" id="btn_copiar" <?= bloqueio_permissao('085.02') ?>><i class="fas fa-copy mr-1"></i> Copiar</button>
                <?php endif ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?> data-modo="<?= esc($method) ?>">
    <div class="container-fluid">
        <form id="form-modelo" novalidate onsubmit="return false">
            <input type="hidden" id="id" value="<?= esc($id ?? '') ?>">
            <div class="alert alert-info d-none" id="aviso_sistema" role="note">
                <i class="fas fa-lock mr-1"></i><b>Modelo pronto do sistema</b> (igual em todos os clientes): o layout, o nome e a mídia não mudam.
                Você pode trocar padrão, situação, empresa e o ajuste X/Y. Para mudar o layout, use <b>Copiar</b>.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="form-row">
                        <div class="form-group col-12 col-md-6">
                            <label for="nome" class="obrigatorio">Nome</label>
                            <input type="text" class="form-control" id="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?> data-layout>
                            <div class="ajuda">Único em cada tipo de etiqueta (pedido, faturamento, caixa, endereço).</div>
                        </div>
                        <div class="form-group col-12 col-md-6">
                            <label for="descricao">Descrição</label>
                            <input type="text" class="form-control" id="descricao" maxlength="255" autocomplete="off" <?= $bloqueio ?> data-layout>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <label for="origem" class="obrigatorio">Etiquetas de</label>
                            <select id="origem" class="form-control" <?= $bloqueio ?> data-layout>
                                <option value="PEDIDO">Pedidos</option>
                                <option value="FATURAMENTO">Faturamentos (notas)</option>
                                <option value="CAIXA">Caixas da separação</option>
                                <option value="ENDERECO">Endereços do estoque</option>
                                <option value="CLIENTE">Clientes (mala direta)</option>
                                <option value="PRODUTO">Produtos (mala direta)</option>
                                <option value="GRADE">Grades (mala direta)</option>
                                <option value="SERIE_LOTE">Séries/lotes (mala direta)</option>
                                <option value="VEICULO">Veículos (mala direta)</option>
                                <option value="ORDEM_SERVICO">Ordens de serviço</option>
                                <option value="RECEBIMENTO">Recebimentos (títulos)</option>
                                <option value="ENTRADA">Entradas da operação (produção)</option>
                                <option value="APONTAMENTO">Apontamentos da operação (produção)</option>
                                <option value="ORDEM_PRODUCAO">Ordens / lotes de produção</option>
                            </select>
                            <div class="ajuda">Define as variáveis disponíveis e onde o modelo aparece para gerar.</div>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <label for="unidade" class="obrigatorio">Quantidade de etiquetas</label>
                            <select id="unidade" class="form-control" <?= $bloqueio ?> data-layout></select>
                            <div class="ajuda" id="ajuda_unidade"></div>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <label for="filial">Empresa</label>
                            <select id="filial" class="form-control" <?= $bloqueio ?>><option value="">Todas as empresas</option></select>
                            <div class="ajuda">Modelo de uma empresa só aparece para os documentos dela.</div>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <div class="custom-control custom-switch mt-md-2">
                                <input type="checkbox" class="custom-control-input" id="padrao" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="padrao">Modelo padrão</label>
                            </div>
                            <div class="ajuda">Já vem escolhido na geração. Um por tipo de etiqueta e empresa: marcar este desmarca o anterior.</div>
                        </div>
                        <div class="form-group col-12 col-md-4">
                            <div class="custom-control custom-switch mt-md-2">
                                <input type="checkbox" class="custom-control-input" id="ativo" checked <?= $bloqueio ?>>
                                <label class="custom-control-label" for="ativo">Ativo</label>
                            </div>
                            <div class="ajuda">Inativo não aparece para gerar etiquetas.</div>
                        </div>
                        <div class="form-group col-12 col-md-4" id="grupo_volumes_produto">
                            <div class="custom-control custom-switch mt-md-2">
                                <input type="checkbox" class="custom-control-input" id="volumes_produto" <?= $bloqueio ?> data-layout>
                                <label class="custom-control-label" for="volumes_produto">Multiplicar pelos volumes do produto</label>
                            </div>
                            <div class="ajuda">Só no modelo por item: usa os volumes do cadastro do produto (como o desktop).</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Mídia (papel e etiqueta)</h2></div>
                <div class="card-body pb-1">
                    <div class="form-row">
                        <div class="form-group col-12 col-md-6">
                            <label for="gabarito" class="obrigatorio">Gabarito</label>
                            <select id="gabarito" class="form-control" <?= $bloqueio ?> data-layout></select>
                            <div class="ajuda" id="ajuda_gabarito"></div>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="ajuste_x">Ajuste horizontal (mm)</label>
                            <input type="number" class="form-control" id="ajuste_x" min="-20" max="20" step="0.1" value="0" <?= $bloqueio ?>>
                            <div class="ajuda">Positivo: para a direita.</div>
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="ajuste_y">Ajuste vertical (mm)</label>
                            <input type="number" class="form-control" id="ajuste_y" min="-20" max="20" step="0.1" value="0" <?= $bloqueio ?>>
                            <div class="ajuda">Positivo: para baixo.</div>
                        </div>
                    </div>
                    <div class="alert alert-warning py-2 small d-none" id="aviso_conferir"></div>
                    <div id="midia_personalizada" class="d-none">
                        <div class="form-row">
                            <div class="form-group col-6 col-md-2">
                                <label for="m_tipo">Tipo</label>
                                <select id="m_tipo" class="form-control" <?= $bloqueio ?> data-layout><option value="rolo">Rolo</option><option value="folha">Folha</option></select>
                            </div>
                            <div class="form-group col-6 col-md-2"><label for="m_et_l" class="obrigatorio">Etiqueta: largura</label><input type="number" step="0.01" min="5" max="600" class="form-control" id="m_et_l" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2"><label for="m_et_a" class="obrigatorio">Etiqueta: altura</label><input type="number" step="0.01" min="5" max="600" class="form-control" id="m_et_a" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2"><label for="m_col">Colunas</label><input type="number" step="1" min="1" max="20" class="form-control" id="m_col" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2 m-folha"><label for="m_lin">Linhas</label><input type="number" step="1" min="1" max="100" class="form-control" id="m_lin" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2 m-folha"><label for="m_pa_l">Papel: largura</label><input type="number" step="0.01" min="5" max="1200" class="form-control" id="m_pa_l" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2 m-folha"><label for="m_pa_a">Papel: altura</label><input type="number" step="0.01" min="5" max="1200" class="form-control" id="m_pa_a" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2"><label for="m_mg_s">Margem superior</label><input type="number" step="0.01" min="0" max="200" class="form-control" id="m_mg_s" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2"><label for="m_mg_e">Margem esquerda</label><input type="number" step="0.01" min="0" max="200" class="form-control" id="m_mg_e" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2"><label for="m_es_h">Espaço horizontal</label><input type="number" step="0.01" min="0" max="200" class="form-control" id="m_es_h" <?= $bloqueio ?> data-layout></div>
                            <div class="form-group col-6 col-md-2 m-folha"><label for="m_es_v">Espaço vertical</label><input type="number" step="0.01" min="0" max="200" class="form-control" id="m_es_v" <?= $bloqueio ?> data-layout></div>
                        </div>
                        <div class="ajuda mb-2">Medidas em milímetros. Rolo: a página do PDF tem o tamanho da linha de etiquetas; folha: o papel inteiro com a grade.</div>
                    </div>
                    <p class="small text-muted mb-2" id="resumo_midia"></p>
                    <button type="button" class="btn btn-outline-secondary btn-sm mb-3" id="btn_calibracao"><i class="fas fa-crosshairs mr-1"></i> Folha de calibração</button>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h2 class="card-title">Layout</h2>
                    <div class="btn-group ml-auto">
                        <button type="button" class="btn btn-sm btn-primary" id="btn_previa"><i class="fas fa-file-pdf mr-1"></i> Pré-visualizar PDF</button>
                        <button type="button" class="btn btn-sm btn-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false"><span class="sr-only">Opções da prévia</span></button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <a class="dropdown-item" href="#" id="btn_previa_exemplo"><i class="fas fa-vial fa-fw mr-2 text-muted"></i>Com dados de exemplo</a>
                            <a class="dropdown-item" href="#" id="btn_previa_documento"><i class="fas fa-file-alt fa-fw mr-2 text-muted"></i>Com um documento real…</a>
                            <a class="dropdown-item" href="#" id="btn_previa_folha"><i class="fas fa-th fa-fw mr-2 text-muted"></i>Folha inteira com exemplos</a>
                        </div>
                    </div>
                </div>
                <div class="card-body p-0">
                    <!-- Celular e tablet: só a visualização; o editor pede tela de 1024 px ou mais -->
                    <div class="ee-pequena p-3">
                        <div class="alert alert-light border small mb-2"><i class="fas fa-desktop mr-1"></i>Para desenhar o layout, use uma tela com pelo menos 1024 px de largura. Aqui você vê a etiqueta e gera a prévia em PDF.</div>
                        <div class="ee-pequena-etiqueta"></div>
                    </div>
                    <div class="ee-editor" id="editor_etiqueta">
                        <div class="ee-barra" role="toolbar" aria-label="Ferramentas do editor">
                            <div class="btn-group btn-group-sm ee-somente-edicao" role="group" aria-label="Acrescentar elemento">
                                <button type="button" class="btn btn-light border" data-novo="texto" title="Texto (pode ter variáveis no meio)"><i class="fas fa-font"></i><span class="d-none d-xl-inline ml-1">Texto</span></button>
                                <button type="button" class="btn btn-light border" data-novo="variavel" title="Variável sozinha"><i class="fas fa-code"></i><span class="d-none d-xl-inline ml-1">Variável</span></button>
                                <button type="button" class="btn btn-light border" data-novo="barras" title="Código de barras"><i class="fas fa-barcode"></i><span class="d-none d-xl-inline ml-1">Barras</span></button>
                                <button type="button" class="btn btn-light border" data-novo="qrcode" title="QR Code"><i class="fas fa-qrcode"></i><span class="d-none d-xl-inline ml-1">QR</span></button>
                                <button type="button" class="btn btn-light border" data-novo="datamatrix" title="DataMatrix"><i class="fas fa-th"></i></button>
                                <button type="button" class="btn btn-light border" data-novo="imagem" title="Imagem ou logo da empresa"><i class="fas fa-image"></i></button>
                                <button type="button" class="btn btn-light border" data-novo="linha" title="Linha"><i class="fas fa-minus"></i></button>
                                <button type="button" class="btn btn-light border" data-novo="retangulo" title="Retângulo (preenchido vira faixa preta)"><i class="far fa-square"></i></button>
                                <button type="button" class="btn btn-light border" data-novo="seta" title="Seta de direção (ex.: a seta do endereço do estoque)"><i class="fas fa-location-arrow"></i></button>
                            </div>
                            <div class="btn-group btn-group-sm ee-somente-edicao" role="group" aria-label="Desfazer">
                                <button type="button" class="btn btn-light border" id="ee_desfazer" title="Desfazer (Ctrl+Z)"><i class="fas fa-undo"></i></button>
                                <button type="button" class="btn btn-light border" id="ee_refazer" title="Refazer (Ctrl+Y)"><i class="fas fa-redo"></i></button>
                            </div>
                            <div class="btn-group btn-group-sm" role="group" aria-label="Zoom">
                                <button type="button" class="btn btn-light border" id="ee_menos" title="Diminuir"><i class="fas fa-search-minus"></i></button>
                                <button type="button" class="btn btn-light border" id="ee_ajustar" title="Ajustar à área"><span id="ee_zoom_texto">100%</span></button>
                                <button type="button" class="btn btn-light border" id="ee_mais" title="Aumentar"><i class="fas fa-search-plus"></i></button>
                            </div>
                            <div class="d-flex align-items-center ee-opcoes" style="gap:.75rem">
                                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="ee_grade" checked><label class="custom-control-label" for="ee_grade">Grade</label></div>
                                <div class="ee-somente-edicao"><label class="mb-0 small d-flex align-items-center" style="gap:.25rem">Ímã
                                    <select class="form-control form-control-sm" id="ee_passo" style="width:auto"><option value="0">não</option><option value="0.5" selected>0,5 mm</option><option value="1">1 mm</option></select></label></div>
                                <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="ee_exemplo" checked><label class="custom-control-label" for="ee_exemplo">Dados de exemplo</label></div>
                            </div>
                        </div>
                        <div class="ee-corpo">
                            <aside class="ee-variaveis" aria-label="Variáveis">
                                <div class="ee-titulo-painel">Variáveis</div>
                                <input type="search" class="form-control form-control-sm mb-2" id="ee_busca_variavel" placeholder="Buscar variável" autocomplete="off" aria-label="Buscar variável">
                                <div class="ajuda mb-2 ee-somente-edicao">Clique para inserir no campo de texto selecionado ou criar um elemento com a variável.</div>
                                <div id="ee_lista_variaveis"></div>
                            </aside>
                            <div class="ee-area" id="ee_area">
                                <div class="ee-canto"></div>
                                <div class="ee-regua-h" id="ee_regua_h"></div>
                                <div class="ee-regua-v" id="ee_regua_v"></div>
                                <div class="ee-palco" id="ee_palco" tabindex="0" aria-label="Área da etiqueta: setas movem o elemento selecionado (Shift = 1 mm)"></div>
                            </div>
                            <aside class="ee-propriedades" aria-label="Propriedades" id="ee_propriedades"></aside>
                        </div>
                        <div class="ee-rodape small text-muted" id="ee_rodape">Arraste para mover e pelas bordas para redimensionar. Setas movem 0,1 mm (Shift: 1 mm); Delete exclui; Ctrl+D duplica.</div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/label_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('085.03') ?> href="<?= base_url('param/label_models/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/label_models') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
