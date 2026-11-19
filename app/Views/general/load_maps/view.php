<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .situacao-mapa { display: inline-block; padding: .2rem .65rem; border-radius: 1rem; font-size: .85rem; font-weight: 600; }
    .situacao-A { background: #fff4e0; color: #9a5b00; }
    .situacao-E { background: #e6f4ea; color: #1e7b34; }
    .dados-mapa dt { font-weight: 500; color: #6c757d; font-size: .85rem; }
    .dados-mapa dd { margin-bottom: .6rem; }
    #tabela_pedidos td { vertical-align: middle; }
    .numeros-mapa { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .75rem; }
    .numeros-mapa div { border: 1px solid #e3e6ea; border-radius: .5rem; padding: .5rem .75rem; }
    .numeros-mapa b { display: block; font-size: 1.15rem; font-variant-numeric: tabular-nums; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1>Mapa de carga <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_mapa"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="view" data-id="<?= esc($id ?? '') ?>" <?= bloqueio_permissao('356.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('356.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('356.06', 'data-aviso-entregar') ?> <?= bloqueio_permissao('356.06', 'data-aviso-aguardar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-xl-7">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Mapa</h2></div>
                    <div class="card-body pb-1"><dl class="row dados-mapa mb-0" id="dados_mapa"></dl></div>
                </div>
            </div>
            <div class="col-12 col-xl-5">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Resumo</h2></div>
                    <div class="card-body"><div class="numeros-mapa" id="numeros_mapa"></div><p class="ajuda mb-0 mt-3" id="ajuda_situacao"></p></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Pedidos na ordem de entrega</h2></div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0" id="tabela_pedidos">
                        <thead><tr><th>Seq.</th><th>Empresa</th><th>Pedido</th><th>Cadastro</th><th>Cliente</th><th>Situação</th><th class="text-right">Peso (kg)</th><th class="text-right">Volume</th><th class="text-right">Total</th></tr></thead>
                        <tbody id="lista_pedidos"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('general/load_maps') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mapa"></div>
            </div>
            <button type="button" class="btn btn-outline-primary" id="btn_imprimir"><i class="fas fa-print mr-1"></i> Imprimir</button>
            <a <?= bloqueio_permissao('356.03') ?> href="<?= base_url('general/load_maps/edit/' . ($id ?? '')) ?>" class="btn btn-primary d-none" id="btn_alterar"><i class="fas fa-pen mr-1"></i> Alterar</a>
        </div>
    </div>
</div>

<!-- Visualizar/imprimir (Detalhado com TFrmOpcoesImpressaoExpedicao, ou Simples) -->
<div class="modal fade" id="modal_imprimir" tabindex="-1" role="dialog" aria-labelledby="titulo_imprimir" aria-hidden="true">
    <div class="modal-dialog" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_imprimir">Imprimir o mapa de carga</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-group">
                    <label for="imp_modelo">Modelo</label>
                    <select id="imp_modelo" class="form-control">
                        <option value="detalhado">Detalhado (peso, volume e subtotal por empresa)</option>
                        <option value="simples">Simples (peso, valor e a lista dos pedidos)</option>
                    </select>
                </div>
                <div id="grupo_opcoes_detalhado">
                    <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_endereco_cliente"><label class="custom-control-label" for="imp_endereco_cliente">Endereço do cliente</label></div>
                    <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="imp_endereco_transportadora"><label class="custom-control-label" for="imp_endereco_transportadora">Endereço da transportadora</label></div>
                    <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="imp_ordenar_sequencia"><label class="custom-control-label" for="imp_ordenar_sequencia">Na ordem de entrega (sequência)</label></div>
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
