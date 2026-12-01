<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Otimiza Faturamento (TForm_ExcluirNotas do desktop): limpeza das notas fiscais do período.
 */
?>
<?= $this->include('general/sales_cleanup/_comum') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1><?= esc($titulo) ?></h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-otimiza-orcamento-pedido-e-faturamento', 'a limpeza de orçamentos, pedidos e notas') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tipo="notas">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <p class="aviso-limpeza mb-3"><i class="fas fa-exclamation-triangle mr-1"></i>
                    A exclusão é <b>definitiva</b>: cada nota marcada sai do banco com a movimentação de produtos e serviços, tributos, saldos de estoque, lotes/séries
                    (inclusive o cadastro do lote), referências, XML e vendedores, como no SAX desktop. Com <b>Financeiro</b> marcado, saem também as comissões e os títulos
                    já baixados da nota, com os movimentos de caixa, conta, cheques, cartões e créditos. A nota com título em aberto não é excluída.</p>
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_empresa">Empresa</label>
                        <select id="filtro_empresa" class="custom-select"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_de">Entrada/saída de <span class="text-danger">*</span></label>
                        <input type="date" id="filtro_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até <span class="text-danger">*</span></label>
                        <input type="date" id="filtro_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_transacao">Transação</label>
                        <select id="filtro_transacao" class="custom-select"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_serie">Série</label>
                        <select id="filtro_serie" class="custom-select"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_cli_for">Cliente/fornecedor</label>
                        <select id="filtro_cli_for" class="custom-select">
                            <option value="">Todos</option><option value="C">Cliente</option><option value="F">Fornecedor</option>
                        </select>
                    </div>
                    <div class="form-group" id="grupo_cli_for">
                        <label for="filtro_cli_for_texto">&nbsp;</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cli_for_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_codigo_cli_for">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliFor" title="Escolher"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" data-limpar="codigo_cli_for" title="Todos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarVendedor" title="Escolher o vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" data-limpar="vendedor" title="Todos"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group filtro-botoes">
                        <button type="submit" id="btnFiltrar" class="btn btn-primary"><i class="fas fa-filter mr-1"></i> Filtrar</button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div class="barra-selecao">
                    <div class="resumo-selecao" id="resumo" aria-live="polite">Informe o período e clique em Filtrar.</div>
                    <div class="custom-control custom-checkbox mr-2" title="Opções de exclusão do desktop: o faturamento sempre sai; o financeiro só com esta opção">
                        <input type="checkbox" class="custom-control-input" id="opcao_financeiro">
                        <label class="custom-control-label" for="opcao_financeiro">Excluir também o financeiro</label>
                    </div>
                    <button type="button" class="btn btn-light border btn-sm" id="btnMarcar" disabled><i class="far fa-check-square mr-1"></i> Marcar todas</button>
                    <button type="button" class="btn btn-light border btn-sm" id="btnDesmarcar" disabled><i class="far fa-square mr-1"></i> Desmarcar todas</button>
                    <button type="button" class="btn btn-danger btn-sm" id="btnExcluir" disabled><i class="fas fa-trash-alt mr-1"></i> Excluir marcadas</button>
                </div>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
