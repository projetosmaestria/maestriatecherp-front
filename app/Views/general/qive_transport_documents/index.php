<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .selo-sax { display: inline-block; padding: .15rem .55rem; border-radius: 1rem; font-size: .78rem; font-weight: 600; white-space: nowrap; background: #e6f4ea; color: #1e7b34; }
    .selo-fora { background: #eef0f2; color: #5f6b76; }
    #datatable-cte-qive tbody tr.nota-no-sax td:first-child { box-shadow: inset 4px 0 0 #2e9e4f; }
    #barra_totais { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #dee2e6; padding: .5rem 1.25rem; }
    .conferencia-item { display: flex; gap: .5rem; align-items: flex-start; padding: .2rem 0; border-bottom: 1px dashed #e3e6ea; }
    .conferencia-item:last-child { border-bottom: 0; }
    .conferencia-item .fa-check-circle { color: #1e7b34; }
    .conferencia-item .fa-times-circle { color: #c0392b; }
    .chave-acesso { font-variant-numeric: tabular-nums; word-break: break-all; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Conhecimentos de Transporte Qive</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-conhecimentos-de-transporte-qive', 'os conhecimentos de transporte da Qive') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnExportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Lista em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('032.01', 'data-aviso-faturar') ?>>
    <div class="container-fluid">
        <div class="card d-none" id="sem_integracao">
            <div class="card-body">
                <h2 class="h5"><i class="fas fa-plug text-muted mr-2"></i>A integração Qive não está ativa</h2>
                <p class="mb-0">Nenhuma empresa tem a integração Qive ligada. Ative-a na <a href="<?= base_url('param/integracoes/loja') ?>">Loja de integrações</a> e informe o API ID e a API KEY em <a href="<?= base_url('param/integracoes/qive') ?>">Integrações &gt; Qive</a>.</p>
            </div>
        </div>

        <div class="card mb-0" id="area_notas">
            <div class="card-body pb-2">
                <form id="consulta_qive" class="tela-filtros" onsubmit="return false" aria-label="Consulta na Qive">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select consulta-campo"></select>
                        <small class="form-text text-muted" id="cnpj_empresa"></small>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="custom-select consulta-campo"></select>
                        <small class="form-text text-muted" id="ajuda_tipo"></small>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Entrada na Qive de</label>
                        <input type="date" id="filtro_de" class="form-control consulta-campo">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control consulta-campo">
                    </div>
                    <div class="form-group d-flex align-items-end">
                        <div class="custom-control custom-checkbox mb-2">
                            <input type="checkbox" class="custom-control-input consulta-campo" id="filtro_somente_cnpj" checked>
                            <label class="custom-control-label" for="filtro_somente_cnpj">Apenas o CNPJ da empresa</label>
                        </div>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnConsultar" class="btn btn-primary" title="Busca os conhecimentos na Qive de novo (a consulta fica guardada por alguns minutos)">
                            <i class="fas fa-sync-alt mr-1"></i> Consultar a Qive
                        </button>
                    </div>
                </form>

                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar nos conhecimentos consultados</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Transportadora, remetente, destinatário, CNPJ, número, chave, cidade ou nota do Maestria ERP">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao_sax">No Maestria ERP</label>
                        <select id="filtro_situacao_sax" class="custom-select"></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button <?= bloqueio_permissao('032.01') ?> type="button" id="btnFaturar" class="btn btn-outline-primary" disabled title="Lançar o frete dos conhecimentos selecionados">
                            <i class="fas fa-file-import mr-1"></i> <span>Faturar selecionados</span>
                        </button>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div class="alert alert-warning py-2 d-none" id="aviso_consulta" role="status"></div>
                <p class="ajuda mb-0 mt-1">Os conhecimentos de transporte (CT-e) vêm da Qive. A barra verde à esquerda marca os já faturados no Maestria ERP. Clique num conhecimento para ver as partes, os valores, a conferência do faturamento e baixar o XML. Para lançar no Maestria ERP, marque os conhecimentos e use <b>Faturar selecionados</b>.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div id="barra_totais" class="d-flex flex-wrap align-items-center justify-content-between">
                <span id="info_consulta" class="small text-muted" aria-live="polite"></span>
                <span class="small"><span class="text-muted">Total dos conhecimentos filtrados:</span> <b id="total_filtrados">R$ 0,00</b></span>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
