<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Separação de Faturamento (TForm_SeparacaoFatur do desktop): filtros, lista dos faturamentos com a situação da
 * expedição e da separação, prévia e a separação dos produtos (TForm_SeparFatur). Montado por index.js.
 */
?>

<style>
    .selo-sit { display: inline-block; padding: .1rem .5rem; border-radius: 1rem; font-size: .75rem; font-weight: 600; white-space: nowrap; background: #eef0f2; color: #5f6b76; }
    .selo-sit.N { background: #fdecea; color: #a93226; }
    .selo-sit.P { background: #fff4e0; color: #9a5b00; }
    .selo-sit.I { background: #e6f4ea; color: #1e7b34; }
    .situacoes-filtro { display: flex; flex-wrap: wrap; gap: .25rem .9rem; padding-top: .35rem; }
    #datatable-separacao tbody tr { cursor: pointer; }
    .qtd { font-variant-numeric: tabular-nums; white-space: nowrap; text-align: right; }
    #tabela-itens td, #tabela-itens th { vertical-align: middle; }
    #tabela-itens input.separada { width: 7.5rem; text-align: right; font-variant-numeric: tabular-nums; margin-left: auto; }
    #tabela-itens tr.completo td { background: #f3faf5; }
    #tabela-itens tr.lido td { animation: lido 1.2s ease-out; }
    @keyframes lido { from { background: #fff3bf; } to { background: transparent; } }
    .totais-separacao { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; }
    .totais-separacao div small { display: block; color: #6c757d; }
    .totais-separacao div strong { font-variant-numeric: tabular-nums; font-size: 1.1rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Separação de Faturamento</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-separacao-de-faturamento', 'a separação de faturamento') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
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
        <div class="card">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Número, cliente/fornecedor (nome ou código), pedido ou placa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_produto">Produto</label>
                        <input type="search" id="filtro_produto" class="form-control" autocomplete="off" placeholder="Código, descrição ou barras">
                    </div>
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Saída de</label>
                        <input type="date" id="filtro_de" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">até</label>
                        <input type="date" id="filtro_ate" class="form-control filtro-recarrega">
                    </div>
                    <div class="form-group filtro-largo">
                        <label>Expedição</label>
                        <div class="situacoes-filtro" id="filtro_expedicao"></div>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_tipo">Tipo</label>
                        <select id="filtro_tipo" class="custom-select filtro-recarrega"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="form-group mais-filtros d-none">
                        <label for="filtro_separacao">Separação</label>
                        <select id="filtro_separacao" class="custom-select filtro-recarrega"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-light border" aria-expanded="false"><i class="fas fa-sliders-h mr-1"></i> <span>Mais filtros</span></button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros iniciais"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mb-0 mt-1">Faturamentos de venda, devolução, transferência e outras saídas com produtos. Clique num faturamento para ver os itens, separar os produtos
                    ou estornar a situação de expedição.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<div class="modal fade" id="modal-separacao" tabindex="-1" role="dialog" aria-labelledby="titulo_separacao" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="titulo_separacao">Separação do faturamento</h5>
                    <div class="small text-muted" id="subtitulo_separacao"></div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="d-flex flex-wrap align-items-end justify-content-between mb-3" style="gap:.75rem">
                    <div class="flex-grow-1" style="max-width:420px">
                        <label for="leitor" class="small font-weight-bold mb-1"><i class="fas fa-barcode mr-1"></i>Leitor de código de barras</label>
                        <input type="text" id="leitor" class="form-control" autocomplete="off" placeholder="Leia o código (barras, referência, código ou outro código)">
                        <small class="text-muted">Cada leitura soma 1 na separação do produto.</small>
                    </div>
                    <div class="btn-group">
                        <button type="button" class="btn btn-light border" id="btnMarcarTodos"><i class="fas fa-check-double mr-1"></i>Marcar todos</button>
                        <button type="button" class="btn btn-light border" id="btnDesmarcarTodos"><i class="fas fa-times mr-1"></i>Desmarcar todos</button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table table-sm" id="tabela-itens">
                        <thead><tr><th>Item</th><th>Produto</th><th class="text-center">Un.</th><th class="text-right">Quantidade</th><th class="text-right">Expedida</th>
                            <th class="text-right">Por separar</th><th class="text-right">Separada</th></tr></thead>
                        <tbody></tbody>
                    </table>
                </div>
                <div class="totais-separacao mt-2" id="totais_separacao"></div>
                <div class="alert alert-warning small mt-3 mb-0 d-none" id="aviso_zerar" role="status"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-check mr-1"></i> Gravar separação</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
