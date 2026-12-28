<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<style>
    .situacao-exp { display: inline-block; padding: .2rem .65rem; border-radius: 1rem; font-size: .85rem; font-weight: 600; }
    .situacao-A { background: #e6f4ea; color: #1e7b34; }
    .situacao-E { background: #eceff3; color: #4b5563; }
    .dados-exp dt { font-weight: 500; color: #6c757d; font-size: .85rem; }
    .dados-exp dd { margin-bottom: .6rem; }
    #tabela_notas td { vertical-align: middle; }
    .numeros-exp { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .75rem; }
    .numeros-exp div { border: 1px solid #e3e6ea; border-radius: .5rem; padding: .5rem .75rem; }
    .numeros-exp b { display: block; font-size: 1.15rem; font-variant-numeric: tabular-nums; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1>Expedição <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_expedicao"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="view" data-id="<?= esc($id ?? '') ?>" <?= bloqueio_permissao('356.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('356.04', 'data-aviso-excluir') ?>
    <?= bloqueio_permissao('356.06', 'data-aviso-entregar') ?> <?= bloqueio_permissao('356.06', 'data-aviso-aguardar') ?> <?= bloqueio_permissao('356.05', 'data-aviso-canhotos') ?> <?= bloqueio_permissao('033.20', 'data-aviso-recuperar-xml') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-xl-7">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Expedição</h2></div>
                    <div class="card-body pb-1"><dl class="row dados-exp mb-0" id="dados_expedicao"></dl></div>
                </div>
            </div>
            <div class="col-12 col-xl-5">
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Resumo</h2></div>
                    <div class="card-body"><div class="numeros-exp" id="numeros_expedicao"></div><p class="ajuda mb-0 mt-3" id="ajuda_situacao"></p></div>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Notas na ordem de entrega</h2></div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0" id="tabela_notas">
                        <thead><tr><th>Seq.</th><th>Empresa</th><th>Nota</th><th>Emissão</th><th>Pedido</th><th>Cliente</th><th>Situação da NF-e</th><th>Expedição</th><th class="text-right">Peso (kg)</th><th class="text-right">Total</th></tr></thead>
                        <tbody id="lista_notas"></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('general/expeditions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_expedicao"></div>
            </div>
            <button type="button" class="btn btn-outline-primary" id="btn_imprimir"><i class="fas fa-print mr-1"></i> Romaneio</button>
            <a <?= bloqueio_permissao('356.03') ?> href="<?= base_url('general/expeditions/edit/' . ($id ?? '')) ?>" class="btn btn-primary d-none" id="btn_alterar"><i class="fas fa-pen mr-1"></i> Alterar</a>
        </div>
    </div>
</div>

<?= $this->include('general/expeditions/modal_entrega') ?>
<?= $this->endSection() ?>
