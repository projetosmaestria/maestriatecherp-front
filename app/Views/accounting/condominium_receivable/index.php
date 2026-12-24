<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Condomínio e publicidade a receber</h1>
                <p>Quanto cada empresa tinha a receber no fim do mês: em aberto, vencido, a vencer e recebido antecipado.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-condominio-e-publicidade-a-receber', 'o condomínio e publicidade a receber') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('102.01', 'data-aviso-titulos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-condominio" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filiais" class="obrigatorio">Empresas</label>
                        <select id="filtro_filiais" class="form-control" multiple data-placeholder="Escolha as empresas"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes" class="obrigatorio">Mês</label>
                        <input type="month" id="filtro_mes" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar às empresas do início e ao mês atual">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_condominio" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-condominio"></div>
                <div class="small text-muted px-2 mt-3">
                    Clique em um valor para ver os títulos. <strong>Total em aberto</strong>: vencido mais a vencer.
                    <strong>Recebido antecipado</strong>: títulos que vencem depois da posição e já estavam pagos; não entram no total.
                    <strong>Vencido dos últimos 12 meses</strong>: a parte do vencido com competência nos 12 meses que terminam no mês.
                    Do título pago em parte entra só o que falta.
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
