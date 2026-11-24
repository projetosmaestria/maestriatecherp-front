<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Movimentação de estoque</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-movimentacao-de-estoque', 'a movimentação de estoque') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('051.02') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right" id="menu_exportar">
                        <h6 class="dropdown-header">Posição por produto</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="exportar-selecionados" data-visao="produtos" hidden>
                            <h6 class="dropdown-header">Exportar selecionados (<span class="qtd-selecionados">0</span>)</h6>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="xlsx" data-selecionados="1"><i class="fas fa-file-excel text-success mr-2"></i>Selecionados em XLSX</a>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="csv" data-selecionados="1"><i class="fas fa-file-csv text-secondary mr-2"></i>Selecionados em CSV</a>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="produtos" data-formato="pdf" data-selecionados="1"><i class="fas fa-file-pdf text-danger mr-2"></i>Selecionados em PDF</a>
                        </div>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Movimentações do período</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="exportar-selecionados" data-visao="movimentos" hidden>
                            <h6 class="dropdown-header">Exportar selecionados (<span class="qtd-selecionados">0</span>)</h6>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="xlsx" data-selecionados="1"><i class="fas fa-file-excel text-success mr-2"></i>Selecionados em XLSX</a>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="csv" data-selecionados="1"><i class="fas fa-file-csv text-secondary mr-2"></i>Selecionados em CSV</a>
                            <a class="dropdown-item btn-exportar" href="#" data-visao="movimentos" data-formato="pdf" data-selecionados="1"><i class="fas fa-file-pdf text-danger mr-2"></i>Selecionados em PDF</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
