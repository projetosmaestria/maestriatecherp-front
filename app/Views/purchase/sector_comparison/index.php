<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Comparativo de estoque entre setores</h1>
                <p>O que o setor de destino tirou do estoque no período e quanto o setor de origem consegue repor</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-comparativo-de-estoque-entre-setores', 'o comparativo de estoque entre setores') ?>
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
                <form id="filtros-comparativo" class="tela-filtros" onsubmit="return false">
                    <div class="form-group cs-setor">
                        <label for="filtro_origem">Setor de origem <small class="text-muted">(quem repõe)</small></label>
                        <select id="filtro_origem" class="form-control" data-placeholder="Escolha o setor"></select>
                    </div>
                    <div class="form-group cs-curto">
                        <label for="filtro_situacao" title="Estoque atual do produto no setor de origem">Estoque da origem</label>
                        <select id="filtro_situacao" class="form-control">
                            <option value="todas" selected>Todas</option>
                            <option value="positivo">Positivo</option>
                            <option value="zerado">Zerado</option>
                            <option value="negativo">Negativo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <button type="button" id="btnInverter" class="btn btn-light border cs-inverter" title="Trocar origem e destino" aria-label="Trocar origem e destino">
                            <i class="fas fa-exchange-alt"></i>
                        </button>
                    </div>
                    <div class="form-group cs-setor">
                        <label for="filtro_destino">Setor de destino <small class="text-muted">(quem vendeu)</small></label>
                        <select id="filtro_destino" class="form-control" data-placeholder="Escolha o setor"></select>
                    </div>
                    <div class="form-group cs-data">
                        <label for="filtro_data_inicial" title="Período das saídas do setor de destino">Saídas do destino de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group cs-data">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Busca, unidade, saldo a transferir zero e produtos já transferidos">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="cs-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group filtro-largo">
                            <label for="filtro_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Descrição, código ou identificação">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="filtro_unidade">Quantidades em</label>
                            <select id="filtro_unidade" class="form-control">
                                <option value="base" selected>Unidade base</option>
                                <option value="saida">Padrão de saída</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="d-block">Mostrar também</label>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_exibir_zero">
                                <label class="custom-control-label" for="filtro_exibir_zero">Produtos com saldo a transferir zero</label>
                            </div>
                            <div class="custom-control custom-switch">
                                <input type="checkbox" class="custom-control-input" id="filtro_incluir_transferidos">
                                <label class="custom-control-label" for="filtro_incluir_transferidos"
                                    title="Sem esta opção, os produtos que já foram transferidos da origem para o destino no período ficam de fora, como no desktop">Produtos já transferidos da origem para o destino no período</label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Comparativo de estoque entre setores">
            <div class="card-body">
                <div id="aviso_comparativo" class="cs-aviso d-none" role="status"></div>
                <div id="totais_comparativo" class="cs-totais" aria-live="polite"></div>
                <div id="datatable-list-comparativo"></div>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: painel "Mais filtros", botão de trocar setores, totais, aviso e blocos destino/origem da grid */
    .cs-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .cs-mais-filtros .tela-filtros { align-items: flex-start; }
    body.tela-nova .tela .tela-filtros .cs-setor { flex: 2 1 14rem; min-width: min(13rem, 100%); max-width: 22rem; }
    body.tela-nova .tela .tela-filtros .cs-curto { flex: 0 1 8.5rem; min-width: 7.5rem; }
    body.tela-nova .tela .tela-filtros .cs-data { flex: 0 1 10rem; min-width: 9.5rem; }
    .cs-inverter { margin-top: 1.9rem; }
    .cs-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin-bottom: .5rem; font-size: .85rem; color: #475569; }
    .cs-totais b { color: #1f2937; }
    .cs-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    #datatable-comparativo thead th .cs-bloco { display: block; font-size: .68rem; font-weight: 600; letter-spacing: .03em; text-transform: uppercase; }
    #datatable-comparativo thead th.cs-col-destino .cs-bloco { color: #1e4f80; }
    #datatable-comparativo thead th.cs-col-origem .cs-bloco { color: #2f6b34; }
    #datatable-comparativo td.cs-col-destino { background: #f7fbff; }
    #datatable-comparativo td.cs-col-origem { background: #f8fcf8; }
    #datatable-comparativo td.cs-col-transferir { background: #fff7e6; }
    @media (max-width: 767.98px) {
        .cs-inverter { margin-top: 0; }
        body.tela-nova .tela .tela-filtros .cs-setor { flex-basis: 100%; max-width: none; }
    }
</style>
<?= $this->endSection() ?>
