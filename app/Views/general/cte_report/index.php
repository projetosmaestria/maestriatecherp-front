<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    #datatable-cte tbody tr.situacao-C td:first-child { box-shadow: inset 4px 0 0 #c0392b; }
    #datatable-cte tbody tr.situacao-R td:first-child, #datatable-cte tbody tr.situacao-D td:first-child { box-shadow: inset 4px 0 0 #e67e22; }
    .selo-cte { display: inline-block; padding: .1rem .55rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef1f4; color: #4a5560; }
    .selo-cte.A { background: #e6f4ea; color: #1e7b34; }
    .selo-cte.C { background: #fdecea; color: #a93226; }
    .selo-cte.R, .selo-cte.D { background: #fff4e5; color: #9a5b00; }
    .selo-cte.T, .selo-cte.P { background: #e6f0fa; color: #1f5f99; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Relatório de CT-e</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-ct-e', 'o relatório de CT-e') ?>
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
                <button type="button" class="btn btn-primary" id="btnRelatorio" title="Relatório agrupado por empresa, com os totais (o Imprimir do SAX desktop)"><i class="fas fa-print mr-1"></i> Relatório em PDF</button>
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
                        <label for="filtro_papel">Cliente como</label>
                        <select id="filtro_papel" class="custom-select"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_cliente">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" id="btnTodosClientes" title="Todos os clientes"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_origem_tomador">Tomador</label>
                        <select id="filtro_origem_tomador" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group" id="grupo_origem_cte">
                        <label for="filtro_origem_cte">CT-e</label>
                        <select id="filtro_origem_cte" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select id="filtro_situacao" class="custom-select filtro-recarrega"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número do CT-e ou da nota, chave, tomador, remetente ou destinatário">
                        </div>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)"><i class="fas fa-columns mr-1"></i> Colunas</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Tomador <b>interno</b> é o que tem o mesmo CPF/CNPJ do emitente do CT-e. O relatório em PDF sai agrupado por empresa, com a quantidade e o total da prestação de serviço de cada uma.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