// Menu "Mais ações" do produto (linha e prévia, o mesmo de Cadastros > Produtos): sem a permissão o item aparece e
// o clique mostra o aviso (avisos montados em Stock_movement::index, iguais aos de general/products/index.php)
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos_produto), $avisos_produto)));
?>
<div class="content tela" data-limite-pdf="<?= (int) $limite_pdf ?>" <?= bloqueio_permissao('009.11', 'data-aviso-custos') ?> <?= bloqueio_permissao('033.01', 'data-aviso-notas') ?> <?= bloqueio_permissao('049.01', 'data-aviso-acertos') ?> <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-estoque" class="tela-filtros tela-filtros-estoque" onsubmit="return false" role="search">
                    <!-- Busca da grid (produto na posição; produto ou nº do documento nas movimentações) -->
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Buscar produto ou documento">
                        </div>
                    </div>
                    <!-- Lote/série: só nas movimentações (mvto_lotes_series) -->
                    <div class="form-group" id="filtro_lote_caixa" hidden>
                        <label for="filtro_lote">Lote ou série</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_lote" class="form-control" autocomplete="off" maxlength="50" placeholder="Lote ou série" title="Movimentações do lote ou da série (produtos que controlam lote/série)">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor de estoque</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-produto">
                        <label for="filtro_produto_texto">Produto</label>
                        <input type="hidden" id="filtro_produto">
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" placeholder="Todos os produtos" readonly>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProduto" title="Buscar produto" aria-label="Buscar produto"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo de movimentação</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ent_sai">Entrada / saída</label>
                        <select id="filtro_ent_sai" class="form-control">
                            <option value="">Entradas e saídas</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                            <option value="X">Não movimentou estoque</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Período de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Período até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_unidade">Unidade</label>
                        <select id="filtro_unidade" class="form-control" data-segmentos title="Unidade em que as quantidades são exibidas">
                            <?php foreach ($unidades as $codigo => $nome): ?>
                                <option value="<?= $codigo ?>" data-rotulo="<?= esc(['' => 'Base', 'entrada' => 'Entrada', 'saida' => 'Saída'][$codigo]) ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                <!-- Unidade das quantidades e linhas de setor com fator zerado (preenchido por index.js) -->
                <p class="ajuda mb-1" id="aviso_unidade"></p>
                <p class="ajuda mb-1" id="aviso_fator_zerado" hidden></p>

                <!-- Fórmula do estoque real (Parâmetros) -->
                <div class="formula-estoque">
                    <span class="text-muted">Estoque real =</span>
                    <span id="formula_texto" class="font-weight-bold">…</span>
                    <a href="#detalhe_formula" data-toggle="collapse" role="button" aria-expanded="false" aria-controls="detalhe_formula" class="small ml-1">
                        Como é calculado <i class="fas fa-angle-down"></i>
                    </a>
                </div>
                <div class="collapse" id="detalhe_formula">
                    <div class="pt-2">
                    <div id="formula_alerta"></div>
                    <p class="ajuda mb-2">
                        O estoque real parte do estoque atual e soma ou subtrai as partes marcadas em Parâmetros do sistema (fórmula do
                        estoque real). Os valores abaixo são o total de cada parte nos setores filtrados; as que não estão marcadas
                        aparecem só para comparação e não entram no estoque real.
                    </p>
                    <div class="table-responsive">
                        <table class="table table-sm mb-0">
                            <thead><tr><th>Parte da fórmula</th><th>O que considera</th><th class="text-right">Quantidade</th><th>Situação</th></tr></thead>
                            <tbody id="formula_componentes"></tbody>
                        </table>
                    </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Indicadores e gráficos: abertos por padrão; recolher deixa a tabela logo abaixo dos filtros (escolha lembrada na aba) -->
        <div class="painel-alternar">
            <!-- Indicadores e gráficos que o usuário quer ver e a ordem (preferência dele, tela estoque_painel) -->
            <button type="button" class="btn btn-sm btn-light border mr-2" id="btnPersonalizarPainel" title="Escolher os indicadores e gráficos do painel e a ordem (vale só para você)">
                <i class="fas fa-th-large mr-1" aria-hidden="true"></i><span>Personalizar painel</span>
            </button>
            <button type="button" class="btn btn-sm btn-light border" id="btnAlternarPainel" data-toggle="collapse" data-target="#painel_estoque" aria-expanded="true" aria-controls="painel_estoque">
                <i class="fas fa-chevron-up mr-1" aria-hidden="true"></i><span>Ocultar indicadores e gráficos</span>
            </button>
        </div>
        <div class="collapse show" id="painel_estoque">

        <!-- Posição atual do estoque -->
        <h2 class="painel-titulo">Posição do estoque <small class="text-muted">hoje, nos setores filtrados</small></h2>
        <div class="painel-indicadores" id="indicadores_posicao" aria-live="polite"></div>

        <!-- Período -->
        <h2 class="painel-titulo">Movimentações do período <small class="text-muted" id="periodo_texto"></small></h2>
        <div class="painel-indicadores" id="indicadores_periodo" aria-live="polite"></div>

        <!-- Gráficos escolhidos em "Personalizar painel", na ordem (montados por utils/painel.js) -->
        <div class="row" id="graficos_estoque"></div>

        </div><!-- /#painel_estoque -->

        <!-- Detalhe: posição por produto ou movimentações -->
        <div class="card">
            <div class="card-header grid-cabecalho">
                <div class="grid-filtros">
                    <select id="filtro_situacao" class="form-control" aria-label="Situação do estoque">
                        <?php foreach ($situacoes as $codigo => $nome): ?>
                            <option value="<?= $codigo ?>"><?= esc($nome) ?></option>
                        <?php endforeach ?>
                    </select>
                    <select id="filtro_ativo" class="form-control filtro-ativo" aria-label="Situação do cadastro do produto">
                        <option value="S" selected>Ativos</option>
                        <option value="N">Inativos</option>
                        <option value="">Todos</option>
                    </select>
                    <!-- Filtro avançado e filtros salvos: um para cada visão (telas estoque_posicao e estoque_movimentos);
                         os ids sem sufixo são os da posição por produto (visão inicial) -->
                    <?php foreach (['' => ['produtos', 'qualquer campo do produto ou da posição calculada, inclusive os que não aparecem na grid'], '_movimentos' => ['movimentos', 'qualquer campo da movimentação ou do produto, inclusive os que não aparecem na grid']] as $sufixo => [$visaoFiltro, $dica]): ?>
                        <div class="btn-group filtro-avancado-visao" data-visao-filtro="<?= $visaoFiltro ?>"<?= $visaoFiltro === 'movimentos' ? ' hidden' : '' ?>>
                            <button type="button" id="btnFiltroAvancado<?= $sufixo ?>" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado<?= $sufixo ?>"
                                title="Combine condições com <?= $dica ?>">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos<?= $sufixo ?>"></div>
                        </div>
                    <?php endforeach ?>
                    <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                        <i class="fas fa-columns mr-1"></i> Colunas
                    </button>
                    <!-- Posição por produto: movimentações dos produtos marcados na grid (texto e quantidade por index.js) -->
                    <button type="button" id="btnVerMovimentacoes" class="btn btn-outline-primary" disabled title="Marque produtos na grid para ver as movimentações deles">
                        <i class="fas fa-exchange-alt mr-1"></i> Ver movimentações
                    </button>
                </div>
                <div class="btn-group btn-group-toggle" role="group" aria-label="Visão da grid">
                    <button type="button" class="btn btn-outline-primary active" data-visao="produtos"><i class="fas fa-boxes mr-1"></i> Posição por produto</button>
                    <button type="button" class="btn btn-outline-primary" data-visao="movimentos"><i class="fas fa-exchange-alt mr-1"></i> Movimentações</button>
                </div>
            </div>
            <div class="card-body">
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <div id="painel_filtro_avancado_movimentos" class="filtro-avancado" hidden></div>
                <div id="etiquetas_filtro_avancado_movimentos" class="fa-etiquetas d-none" hidden></div>
                <div class="tela-resumo mt-0 mb-2" id="resumo_grid"></div>
                <div id="grid_produtos"></div>
                <div id="grid_movimentos" hidden></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
