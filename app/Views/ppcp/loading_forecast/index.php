<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Ações da tela: sem a permissão o botão aparece e o clique mostra o aviso.
// Edição na grid: survey = alterar Projetos (obras) 1023.03; data programada = alterar Ordem de Produção 424.03
$atributosAvisos = implode(' ', array_filter([
    bloqueio_permissao('1028.02', 'data-aviso-checklist'),
    bloqueio_permissao('1028.03', 'data-aviso-exportar'),
    bloqueio_permissao('1023.03', 'data-aviso-survey'),
    bloqueio_permissao('424.03', 'data-aviso-programada'),
]));
?>

<style>
    /* Exclusivo desta tela: indicadores em uma linha e a lista de itens agrupada por pedido */
    .pc-indicadores { grid-template-columns: repeat(6, minmax(0, 1fr)); }
    .pc-indicadores .indicador-valor.carregado { color: #0b5cad; }
    .pc-indicadores .indicador-valor.concluido { color: #1e7e34; }
    .pc-indicadores .indicador-valor.aguardando { color: #a06a00; }
    .pc-indicadores .indicador-valor.pendente { color: #b42318; }
    .pc-indicadores .indicador { padding: .9rem 1.15rem; }
    /* O .tn-card-grid tira a margem lateral do cartão (feita para o DataTables, que tem a dele): aqui a lista é
       montada à mão, então a barra, os pedidos e a paginação levam a margem, como o DataTables nas outras telas */
    .tn-card-grid .pc-barra, .tn-card-grid #lista_pedidos, .tn-card-grid .pc-paginacao { padding-left: 16px; padding-right: 16px; }
    .pc-barra { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-bottom: .75rem; padding-top: .75rem; }
    .pc-barra .pc-ordem { margin-left: auto; display: flex; align-items: center; gap: .5rem; }
    .pc-barra .pc-ordem label { margin: 0; white-space: nowrap; }
    .pc-pedido { border: 1px solid #e5e7eb; border-radius: 12px; margin-bottom: .75rem; background: #fff; }
    .pc-pedido.atrasado { border-left: 4px solid #dc3545; }
    .pc-cab { display: flex; flex-wrap: wrap; align-items: flex-start; gap: .5rem .75rem; padding: .75rem 1.1rem; cursor: pointer; }
    .pc-cab:hover { background: #f8fafc; border-radius: 12px; }
    .pc-cab .custom-control { margin-top: .15rem; }
    .pc-cab-principal { flex: 1 1 320px; min-width: 0; }
    .pc-cab-principal .grid-titulo { font-size: 1rem; }
    .pc-chips { display: flex; flex-wrap: wrap; gap: .3rem; margin-top: .25rem; }
    .pc-chip { font-size: .75rem; padding: .1rem .45rem; border-radius: 999px; border: 1px solid #d1d5db; background: #f9fafb; white-space: nowrap; }
    .pc-chip.ok { border-color: #a7d7b5; background: #ecf8ef; color: #1e7e34; }
    .pc-chip.pend { border-color: #f1d18a; background: #fff8e6; color: #8a5a00; }
    /* Survey e data programada editáveis na grid (lápis discreto) */
    .pc-editavel { cursor: pointer; font: inherit; }
    .pc-chip.pc-editavel { font-size: .75rem; }
    .pc-lapis { font-size: .65em; opacity: .45; }
    .pc-editavel:hover .pc-lapis, .pc-editavel:focus .pc-lapis { opacity: 1; }
    .pc-cab-acoes { display: flex; align-items: center; gap: .35rem; margin-left: auto; }
    .pc-cab-acoes .pc-seta { transition: transform .15s; }
    .pc-pedido.aberto .pc-seta { transform: rotate(180deg); }
    .pc-itens { display: none; padding: 0 1.1rem .85rem; overflow-x: auto; }
    .pc-pedido.aberto .pc-itens { display: block; }
    .pc-itens td.vencida { color: #b42318; font-weight: 600; }
    .pc-paginacao { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; margin-top: .5rem; }
    @media (max-width: 1199.98px) { .pc-indicadores { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 575.98px) {
        .pc-indicadores { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .pc-indicadores .indicador { padding: .75rem .9rem; }
        .tn-card-grid .pc-barra, .tn-card-grid #lista_pedidos, .tn-card-grid .pc-paginacao { padding-left: 10px; padding-right: 10px; }
        .pc-cab { padding: .65rem .8rem; }
        .pc-barra .pc-ordem { margin-left: 0; width: 100%; }
        .pc-barra .pc-ordem select { flex: 1; }
        .pc-cab-acoes { width: 100%; justify-content: flex-end; }
        /* Itens empilhados: cada item vira um bloco com rótulo e valor (sem rolagem lateral) */
        .pc-itens { padding: 0 .5rem .5rem; overflow-x: visible; }
        .pc-itens table thead { display: none; }
        .pc-itens table, .pc-itens table tbody, .pc-itens table tr { display: block; width: 100%; }
        .pc-itens table tr { border: 1px solid #e5e7eb; border-radius: 8px; margin-bottom: .5rem; padding: .35rem .6rem; }
        .pc-itens table td { display: flex; justify-content: space-between; gap: .75rem; border: 0 !important; padding: .2rem 0 !important; text-align: right !important; }
        .pc-itens table td::before { content: attr(data-rotulo); color: #6b7280; font-size: .78rem; text-align: left; flex: 0 0 auto; }
        .pc-itens table td > * { text-align: right; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Previsão de carregamento</h1>
                <p>Itens de produção por cliente, dealer e pedido: situação de cada item e checklist de carregamento</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-previsao-de-carregamento', 'a previsão de carregamento') ?>
                <a <?= bloqueio_permissao('400.01') ?> href="<?= base_url('ppcp/operation_appointment') ?>" class="btn btn-outline-secondary" title="Apontamento de produção">
                    <i class="fas fa-stopwatch mr-1"></i> Apontamento
                </a>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao('1028.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header" id="exportar_cabecalho">Itens com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="#" id="btnPlanilhaCarregamento" title="Um bloco por pedido em cada dia, com as cores da rede (dealer), a partir da data &quot;Programada de&quot; (ou de hoje)">
                            <i class="fas fa-truck-loading text-success mr-2"></i>Planilha de carregamento (Excel)
                            <small class="d-block text-muted pl-4">Por dia, a partir de <span id="planilha_desde">hoje</span></small>
                        </a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnChecklistSelecionados" <?= bloqueio_permissao('1028.02') ?> title="Checklist de carregamento dos pedidos marcados (até 10 por vez)">
                    <i class="fas fa-clipboard-check mr-1"></i> Checklist
                </button>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Pedido, cliente, produto, projeto ou OP">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_de">Programada de</label>
                        <input type="date" id="filtro_data_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_ate">Programada até</label>
                        <input type="date" id="filtro_data_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_pedido">Pedido</label>
                        <input type="search" id="filtro_pedido" class="form-control" autocomplete="off" placeholder="Número do pedido">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente">Cliente</label>
                        <input type="search" id="filtro_cliente" class="form-control" autocomplete="off" placeholder="Nome do cliente">
                    </div>
                    <div class="form-group">
                        <label for="filtro_dealer">Dealer / marca</label>
                        <select id="filtro_dealer" class="form-control">
                            <option value="">Todos</option>
                            <option value="sem">Sem dealer</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação do item</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= esc($valor) ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_pedidos">Pedidos</label>
                        <select id="filtro_pedidos" class="form-control" data-segmentos>
                            <option value="abertos" selected data-rotulo="Em aberto">Em aberto (aprovados, ainda não faturados por inteiro)</option>
                            <option value="todos">Todos</option>
                        </select>
                    </div>
                    <div class="form-group d-none">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do pedido, do cliente, do projeto ou do item">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da tabela de itens (vale só para você)">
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
        </section>

        <div class="painel-indicadores pc-indicadores" id="indicadores" aria-label="Indicadores"></div>

        <section class="card tn-card-grid" aria-label="Pedidos">
            <div class="card-body">
                <div class="pc-barra">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="marcar_pagina">
                        <label class="custom-control-label" for="marcar_pagina">Marcar os pedidos da página</label>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnExpandirTodos"><i class="fas fa-angle-double-down mr-1"></i> Expandir todos</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnRecolherTodos"><i class="fas fa-angle-double-up mr-1"></i> Recolher todos</button>
                    <div class="pc-ordem">
                        <label for="filtro_ordem" class="small text-muted">Ordem</label>
                        <select id="filtro_ordem" class="form-control form-control-sm">
                            <option value="pedido|desc">Pedido mais recente</option>
                            <option value="data_programada|asc">Próxima data programada</option>
                            <option value="data_pedido|desc">Data do pedido</option>
                            <option value="cliente|asc">Cliente (A a Z)</option>
                        </select>
                    </div>
                </div>
                <div id="lista_pedidos" aria-live="polite"></div>
                <div class="pc-paginacao" id="paginacao"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
