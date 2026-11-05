<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Orçamentos de compra</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-orcamentos-de-compra', 'os orçamentos de compra') ?>
                <button <?= bloqueio_permissao('027.05') ?> type="button" id="btnAnaliseCompras" class="btn btn-outline-secondary" data-limite="<?= $limite_analise ?>"
                    title="Preço e histórico de compras de cada item dos orçamentos selecionados (ou dos primeiros filtrados), até <?= $limite_analise ?> por vez">
                    <i class="fas fa-chart-line mr-1"></i> Análise de compras <span id="qtd_analise"></span>
                </button>
                <button type="button" id="btnImprimirSelecionados" class="btn btn-outline-secondary" data-limite="<?= $limite_impressao ?>"
                    title="PDF dos orçamentos marcados na grid (até <?= $limite_impressao ?>, um por página), com ou sem preços, para enviar ao fornecedor ou imprimir">
                    <i class="fas fa-print mr-1"></i> Imprimir <span id="qtd_impressao"></span>
                </button>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('027.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <a <?= bloqueio_permissao('027.02') ?> href="<?= base_url('purchase/purchase_quotes/create') ?>" class="btn btn-primary">
                    <i class="fas fa-plus mr-1"></i> Novo orçamento
                </a>
            </div>
        </div>
    </div>
</div>

<?php
// "Mais ações" (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso. Orçamento = 027, pedido = 028.
$avisosAcoes = [
    'alterar' => '027.03',
    'observacoes' => '027.11', 'dados' => '027.11', 'obs-inserir' => '027.12', 'obs-excluir' => '027.13', 'dados-editar' => '027.14',
    'aprovar' => '027.10', 'reprovar' => '027.07', 'finalizar' => '027.08', 'duplicar' => '027.09', 'cancelar' => '027.16',
    'status' => '027.03', 'destacar' => '027.03',
    'observacoes-pedido' => '028.11', 'dados-pedido' => '028.11', 'obs-inserir-pedido' => '028.12', 'obs-excluir-pedido' => '028.13',
    'dados-editar-pedido' => '028.14', 'status-pedido' => '028.14', 'destacar-pedido' => '028.12',
    'baixar' => '028.07', 'reabrir' => '028.08', 'custos' => '698.01',
    // Imprimir (Visualizar no desktop): orçamento 027.06, pedido 028.04
    'imprimir' => '027.06', 'imprimir-pedido' => '028.04',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>
<div class="content tela" <?= $atributosAvisos ?>>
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
                            <option value="EA" selected>Em aberto</option>
                            <option value="AI,AP">Aprovados</option>
                            <option value="FP,FI">Faturados</option>
                            <option value="RE">Reprovados</option>
                            <option value="BM,CA">Baixados e cancelados</option>
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicio">Cadastro de</label>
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
                                title="Combine condições com qualquer campo do orçamento, inclusive os que não aparecem na grid">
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
