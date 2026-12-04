<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Importação Planilha de Serviços (TFrmConsultaImportacaoPlanilhaServicos do desktop): lista das planilhas, prévia com
 * os pedidos e as ações (gerar pedidos, recalcular tributos, formar lote, alterar, excluir) e o modal de importação.
 * Montado por index.js.
 */
?>

<style>
    .selo-ps { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-ps.P { background: #e6f4ea; color: #1e7b34; }
    .selo-ps.L { background: #e8f1fb; color: #1d5fa8; }
    .selo-ps.F { background: #f3e8fb; color: #6b2fa0; }
    #datatable-ps tbody tr { cursor: pointer; }
    #grid-importacao td { vertical-align: top; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Planilha de Serviços</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importacao-planilha-de-servicos', 'a importação de planilha de serviços') ?>
                <a href="<?= base_url('general/service_sheets/modelo') ?>" class="btn btn-outline-secondary"><i class="fas fa-file-download mr-1"></i> Planilha modelo</a>
                <button type="button" id="btnImportar" class="btn btn-primary"><i class="fas fa-file-import mr-1"></i> Importar planilha</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('331.02', 'data-aviso-lote') ?>>
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="aviso_indisponivel"></div>
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código, arquivo, contrato, cliente ou tipo de recebimento">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="custom-select"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                </form>
                <p class="ajuda mb-0 mt-1">Cada número de pedido da planilha vira uma ordem de serviço aprovada, com o ISS pela regra de ISSQN, o INSS dos parâmetros e uma parcela.
                    Clique numa planilha para ver os pedidos e gerar, recalcular, formar o lote de faturamento ou excluir. O relatório continua no SAX desktop.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-planilha" tabindex="-1" role="dialog" aria-labelledby="titulo-planilha" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo-planilha">Importar planilha de serviços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row align-items-end" id="bloco_arquivo">
                    <div class="form-group col-md-8">
                        <label for="arquivo">Planilha (XLSX, XLS ou CSV)</label>
                        <div class="custom-file">
                            <input type="file" class="custom-file-input" id="arquivo" accept=".xlsx,.xls,.csv">
                            <label class="custom-file-label" for="arquivo" data-browse="Escolher">Nenhum arquivo escolhido</label>
                        </div>
                    </div>
                    <div class="form-group col-md-4">
                        <button type="button" id="btnConferir" class="btn btn-primary"><i class="fas fa-tasks mr-1"></i> Conferir planilha</button>
                    </div>
                    <p class="ajuda col-12 mt-n2">Colunas a partir da linha 2: <?= esc(implode(', ', $colunas)) ?>. A nova filial é o código do cliente no Maestria ERP.</p>
                </div>
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="p_empresa">Empresa que emite a NFS-e <span class="text-danger">*</span></label>
                        <select id="p_empresa" class="custom-select"><option value="">Escolha</option></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="p_cliente_nome">Cliente <span class="text-danger">*</span></label>
                        <div class="d-flex" style="gap:.35rem">
                            <input type="hidden" id="p_cliente">
                            <input type="text" id="p_cliente_nome" class="form-control bg-white" readonly>
                            <button type="button" class="btn btn-light border" id="btnCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                        </div>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="p_tipo">Tipo de recebimento da parcela <span class="text-danger">*</span></label>
                        <select id="p_tipo" class="custom-select"><option value="">Escolha a empresa</option></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="p_vencimento">Vencimento da parcela <span class="text-danger">*</span></label>
                        <input type="date" id="p_vencimento" class="form-control">
                    </div>
                </div>
                <div id="bloco_conferencia" class="d-none">
                    <div class="pd-indicadores mb-2" id="resumo_importacao"></div>
                    <div class="table-responsive" style="max-height: 45vh">
                        <table class="table table-sm grid-padrao" id="grid-importacao">
                            <thead><tr><th>Linha</th><th>Serviço</th><th>Cidade</th><th>Pedido / item</th><th class="text-right">Valor</th><th>Centro / projeto</th><th>Situação</th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-success" id="btnGravarPlanilha" disabled><i class="fas fa-save mr-1"></i> Importar</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
