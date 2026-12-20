<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?= $this->include('general/billing_orders/estilos') ?>
<style>
    .dados-ordem dt { font-weight: 500; color: #6c757d; font-size: .85rem; }
    .dados-ordem dd { margin-bottom: .6rem; }
    .numeros-ordem { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .75rem; }
    .numeros-ordem div { border: 1px solid #e3e6ea; border-radius: .5rem; padding: .5rem .75rem; }
    .numeros-ordem b { display: block; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1>Ordem de faturamento <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes">
                <span id="selo_ordem"></span>
                <?= botao_ajuda('saxweb-ordem-de-faturamento', 'as ordens de faturamento') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="view" data-id="<?= esc($id ?? '') ?>" <?= bloqueio_permissao('330.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('330.05', 'data-aviso-excluir') ?> <?= bloqueio_permissao('330.09', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('330.04', 'data-aviso-faturar') ?> <?= bloqueio_permissao('330.07', 'data-aviso-estornar') ?> <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?> <?= bloqueio_permissao('330.08', 'data-aviso-cancelar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-xl-8">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Ordem</h2></div>
                    <div class="card-body pb-1"><dl class="row dados-ordem mb-0" id="dados_ordem"></dl></div>
                </div>
            </div>
            <div class="col-12 col-xl-4">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Resumo</h2></div>
                    <div class="card-body"><div class="numeros-ordem" id="numeros_ordem"></div><p class="ajuda mb-0 mt-3" id="ajuda_situacao"></p></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title" id="titulo_itens">Contratos / pedidos</h2></div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0 tabela-pedidos">
                        <thead id="cabecalho_itens"></thead>
                        <tbody id="lista_itens"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Faturamentos gerados</h2></div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead><tr><th>Nota</th><th>Emissão</th><th>Cliente</th><th>Pedido</th><th>NF-e</th><th class="text-right">Total</th></tr></thead>
                        <tbody id="lista_faturamentos"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('general/billing_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_ordem"></div>
            </div>
            <button type="button" <?= bloqueio_permissao('033.20') ?> class="btn btn-outline-primary d-none" id="btn_transmitir"><i class="fas fa-paper-plane mr-1"></i> Transmitir as notas (<span></span>)</button>
            <button type="button" <?= bloqueio_permissao('330.09') ?> class="btn btn-outline-primary" id="btn_imprimir"><i class="fas fa-print mr-1"></i> Visualizar/imprimir</button>
            <a <?= bloqueio_permissao('330.03') ?> href="<?= base_url('general/billing_orders/edit/' . esc($id ?? '', 'url')) ?>" class="btn btn-outline-primary d-none" id="btn_alterar"><i class="fas fa-pen mr-1"></i> Alterar</a>
            <button type="button" <?= bloqueio_permissao('330.04') ?> class="btn btn-primary d-none" id="btn_faturar"><i class="fas fa-file-invoice-dollar mr-1"></i> <span>Faturar</span></button>
        </div>
    </div>
</div>

<!-- Visualizar/imprimir (TRel_OrdemFatur) -->
<div class="modal fade" id="modal_imprimir" tabindex="-1" role="dialog" aria-labelledby="titulo_imprimir" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_imprimir">Visualizar/imprimir a ordem</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-6"><div class="form-group">
                        <label for="imp_por">Sintetizado por</label>
                        <select id="imp_por" class="form-control"><option value="pedido">Pedido</option><option value="produto">Produto</option></select>
                    </div></div>
                    <div class="col-6"><div class="form-group">
                        <label for="imp_quantidade">Quantidade</label>
                        <select id="imp_quantidade" class="form-control"><option value="pedida">Pedida</option><option value="separada">Separada</option></select>
                    </div></div>
                </div>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_valores" checked><label class="custom-control-label" for="imp_valores">Exibir valores</label></div>
                <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_rentabilidade"><label class="custom-control-label" for="imp_rentabilidade">Exibir custo e rentabilidade</label></div>
                <div class="form-group ml-4" id="grupo_imp_custo">
                    <label for="imp_custo" class="small">Custo</label>
                    <select id="imp_custo" class="form-control form-control-sm"><option value="medio">Custo médio</option><option value="ultimo">Último custo</option></select>
                </div>
                <div id="grupo_imp_pedido">
                    <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_produtos"><label class="custom-control-label" for="imp_produtos">Listar os produtos de cada pedido</label></div>
                    <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_parcelas"><label class="custom-control-label" for="imp_parcelas">Listar as parcelas de cada pedido</label></div>
                    <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="imp_vendedores"><label class="custom-control-label" for="imp_vendedores">Listar os vendedores de cada pedido</label></div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-primary" id="btn_gerar_impressao"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
