<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Relatório cruzamento de frete</h1>
                <p>Frete cobrado na nota, frete calculado pela API no pedido e frete do CT-e da transportadora, nota a nota</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-cruzamento-de-frete', 'o relatório de cruzamento de frete') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header" id="exportar_escopo">Todas as notas do filtro</h6>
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
                <form id="filtros-cruzamento-frete" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="form-control">
                            <option value="">Todas as liberadas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">Emissão de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control" required>
                    </div>
                    <div class="form-group filtro-produto">
                        <label for="filtro_transportadora_texto">Transportadora</label>
                        <input type="hidden" id="filtro_transportadora">
                        <div class="input-group">
                            <input type="text" id="filtro_transportadora_texto" class="form-control" placeholder="Todas" readonly>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarTransportadora" title="Buscar transportadora" aria-label="Buscar transportadora"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparTransportadora" title="Todas as transportadoras" aria-label="Limpar transportadora"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-produto">
                        <label for="filtro_vendedor_texto">Vendedor da nota</label>
                        <input type="hidden" id="filtro_vendedor">
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" placeholder="Todos" readonly>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Buscar vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparVendedor" title="Todos os vendedores" aria-label="Limpar vendedor"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnIncluirNota" class="btn btn-outline-primary" title="Incluir no relatório uma nota fora do filtro (mesmo cancelada)">
                            <i class="fas fa-plus mr-1"></i> Incluir nota
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão e tirar as notas incluídas">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Notas com frete">
            <div class="card-body">
                <div class="cf-barra">
                    <div id="totais_frete" class="cf-totais" aria-live="polite"></div>
                    <div id="barra_selecao" class="cf-selecao d-none" aria-live="polite">
                        <span id="qtd_selecionadas"></span>
                        <button type="button" id="btnLimparSelecao" class="btn btn-sm btn-link p-0 ml-2">Limpar seleção</button>
                    </div>
                </div>
                <div id="datatable-list-cruzamento"></div>
                <p class="cf-legenda">
                    <b>Frete da nota</b>: valor do frete na nota fiscal. <b>Frete da API</b>: frete calculado pela integração no pedido da nota.
                    <b>Frete do CT-e</b>: valor do conhecimento de transporte que referenciou a nota (o CT-e inteiro: se ele referencia várias notas, o valor aparece em cada uma).
                </p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: totais, seleção, diferença entre os fretes e selos da nota incluída/cancelada */
    .cf-barra { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1rem; margin-bottom: .5rem; }
    .cf-totais { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; font-size: .85rem; color: #475569; }
    .cf-totais b { color: #1f2937; }
    .cf-selecao { font-size: .85rem; color: #1d4ed8; }
    .cf-diferenca { display: block; font-size: .75rem; }
    .cf-legenda { margin: .75rem 0 0; font-size: .8rem; color: #64748b; }
    #datatable-cruzamento td.cf-check, #datatable-cruzamento th.cf-check { width: 32px; text-align: center; }
</style>
<?= $this->endSection() ?>
