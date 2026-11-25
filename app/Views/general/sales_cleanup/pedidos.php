<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Otimiza Orçamento / Otimiza Pedido de Venda (TForm_ExcluirPed do desktop, Tag 1 e 2). $tipo: orcamento | pedido.
 */
$orcamento = $tipo === 'orcamento';
$situacoes = $orcamento
    ? ['sistema' => 'Em aberto (gerado no sistema)', 'fora' => 'Em aberto (gerado fora do sistema)', 'reprovado' => 'Reprovado']
    : ['AI' => 'Em aberto (aprovado integralmente)', 'AP' => 'Em aberto (aprovado parcialmente)', 'FI' => 'Faturado integralmente', 'FP' => 'Faturado parcialmente', 'BM' => 'Baixado manualmente'];
$somente = $orcamento
    ? ['destacados' => 'Destacados', 'garantia' => 'Com itens de contrato, cortesia ou garantia', 'pronta_entrega' => 'Pronta-entrega']
    : ['destacados' => 'Destacados', 'pronta_entrega' => 'Pronta-entrega'];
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

<div class="content tela" data-tipo="<?= esc($tipo) ?>">
    <div class="container-fluid">
        <div class="card">
            <div class="card-body pb-2">
                <p class="aviso-limpeza mb-3"><i class="fas fa-exclamation-triangle mr-1"></i>
                    A exclusão é <b>definitiva</b>: os <?= $orcamento ? 'orçamentos' : 'pedidos' ?> marcados saem do banco com os itens, grades, subprodutos, características, lotes/séries,
                    serviços, check-list da O.S., vendedores, parcelas e observações, como no SAX desktop. <?= $orcamento ? '' : 'Isso vale também para pedidos faturados.' ?></p>
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_de"><?= $orcamento ? 'Data de cadastro' : 'Data do pedido' ?> de</label>
                        <input type="date" id="filtro_de" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate">Até</label>
                        <input type="date" id="filtro_ate" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="text" id="filtro_cliente_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_cliente">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCliente" title="Escolher o cliente"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-outline-secondary" data-limpar="cliente" title="Todos"><i class="fas fa-times"></i></button>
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
                    <fieldset class="form-group filtro-largo mb-1">
                        <legend class="col-form-label pt-0 pb-0" style="font-size:inherit">Situações</legend>
                        <div class="grupo-checks">
                            <?php foreach ($situacoes as $valor => $rotulo): ?>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input situacao" id="sit_<?= $valor ?>" value="<?= $valor ?>" checked>
                                    <label class="custom-control-label" for="sit_<?= $valor ?>"><?= esc($rotulo) ?></label></div>
                            <?php endforeach ?>
                        </div>
                    </fieldset>
                    <fieldset class="form-group filtro-largo mb-1">
                        <legend class="col-form-label pt-0 pb-0" style="font-size:inherit">Somente</legend>
                        <div class="grupo-checks">
                            <?php foreach ($somente as $valor => $rotulo): ?>
                                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input somente" id="so_<?= $valor ?>" value="<?= $valor ?>">
                                    <label class="custom-control-label" for="so_<?= $valor ?>"><?= esc($rotulo) ?></label></div>
                            <?php endforeach ?>
                        </div>
                    </fieldset>
                    <div class="form-group filtro-botoes">
                        <button type="submit" id="btnFiltrar" class="btn btn-primary"><i class="fas fa-filter mr-1"></i> Filtrar</button>
                    </div>
                </form>
            </div>
            <div class="card-body pt-0">
                <div class="barra-selecao">
                    <div class="resumo-selecao" id="resumo" aria-live="polite">Use os filtros e clique em Filtrar.</div>
                    <button type="button" class="btn btn-light border btn-sm" id="btnMarcar" disabled><i class="far fa-check-square mr-1"></i> Marcar todos</button>
                    <button type="button" class="btn btn-light border btn-sm" id="btnDesmarcar" disabled><i class="far fa-square mr-1"></i> Desmarcar todos</button>
                    <?php if ($orcamento): ?>
                        <button type="button" class="btn btn-outline-secondary btn-sm" id="btnReprovar" disabled><i class="fas fa-thumbs-down mr-1"></i> Reprovar marcados</button>
                    <?php endif ?>
                    <button type="button" class="btn btn-danger btn-sm" id="btnExcluir" disabled><i class="fas fa-trash-alt mr-1"></i> Excluir marcados</button>
                </div>
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
