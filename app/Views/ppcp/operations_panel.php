<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações do menu "Mais ações" (linha e prévia) e botões montados no JS: sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'apontamento' => '400.05', 'recurso' => '400.06', 'celula' => '400.07', 'etiqueta' => '400.08', 'etiqueta_entrada' => '400.08', 'etiqueta_apontamento' => '400.08', 'apontar' => '400.10',
    'engenharia' => '400.01', 'transferencia' => '424.05', 'substituir' => '1038.03', 'abrir_op' => '424.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Operações/Apontamentos</h1>
                <p>Etapas das ordens de produção, com a situação, o tempo e o que foi produzido em cada uma</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-operacoes-apontamentos', 'as operações e apontamentos') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" title="Os relatórios da consulta de operações do SAX desktop">
                        <i class="fas fa-print mr-1"></i> Relatórios
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-relatorio" href="#" data-relatorio="operacoes"><i class="fas fa-list-ol fa-fw mr-2 text-muted"></i>Relatório de operações</a>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-relatorio" href="#" data-relatorio="producao_final"><i class="fas fa-boxes fa-fw mr-2 text-muted"></i>Relatório de produção final</a>
                        <div class="dropdown-divider"></div>
                        <h6 class="dropdown-header">Produção externa (por fornecedor)</h6>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-relatorio" href="#" data-relatorio="externa_pendente"><i class="fas fa-truck-loading fa-fw mr-2 text-muted"></i>Produção externa pendente</a>
                        <a <?= bloqueio_permissao('400.03') ?> class="dropdown-item btn-relatorio" href="#" data-relatorio="externa_pagamentos"><i class="fas fa-file-invoice-dollar fa-fw mr-2 text-muted"></i>Produção externa com dados financeiros</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('400.05') ?> href="<?= base_url('ppcp/operation_appointment') ?>" class="btn btn-primary tn-novo" title="Abrir o apontamento direto (chão de fábrica), pelo código de barras da operação">
                    <i class="fas fa-barcode mr-1"></i> Apontamento direto
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nº da ordem, código da produção, produto, operação ou cód. barras">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_visao">Visão</label>
                        <!-- data-segmentos: vira seletor segmentado (dist/js/helpers/segmentos.js); o JS da tela lê este select -->
                        <select id="filtro_visao" class="form-control" data-segmentos>
                            <option value="lista" selected>Lista</option>
                            <option value="kanban">Kanban</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control" data-segmentos>
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>" data-rotulo="<?= esc(['' => 'Todas', 'nao_iniciada' => 'Não inic.', 'em_andamento' => 'Andam.', 'pausada' => 'Pausa', 'finalizada' => 'Final.'][$valor] ?? $nome) ?>"<?= $valor === '' ? ' selected' : '' ?>><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao_op">Ordem de produção</label>
                        <select id="filtro_situacao_op" class="form-control" data-segmentos>
                            <option value="" data-rotulo="Todas">Todas as ordens</option>
                            <option value="A" data-rotulo="Abertas" selected>Ordens abertas</option>
                            <option value="E" data-rotulo="Encerradas">Ordens encerradas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_etapa_atual">Etapas</label>
                        <select id="filtro_etapa_atual" class="form-control" data-segmentos title="Só a etapa atual: a primeira operação ainda não finalizada de cada ordem">
                            <option value="" selected>Todas</option>
                            <option value="S">Só a atual</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_celula">Célula de trabalho</label>
                        <select id="filtro_celula" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_recurso">Recurso</label>
                        <select id="filtro_recurso" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_produto_texto">Produto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" readonly placeholder="Todos" title="Escolher o produto fabricado">
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarProduto" title="Escolher o produto" aria-label="Escolher o produto"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cod_producao">Código da produção</label>
                        <input type="text" id="filtro_cod_producao" class="form-control" autocomplete="off" maxlength="50">
                    </div>
                    <div class="form-group">
                        <label for="filtro_projeto">Projeto</label>
                        <select id="filtro_projeto" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_pedido">Pedido</label>
                        <input type="text" id="filtro_pedido" class="form-control" autocomplete="off" inputmode="numeric" maxlength="10" title="Número do pedido de venda de origem (código ou número interno)">
                    </div>
                    <div class="form-group">
                        <label for="filtro_campo_data">Período por</label>
                        <select id="filtro_campo_data" class="form-control">
                            <?php foreach ($camposData as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnApontarSelecionadas" class="btn btn-primary" <?= has_permission('400.10') ? 'disabled' : bloqueio_permissao('400.10') ?>
                            title="Apontar início, pausa ou fim nas operações marcadas">
                            <i class="fas fa-play mr-1"></i> Apontar selecionadas
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo da operação e da ordem, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnAtualizacao" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"
                                title="Atualização automática da lista, como no SAX desktop">
                                <i class="fas fa-sync-alt mr-1"></i> <span class="op-atualizacao-texto">Atualizar</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_atualizacao">
                                <a class="dropdown-item" href="#" data-atualizar-agora><i class="fas fa-redo fa-fw mr-2 text-muted"></i>Atualizar agora</a>
                                <div class="dropdown-divider"></div>
                                <h6 class="dropdown-header">Atualização automática</h6>
                                <a class="dropdown-item" href="#" data-intervalo="0">Desativada</a>
                                <a class="dropdown-item" href="#" data-intervalo="10">A cada 10 segundos</a>
                                <a class="dropdown-item" href="#" data-intervalo="20">A cada 20 segundos</a>
                                <a class="dropdown-item" href="#" data-intervalo="30">A cada 30 segundos</a>
                                <a class="dropdown-item" href="#" data-intervalo="120">A cada 2 minutos</a>
                            </div>
                        </div>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Operações" id="visao_lista">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>

        <section class="card tn-card-grid d-none" aria-label="Quadro das operações" id="visao_kanban">
            <div class="card-body">
                <p class="ajuda mb-2">O quadro mostra as últimas 500 operações das ordens que você pode ver, com a busca, a situação, a célula, o código da produção, o projeto, o pedido e o período (pela data programada) escolhidos acima. Clique no cartão para ver a prévia (↑/↓ percorre os cartões); marque os cartões, um a um ou a coluna inteira, para apontar.</p>
                <div class="op-kanban-ferramentas">
                    <label for="kanban_agrupar" class="mb-0 small text-muted">Agrupar cartões por</label>
                    <select id="kanban_agrupar" class="form-control form-control-sm">
                        <option value="">Nada</option>
                        <option value="celula">Célula</option>
                        <option value="etapa">Etapa</option>
                        <option value="pedido">Pedido</option>
                    </select>
                    <button type="button" class="btn btn-sm btn-light border" id="btnKanbanDesmarcar"><i class="fas fa-times mr-1"></i>Desmarcar todas</button>
                    <span class="op-relogio" id="kanban_relogio" aria-label="Hora atual"></span>
                </div>
                <div id="kanban_resumo" class="op-kanban-resumo" aria-live="polite"></div>
                <div id="kanban" class="op-kanban" role="list"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->include('ppcp/operations_panel_modais') ?>

<?= $this->endSection() ?>
