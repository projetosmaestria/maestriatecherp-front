<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    .filter-bar-mobile {
        background-color: white;
        border-radius: 10px;
        padding: 15px;
        margin-bottom: 20px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    #chkConsiderarImpostos:checked ~ .custom-control-label::before,
    #chkConsiderarFrete:checked ~ .custom-control-label::before {
        background-color: #516480;
        border-color: #516480;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Dashboard Vendedores</h1>
            </div>
        </div>
    </div>
</div>

<div class="content">
    <div class="container-fluid">
        <div class="filter-bar-mobile">
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="chkConsiderarImpostos" checked>
                <label class="custom-control-label font-weight-bold text-dark" for="chkConsiderarImpostos">Considerar impostos</label>
            </div>
            <div class="custom-control custom-checkbox mb-3">
                <input type="checkbox" class="custom-control-input" id="chkConsiderarFrete" checked>
                <label class="custom-control-label font-weight-bold text-dark" for="chkConsiderarFrete">Considerar frete</label>
            </div>
        </div>
        <p class="text-muted">Acessar pelo computador para ver os filtros completos.</p>
    </div>
</div>
<?= $this->endSection() ?>
