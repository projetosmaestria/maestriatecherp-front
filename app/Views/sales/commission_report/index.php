<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Relatórios gerenciais > Comissões (TForm_RelComis do desktop, permissão 365.01): os filtros e as opções do relatório do
 * desktop, a grid com os totais, o relatório em PDF agrupado por vendedor e a planilha. Dados na API /relatorio_comissoes.
 */
$periodo = fn(string $id, string $rotulo) => '<div class="form-group filtro-largo"><label for="filtro_' . $id . '_de">' . $rotulo . '</label><div class="filtro-periodo">'
    . '<input type="date" id="filtro_' . $id . '_de" class="form-control filtro-recarrega" aria-label="' . $rotulo . ' de">'
    . '<input type="date" id="filtro_' . $id . '_ate" class="form-control filtro-recarrega" aria-label="' . $rotulo . ' até"></div></div>';
?>

<style>
    .filtro-periodo { display: flex; gap: .5rem; }
    .filtro-periodo input { min-width: 0; }
    .totais-comissoes { display: flex; flex-wrap: wrap; gap: .35rem 1.25rem; font-size: .85rem; }
    .totais-comissoes b { font-variant-numeric: tabular-nums; }
    .selo-com { display: inline-block; padding: .05rem .5rem; border-radius: 1rem; font-size: .72rem; font-weight: 600; white-space: nowrap; }
    .selo-com.liberada { background: #e6f4ea; color: #1e7b34; }
    .selo-com.bloqueada { background: #fdecea; color: #a8322a; }
    .selo-com.paga { background: #e6f0fa; color: #1f5f99; }
    #datatable-comissoes tbody tr.devolucao td { color: #a8322a; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Relatório de comissões</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-relatorio-de-comissoes', 'o relatório de comissões') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-excel mr-1"></i> Planilha</button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros e as opções da tela</h6>
                        <a class="dropdown-item btn-planilha" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-planilha" href="#" data-formato="xlsx" data-itens="S" id="planilha_itens"><i class="fas fa-file-excel text-success mr-2"></i>XLSX com produtos e serviços</a>
                        <a class="dropdown-item btn-planilha" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnRelatorio"><i class="fas fa-print mr-1"></i> Relatório em PDF</button>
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
                        <label for="filtro_vendedor_texto">Vendedor/indicação</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos"><input type="hidden" id="filtro_vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-light border" id="btnBuscarVendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button>
                                <button type="button" class="btn btn-light border" id="btnLimparVendedor" aria-label="Limpar o vendedor"><i class="fas fa-times"></i></button>
                            </div>
                        </div>
                    </div>
                    <?= $periodo('cadastro', 'Cadastro da comissão') ?>
                    <div class="form-group">
                        <label for="filtro_liberado">Liberadas</label>
                        <select id="filtro_liberado" class="custom-select filtro-recarrega"><option value="">Todas</option><option value="S">Sim</option><option value="N">Não</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_pago">Pagas</label>
                        <select id="filtro_pago" class="custom-select filtro-recarrega"><option value="">Todas</option><option value="S">Sim</option><option value="N">Não</option></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Cliente, vendedor ou número do faturamento">
                        </div>
                    </div>

                    <div class="collapse w-100" id="mais_filtros">
                        <div class="tela-filtros p-0">
                            <?= $periodo('vencimento', 'Vencimento') ?>
                            <?= $periodo('pagamento', 'Pagamento da comissão') ?>
                            <?= $periodo('titulo', 'Pagamento do título') ?>
                            <?= $periodo('liberacao', 'Liberação') ?>
                            <div class="form-group">
                                <label for="filtro_atacado_varejo">Clientes</label>
                                <select id="filtro_atacado_varejo" class="custom-select filtro-recarrega"><option value="">Todos</option><option value="A">Atacado</option><option value="V">Varejo</option></select>
                            </div>
                            <div class="form-group">
                                <label for="opcao_ordem">Ordem de impressão</label>
                                <select id="opcao_ordem" class="custom-select filtro-recarrega"></select>
                            </div>
                            <div class="form-group">
                                <label for="opcao_base">Exibir base como</label>
                                <select id="opcao_base" class="custom-select filtro-recarrega"></select>
                            </div>
                            <div class="form-group">
                                <label for="opcao_cliente">Nome do cliente</label>
                                <select id="opcao_cliente" class="custom-select filtro-recarrega"></select>
                            </div>
                            <div class="form-group">
                                <label class="d-block">Colunas</label>
                                <div class="custom-control custom-checkbox custom-control-inline"><input type="checkbox" class="custom-control-input filtro-recarrega" id="opcao_pedido"><label class="custom-control-label" for="opcao_pedido">Pedido</label></div>
                                <div class="custom-control custom-checkbox custom-control-inline"><input type="checkbox" class="custom-control-input filtro-recarrega" id="opcao_parcela" checked><label class="custom-control-label" for="opcao_parcela">Nº da parcela</label></div>
                            </div>
                        </div>
                    </div>

                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-primary" data-toggle="collapse" data-target="#mais_filtros" aria-expanded="false" aria-controls="mais_filtros"><i class="fas fa-sliders-h mr-1"></i> Mais filtros e opções</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <div class="totais-comissoes mt-1" id="totais" aria-live="polite"></div>
                <p class="ajuda mb-0 mt-1" id="ajuda_tela">As comissões a pagar de cada vendedor, com vendedor e valor. Informe ao menos um período.</p>
            </div>
            <div class="card-body pt-0">
                <div id="grid-lista"></div>
            </div>
        </div>
    </div>
</div>

<!-- Opções do relatório em PDF -->
<div class="modal fade" id="modal_relatorio" tabindex="-1" role="dialog" aria-labelledby="titulo_relatorio" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_relatorio">Relatório de comissões em PDF</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="mb-2">Agrupado por vendedor, com o total de cada um e o total geral, nos filtros e nas opções da tela.</p>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="rel_itens"><label class="custom-control-label" for="rel_itens">Produtos e serviços de cada comissão</label></div>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="rel_pagina_vendedor"><label class="custom-control-label" for="rel_pagina_vendedor">Uma página por vendedor</label></div>
                <p class="ajuda mb-0" id="rel_limite"></p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_relatorio"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
