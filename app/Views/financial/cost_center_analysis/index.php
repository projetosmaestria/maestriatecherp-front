<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Análise por centro de custo</h1>
                <p>Recebimentos e pagamentos do período com o resultado, por centro de custo, plano financeiro ou projeto</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-analise-por-centro-de-custo', 'a análise por centro de custo') ?>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Todos os títulos dos filtros, na visão escolhida</h6>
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
                <form id="filtros-analise" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_data_inicial">De / até</label>
                        <div class="ac-datas">
                            <input type="date" id="filtro_data_inicial" class="form-control" aria-label="Data inicial">
                            <span class="text-muted">a</span>
                            <input type="date" id="filtro_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Visão</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="analitico">Analítico (títulos)</option>
                            <option value="sintetico">Sintético (por grupo)</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Recebimentos/pagamentos, situação, planos, centros de custo, projetos e busca">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar os filtros ao padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="ac-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group">
                            <label for="filtro_naturezas">Mostrar</label>
                            <select id="filtro_naturezas" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_situacao">Situação</label>
                            <select id="filtro_situacao" class="form-control"></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_centros">Centros de custo</label>
                            <select id="filtro_centros" class="form-control" multiple></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_planos">Planos financeiros</label>
                            <select id="filtro_planos" class="form-control" multiple></select>
                        </div>
                        <div class="form-group d-none" id="grupo_projetos">
                            <label for="filtro_projetos">Projetos</label>
                            <select id="filtro_projetos" class="form-control" multiple></select>
                        </div>
                        <div class="form-group">
                            <label for="filtro_texto">Buscar</label>
                            <input type="search" id="filtro_texto" class="form-control" maxlength="80" placeholder="Cliente, fornecedor, documento ou grupo">
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="ac-cartoes" id="cartoes_resumo" aria-label="Resumo do período" aria-live="polite"></section>

        <section class="card tn-card-grid" aria-label="Análise por centro de custo">
            <div class="card-body">
                <div id="aviso_analise" class="ac-aviso d-none" role="status"></div>
                <div id="datatable-list-analise"></div>
                <p class="ac-notas">Títulos a receber e a pagar que não foram agrupados em outro. O título com rateio entra dividido pelas linhas do rateio
                    (<i class="fas fa-percentage"></i>), e os filtros de centro de custo, plano e projeto valem para cada linha do rateio.</p>
            </div>
        </section>
    </div>
</div>

<style>
    /* Só desta tela: período, painel "Mais filtros", cartões do resumo e linhas de grupo/natureza do analítico */
    .ac-datas { display: flex; align-items: center; gap: .35rem; }
    .ac-datas input { flex: 1 1 0; min-width: 0; }
    .ac-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    .ac-cartoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .75rem; margin-bottom: .75rem; }
    .ac-cartao { background: #fff; border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; }
    .ac-cartao h2 { font-size: .8rem; text-transform: uppercase; letter-spacing: .03em; color: #64748b; margin: 0 0 .25rem; }
    .ac-cartao .ac-valor { font-size: 1.35rem; font-weight: 700; color: #1f2937; white-space: nowrap; }
    .ac-cartao .ac-detalhe { font-size: .8rem; color: #64748b; }
    .ac-cartao.ac-receber { border-left: 4px solid #16a34a; }
    .ac-cartao.ac-pagar { border-left: 4px solid #dc2626; }
    .ac-cartao.ac-resultado { border-left: 4px solid #2563eb; }
    .ac-negativo { color: #b91c1c !important; }
    .ac-positivo { color: #166534 !important; }
    .ac-aviso { padding: 1.25rem; text-align: center; color: #475569; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: .75rem; }
    .ac-notas { margin: .75rem 0 0; padding: 0 1rem .75rem; font-size: .78rem; color: #64748b; }
    #datatable-analise tr.ac-natureza td { background: #1f2937; color: #fff; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; font-size: .8rem; }
    #datatable-analise tr.ac-grupo td { background: #e8eef3; font-weight: 600; white-space: normal; }
    #datatable-analise tr.ac-grupo .ac-grupo-totais { font-weight: 400; font-size: .85rem; color: #475569; }
    .ac-par { display: block; white-space: nowrap; line-height: 1.25; }
    .ac-par small { color: #64748b; }
    @media (max-width: 767.98px) {
        .ac-cartao .ac-valor { font-size: 1.15rem; }
    }
</style>
<?= $this->endSection() ?>
