<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>O que o Ranqueamento de Vendas e o Ranqueamento em Tempo Real somam e como mostram os valores.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-de-ranque-de-vendas', 'esta tela') ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <p class="text-muted" id="parametros_status">Carregando…</p>
        <form id="form-parametros" novalidate onsubmit="return false" class="d-none">
            <p class="ajuda mt-0">Valem para todas as empresas, no Maestria ERP e no SAX desktop. São os mesmos do assunto “Vendas: ranqueamento de vendas” em <a href="<?= base_url('param/parameters') ?>">Parâmetros do sistema</a>.</p>
            <div id="assuntos"></div>
            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btn_desfazer"><i class="fas fa-undo mr-1"></i> Desfazer</button>
                <button type="button" class="btn btn-primary" id="btn_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
