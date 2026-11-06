<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Compras > Orçamentos de compra (027) e Compras > Pedidos de compra (028): mesma tela, parametrizada pelo tipo
$pedido = $tipo === 'pedido';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($cfg['titulo']) ?></h1>
                <p><?= $pedido
                    ? 'Pedidos aprovados, a receber, recebidos e baixados. Orçamento aprovado ou finalizado passa a aparecer aqui.'
                    : 'Orçamentos em aberto, reprovados e cancelados. Ao ser aprovado ou finalizado, o orçamento vira pedido e vai para Pedidos de compra.' ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($cfg['ajuda'][0], $cfg['ajuda'][1]) ?>
                <?php if (!$pedido): ?>
                <button <?= bloqueio_permissao('027.05') ?> type="button" id="btnAnaliseCompras" class="btn btn-outline-secondary" data-limite="<?= $limite_analise ?>"
                    title="Preço e histórico de compras de cada item dos orçamentos selecionados (ou dos primeiros filtrados), até <?= $limite_analise ?> por vez">
                    <i class="fas fa-chart-line mr-1"></i> Análise de compras <span id="qtd_analise"></span>
                </button>
                <?php endif ?>
                <button type="button" id="btnImprimirSelecionados" class="btn btn-outline-secondary" data-limite="<?= $limite_impressao ?>"
                    title="PDF dos <?= $cfg['plural'] ?> marcados na grid (até <?= $limite_impressao ?>, um por página), com ou sem preços, para enviar ao fornecedor ou imprimir">
                    <i class="fas fa-print mr-1"></i> Imprimir <span id="qtd_impressao"></span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao($cfg['relatorios']) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <?php if (!$pedido): ?>
                <a <?= bloqueio_permissao('027.02') ?> href="<?= base_url('purchase/purchase_quotes/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo orçamento
                </a>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<?php // "Mais ações" (utils/acoes.js): data-aviso-<ação> montados no controller (orçamento = 027, pedido = 028) ?>
<div class="content tela" data-tipo="<?= esc($tipo) ?>" <?= $atributos_avisos ?>>
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros-orcamentos" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Fornecedor, comprador, número ou pedido do fornecedor">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="form-control">
                            <?php if ($pedido): ?>
                                <?php // Pesquisa simples do desktop na aba Pedidos: AI, AP e FP (a receber) ?>
                                <option value="AI,AP,FP" selected>A receber</option>
                                <option value="AI,AP">Aprovados</option>
                                <option value="FP">Faturados em parte</option>
                                <option value="FI">Finalizados</option>
                                <option value="BM">Baixados</option>
                                <option value="CA">Cancelados</option>
                                <option value="">Todas</option>
                            <?php else: ?>
                                <option value="EA" selected>Em aberto</option>
                                <?php // Como o desktop: aprovar mantém em aberto; o pedido nasce no Finalizar ?>
                                <option value="EA:pendente">Aguardando aprovação</option>
                                <option value="EA:aprovado">Aprovados (a finalizar)</option>
                                <option value="RE">Reprovados</option>
                                <option value="CA">Cancelados</option>
                                <option value="">Todas</option>
                            <?php endif ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio"><?= $cfg['campo_data'] ?> de</label>
                        <input type="date" id="filtro_data_inicio" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_fim">até</label>
                        <input type="date" id="filtro_data_fim" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do <?= $cfg['singular'] ?>, inclusive os que não aparecem na grid">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
            <div class="card-body pt-0">
                <div id="datatable-list-orcamentos"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
