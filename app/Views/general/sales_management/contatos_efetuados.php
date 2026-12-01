<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Gestão de Vendas > Relatório Contatos Efetuados (TFRM_RelatorioContatosEfetuados do desktop): os filtros do desktop
 * (empresa, período, vendedor, cliente, canal e agrupar por data, vendedor ou cliente); grid com o cabeçalho de cada
 * grupo (vendas e notas por data ou vendedor); planilha, CSV e o relatório em PDF com os totais.
 */
?>

<style>
    .selo-canal { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef1f4; color: #4a5560; }
    .selo-canal.WHATSAPP { background: #e6f4ea; color: #1e7b34; }
    .selo-canal.TELEFONE { background: #e6f0fa; color: #1f5f99; }
    .selo-canal.EMAIL { background: #fff4e5; color: #9a5b00; }
    .selo-canal.SKYPE { background: #e8f6fb; color: #13708f; }
    #datatable-contatos tbody tr.linha-grupo td { background: #f3f6f9; font-weight: 600; color: #3d5170; border-top: 2px solid #d9dee5; cursor: default; }
    #datatable-contatos tbody tr.linha-grupo .grupo-valores { float: right; font-weight: normal; }
    #datatable-contatos td.col-mensagem { white-space: pre-line; overflow-wrap: anywhere; min-width: 14rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Relatório Contatos Efetuados</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-contatos-efetuados', 'o relatório de contatos efetuados') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnRelatorio" title="Relatório com o agrupamento escolhido e os totais (o Imprimir do SAX desktop)"><i class="fas fa-print mr-1"></i> Relatório em PDF</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Contatos de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnFiltroVendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_cliente">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnFiltroCliente" aria-label="Escolher o cliente"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_canal">Canal utilizado</label>
                        <select id="filtro_canal" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1" id="ajuda_vendas">Os contatos são os registrados no cliente por telefone, WhatsApp, Skype, e-mail ou outro canal. As vendas (itens faturados das notas de saída, menos os descontos) seguem os Parâmetros de Ranque de Vendas e, como a empresa, só valem para elas.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
