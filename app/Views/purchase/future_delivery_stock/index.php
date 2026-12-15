<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Estoque e entrega futura</h1>
                <p>Estoque na data, o que os pedidos de venda em aberto ainda têm a entregar e o saldo de cada produto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-estoque-e-entrega-futura', 'o relatório de estoque e entrega futura') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os produtos dos filtros</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros-entrega-futura" class="tela-filtros" onsubmit="return false">
                    <div class="form-group ef-empresa">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group ef-setor">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control" data-placeholder="Setores que compõem o estoque atual"></select>
                    </div>
                    <div class="form-group ef-data">
                        <label for="filtro_data" title="Estoque ao fim desta data e pedidos de venda feitos até ela">Pedidos feitos até</label>
                        <input type="date" id="filtro_data" class="form-control">
                    </div>
                    <div class="form-group ef-exibir">
                        <label for="filtro_exibir">Mostrar</label>
                        <select id="filtro_exibir" class="form-control"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Busca, grupos, tipo de pedido, unidade, custo, agrupamento e pedidos de cada produto">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="ef-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group filtro-largo">
                            <label for="filtro_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código ou identificação">
                            </div>
                        </div>
                        <div class="form-group ef-grupos">
                            <label for="filtro_grupos">Grupos</label>
                            <select id="filtro_grupos" class="form-control" multiple data-placeholder="Todos os grupos"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_tipo_pedido">Tipo de pedido</label>
                            <select id="filtro_tipo_pedido" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_unidade">Quantidades em</label>
                            <select id="filtro_unidade" class="form-control"></select>
                        </div>
                        <div class="form-group ef-custo d-none">
                            <label for="filtro_custo">Custo</label>
                            <select id="filtro_custo" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Exibição</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_agrupar">
                                <label class="custom-control-label" for="filtro_agrupar">Agrupar por grupo, com subtotais</label>
                            </div>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_detalhes">
                                <label class="custom-control-label" for="filtro_detalhes">Exibir os pedidos a entregar de cada produto</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Estoque e entrega futura">
            <div class="card-body">
                <div id="aviso_entrega_futura" class="ef-aviso d-none" role="status"></div>
                <div id="totais_entrega_futura" class="ef-totais" aria-live="polite"></div>
                <div id="datatable-list-entrega-futura"></div>
                <p class="ef-notas">
                    <b>(1)</b> Estoque dos setores ao fim da data. <b>(2)</b> O que os pedidos de venda aprovados ou faturados em parte,
                    feitos até a data, ainda têm a entregar. <b>(3)</b> Saldo = (1) − (2).
                </p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", totais, aviso, linhas de grupo/subtotal e pedidos de cada produto */
    .ef-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .ef-mais-filtros .tela-filtros { align-items: flex-start; }
    body.tela-nova .tela .tela-filtros .ef-empresa { flex: 1 1 12rem; min-width: min(11rem, 100%); max-width: 18rem; }
    body.tela-nova .tela .tela-filtros .ef-setor { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .ef-data { flex: 0 1 10rem; min-width: 9.5rem; }
    body.tela-nova .tela .tela-filtros .ef-exibir { flex: 1 1 13rem; min-width: 12rem; max-width: 19rem; }
    body.tela-nova .tela .tela-filtros .ef-grupos { flex: 2 1 16rem; min-width: min(14rem, 100%); max-width: 26rem; }
    .ef-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .ef-totais b { color: #1f2937; }
    .ef-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    .ef-notas { margin: .75rem 0 0; font-size: .78rem; color: #64748b; }
    #datatable-entrega-futura tr.ef-grupo td { background: #e8eef5; color: #375265; font-weight: 600; }
    #datatable-entrega-futura tr.ef-subtotal td { background: #f8fafc; border-top: 1px solid #94a3b8; font-weight: 600; font-size: .85rem; }
    #datatable-entrega-futura tr.ef-pedidos td { background: #fbfcfe; padding-top: 0; }
    .ef-lista-pedidos { display: flex; flex-direction: column; gap: .15rem; margin-left: 1.25rem; font-size: .8rem; color: #475569; }
    .ef-lista-pedidos .ef-pedido { display: flex; flex-wrap: wrap; gap: .25rem .9rem; border-left: 3px solid #cbd5e1; padding-left: .5rem; }
    .ef-lista-pedidos .ef-pedido b { color: #1f2937; }
    .ef-subtotal-valores { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .25rem 1.25rem; }
    @media (max-width: 767.98px) {
        body.tela-nova .tela .tela-filtros .ef-empresa,
        body.tela-nova .tela .tela-filtros .ef-setor,
        body.tela-nova .tela .tela-filtros .ef-grupos { flex-basis: 100%; max-width: none; }
        .ef-subtotal-valores { justify-content: flex-start; }
    }
</style>
<?= $this->endSection() ?>
