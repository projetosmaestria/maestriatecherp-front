<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    #barra_totais { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #dee2e6; padding: .5rem 1.25rem; }
    .selo-nfse { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-cancelada { background: #fdecea; color: #a93226; }
    .discriminacao { white-space: pre-line; overflow-wrap: anywhere; }
    .grid-servico { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-width: 28rem; }
    .id-qive { font-variant-numeric: tabular-nums; word-break: break-all; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Notas Fiscais de Serviço Qive</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-notas-fiscais-de-servico-qive', 'as notas fiscais de serviço da Qive') ?>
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

<div class="content tela">
    <div class="container-fluid">
        <div class="card d-none" id="sem_integracao">
            <div class="card-body">
                <h2 class="h5"><i class="fas fa-plug text-muted mr-2"></i>A integração Qive não está ativa</h2>
                <p class="mb-0">Nenhuma empresa tem a integração Qive ativa neste banco. Ative no SAX desktop em <b>Supervisor &gt; Cadastro/parâmetros de empresas</b>, clicando com o botão direito na empresa &gt; <b>Integrações &gt; Qive</b>, informando o API ID e a API KEY da Qive.</p>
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
                        <button type="button" id="btnConsultar" class="btn btn-primary" title="Busca as notas na Qive de novo (a consulta fica guardada por alguns minutos)">
                            <i class="fas fa-sync-alt mr-1"></i> Consultar a Qive
                        </button>
                    </div>
                </form>

                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar nas notas consultadas</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Prestador, tomador, CNPJ, número, serviço ou código de verificação">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div class="alert alert-warning py-2 d-none" id="aviso_consulta" role="status"></div>
                <p class="ajuda mb-0 mt-1">As notas de serviço vêm da Qive, no padrão nacional ou no da prefeitura. Clique numa nota para ver os dados e baixar o XML. A tela só consulta: nada é gravado no Maestria ERP.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div id="barra_totais" class="d-flex flex-wrap align-items-center justify-content-between">
                <span id="info_consulta" class="small text-muted" aria-live="polite"></span>
                <span class="small"><span class="text-muted">Total dos serviços filtrados:</span> <b id="total_filtrados">R$ 0,00</b></span>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
