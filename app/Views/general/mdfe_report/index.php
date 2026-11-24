<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Relatórios gerenciais > Relatórios MDF-e (TFrm_RelatoriosMDFe do desktop): os filtros do desktop (empresa, período
 * de emissão, situações, agrupar por motorista, veículo ou período) mais a busca; grid com colunas, cabeçalho de grupo
 * e prévia; planilha, CSV e o relatório em PDF agrupado com os totais.
 */
?>

<style>
    .selo-mdfe { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef1f4; color: #4a5560; }
    .selo-mdfe.A { background: #e6f0fa; color: #1f5f99; }
    .selo-mdfe.E { background: #e6f4ea; color: #1e7b34; }
    .selo-mdfe.C { background: #fdecea; color: #a93226; }
    .selo-mdfe.R, .selo-mdfe.D { background: #fff4e5; color: #9a5b00; }
    #datatable-mdfe tbody tr.situacao-C td { color: #9ca3af; }
    #datatable-mdfe tbody tr.linha-grupo td { background: #f3f6f9; font-weight: 600; color: #3d5170; border-top: 2px solid #d9dee5; cursor: default; }
    .situacoes-mdfe { display: flex; flex-wrap: wrap; gap: .25rem 1rem; padding-top: .35rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Relatórios MDF-e</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorios-mdf-e', 'os relatórios de MDF-e') ?>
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
                        <label for="filtro_de">Emissão de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_agrupar">Agrupar por</label>
                        <select id="filtro_agrupar" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group" id="grupo_periodicidade">
                        <label for="filtro_periodicidade">Periodicidade</label>
                        <select id="filtro_periodicidade" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número ou chave do MDF-e, placa ou condutor">
                        </div>
                    </div>
                    <fieldset class="form-group filtro-largo mb-1">
                        <legend class="col-form-label pt-0 pb-0" style="font-size:inherit">Situação do MDF-e</legend>
                        <div class="situacoes-mdfe" id="filtro_situacoes"></div>
                    </fieldset>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Os dias contam da emissão até o encerramento do MDF-e. O relatório em PDF sai com o agrupamento escolhido, os condutores e os documentos de cada MDF-e e, no fim de cada grupo, a quantidade, a carga e o peso.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
