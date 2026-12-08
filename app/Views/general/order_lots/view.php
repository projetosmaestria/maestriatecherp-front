<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .situacao-lote { display: inline-block; padding: .2rem .65rem; border-radius: 1rem; font-size: .85rem; font-weight: 600; }
    .situacao-ABERTO { background: #e8f1fb; color: #1d5fa8; }
    .situacao-CONFIRMADO { background: #e6f4ea; color: #1e7b34; }
    .situacao-EM_SEPARACAO { background: #fff4e0; color: #9a5b00; }
    .situacao-SEPARADO { background: #f1e8fb; color: #6b3fa0; }
    .situacao-FECHADO { background: #eef0f2; color: #5f6b76; }
    .dados-lote dt { font-weight: 500; color: #6c757d; font-size: .85rem; }
    .dados-lote dd { margin-bottom: .6rem; }
    #tabela_pedidos td { vertical-align: middle; }
    #tabela_pedidos tr.linha-pedido { cursor: pointer; }
    #tabela_pedidos tr.itens-pedido td { background: #f8f9fa; }
    .numeros-lote { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .75rem; }
    .numeros-lote div { border: 1px solid #e3e6ea; border-radius: .5rem; padding: .5rem .75rem; }
    .numeros-lote b { display: block; font-size: 1.15rem; font-variant-numeric: tabular-nums; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1>Lote de pedidos <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_lote"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="view" data-id="<?= esc($id ?? '') ?>" <?= bloqueio_permissao('331.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('331.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('331.06', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('331.07', 'data-aviso-fechar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-xl-7">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Lote</h2></div>
                    <div class="card-body pb-1"><dl class="row dados-lote mb-0" id="dados_lote"></dl></div>
                </div>
            </div>
            <div class="col-12 col-xl-5">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Resumo</h2></div>
                    <div class="card-body"><div class="numeros-lote" id="numeros_lote"></div><p class="ajuda mb-0 mt-3" id="ajuda_situacao"></p></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
                <h2 class="card-title">Pedidos</h2>
                <button type="button" class="btn btn-sm btn-outline-primary d-none" id="btn_confirmar_pedidos" <?= bloqueio_permissao('331.03') ?>><i class="fas fa-check-double mr-1"></i> Confirmar pedidos</button>
            </div>
            <div class="card-body">
                <p class="ajuda mt-0">Clique no pedido para ver os produtos e serviços com a quantidade separada.</p>
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0" id="tabela_pedidos">
                        <thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>UF</th><th>Região</th><th>Sub-região</th><th>Situação</th><th>Nota</th><th class="text-right">Peso (kg)</th><th class="text-right">Total</th><th>Confirmação</th></tr></thead>
                        <tbody id="lista_pedidos"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('general/order_lots') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_lote"></div>
            </div>
            <a <?= bloqueio_permissao('331.03') ?> href="<?= base_url('general/order_lots/edit/' . ($id ?? '')) ?>" class="btn btn-primary d-none" id="btn_alterar"><i class="fas fa-pen mr-1"></i> Alterar</a>
        </div>
    </div>
</div>

<!-- Confirmação dos pedidos (TFrmConfirmarPedidosLotePedido) -->
<div class="modal fade" id="modal_confirmacao" tabindex="-1" role="dialog" aria-labelledby="titulo_confirmacao" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_confirmacao">Confirmar pedidos do lote</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="small text-muted">Marque os pedidos e confirme (com uma descrição) ou estorne a confirmação. Quando todos os pedidos estão confirmados, o lote passa a "Confirmado".</p>
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead><tr>
                            <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="conf_todos"><label class="custom-control-label" for="conf_todos"><span class="sr-only">Marcar todos</span></label></div></th>
                            <th>Pedido</th><th>Cliente</th><th>Data</th><th>Situação</th><th>Confirmação</th>
                        </tr></thead>
                        <tbody id="lista_confirmacao"></tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer">
                <span class="small text-muted mr-auto" id="resumo_confirmacao"></span>
                <button type="button" class="btn btn-outline-danger" id="btn_estornar_pedidos" disabled><i class="fas fa-undo mr-1"></i> Estornar selecionados</button>
                <button type="button" class="btn btn-primary" id="btn_confirmar_selecionados" disabled><i class="fas fa-check mr-1"></i> Confirmar selecionados</button>
            </div>
        </div>
    </div>
</div>

<!-- Impressão (TRel_LotePedVenda) -->
<div class="modal fade" id="modal_imprimir" tabindex="-1" role="dialog" aria-labelledby="titulo_imprimir" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_imprimir">Imprimir o lote</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="imp_por">Sintetizado por</label>
                    <select id="imp_por" class="form-control"><option value="pedido">Pedido</option><option value="produto">Produto</option><option value="servico">Serviço</option></select>
                </div>
                <div class="form-group" id="grupo_imp_quantidade">
                    <label for="imp_quantidade">Quantidade dos produtos</label>
                    <select id="imp_quantidade" class="form-control"><option value="pedida">Pedida</option><option value="separada">Separada</option></select>
                </div>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_valores" checked><label class="custom-control-label" for="imp_valores">Exibir valores</label></div>
                <div class="custom-control custom-switch" id="grupo_imp_itens"><input type="checkbox" class="custom-control-input" id="imp_itens"><label class="custom-control-label" for="imp_itens">Listar os produtos e serviços de cada pedido</label></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_impressao"><i class="fas fa-print mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
