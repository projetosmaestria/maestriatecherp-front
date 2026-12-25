<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Faturamento > Exportação em lote (TForm_ExportarNFe do desktop): filtros do desktop (documento, empresa, tipo,
 * origem, transação, série, emissão, entrada/saída, vendedor, transportadora, expedição, ordem de faturamento,
 * autorizadas/canceladas e só as não exportadas); grid com seleção; exportar .zip (XML ou DANFE), e-mail e planilha.
 */
?>

<style>
    .selo-situacao { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef1f4; color: #4a5560; }
    .selo-situacao.A, .selo-situacao.E { background: #e6f4ea; color: #1e7b34; }
    .selo-situacao.C { background: #fdecea; color: #a93226; }
    .selo-situacao.D { background: #fff4e5; color: #9a5b00; }
    #datatable-exportacao tbody tr.cancelada td { color: #8b95a1; }
    #datatable-exportacao td.col-marcar, #datatable-exportacao th.col-marcar { width: 2.2rem; text-align: center; }
    .barra-exportacao { position: sticky; bottom: 0; z-index: 5; background: #fff; border-top: 1px solid #e3e7ec; padding: .75rem 1.25rem; display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; justify-content: space-between; }
    .barra-exportacao .formato .custom-control { display: inline-flex; margin-right: 1rem; }
    .resultado-lista { max-height: 16rem; overflow-y: auto; font-size: .85rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Exportação em lote</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-exportacao-em-lote', 'a exportação em lote') ?>
                <button type="button" class="btn btn-outline-primary" id="btnPacoteXml" title="Todos os XML do mês num .zip, para o contador"><i class="fas fa-file-archive mr-1"></i> Pacote do mês</button>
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
                        <label for="filtro_documento">Documentos</label>
                        <select id="filtro_documento" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_movimento">Tipo</label>
                        <select id="filtro_movimento" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_origem">Origem da nota</label>
                        <select id="filtro_origem" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_emissao_de">Emissão de</label>
                        <input type="date" id="filtro_emissao_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_emissao_ate">Até</label>
                        <input type="date" id="filtro_emissao_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_saida_de">Entrada/saída de</label>
                        <input type="date" id="filtro_saida_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_saida_ate">Até</label>
                        <input type="date" id="filtro_saida_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group so-notas-cte">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnFiltroVendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_transportadora_texto">Transportadora</label>
                        <div class="input-group">
                            <input type="text" id="filtro_transportadora_texto" class="form-control" readonly placeholder="Todas">
                            <input type="hidden" id="filtro_transportadora">
                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnFiltroTransportadora" aria-label="Escolher a transportadora"><i class="fas fa-search"></i></button></div>
                        </div>
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_expedicao">Expedição</label>
                        <input type="number" min="0" id="filtro_expedicao" class="form-control filtro-recarrega" placeholder="Todas">
                    </div>
                    <div class="form-group so-notas">
                        <label for="filtro_ordem">Ordem de faturamento</label>
                        <input type="number" min="0" id="filtro_ordem" class="form-control filtro-recarrega" placeholder="Todas">
                    </div>
                    <fieldset class="form-group filtro-largo mb-1">
                        <legend class="col-form-label pt-0 pb-0" style="font-size:inherit">Situação</legend>
                        <div class="d-flex flex-wrap" style="gap:.25rem 1.25rem">
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_autorizadas"><label class="custom-control-label" for="filtro_autorizadas">Autorizadas</label></div>
                            <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_canceladas"><label class="custom-control-label" for="filtro_canceladas">Canceladas</label></div>
                            <div class="custom-control custom-checkbox so-notas"><input type="checkbox" class="custom-control-input filtro-recarrega" id="filtro_nao_exportadas"><label class="custom-control-label" for="filtro_nao_exportadas">Só as ainda não exportadas</label></div>
                        </div>
                    </fieldset>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Procurar na lista</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, destinatário ou transportadora">
                        </div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">O XML exportado é o guardado no banco: a nota sem XML aparece na lista de falhas. O PDF é o DANFE da NF-e (modelo 55); os demais documentos saem em XML. Exportar marca a nota como exportada.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
            <div class="barra-exportacao">
                <div>
                    <b id="qtd_marcados">0</b> marcado(s) · <span id="total_marcados">R$ 0,00</span>
                </div>
                <div class="formato" role="radiogroup" aria-label="Formato">
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="formato" id="formato_xml" value="xml" checked><label class="custom-control-label" for="formato_xml">XML</label></div>
                    <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="formato" id="formato_pdf" value="pdf"><label class="custom-control-label" for="formato_pdf">PDF (DANFE)</label></div>
                </div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <div class="btn-group">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-excel mr-1"></i> Planilha</button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <h6 class="dropdown-header">Dos marcados</h6>
                            <a class="dropdown-item btn-planilha" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Excel (XLSX)</a>
                            <a class="dropdown-item btn-planilha" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        </div>
                    </div>
                    <button type="button" class="btn btn-outline-primary" id="btnEmail" title="Um e-mail por documento, para o e-mail fiscal do destinatário"><i class="fas fa-envelope mr-1"></i> Enviar por e-mail</button>
                    <button type="button" class="btn btn-primary" id="btnExportar"><i class="fas fa-file-archive mr-1"></i> Exportar (.zip)</button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
