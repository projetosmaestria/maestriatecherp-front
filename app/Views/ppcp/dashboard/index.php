<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<!-- Cabecalho do Dashboard -->
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Tela Inicial</h1>
            </div>
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="<?= base_url('modulos') ?>">Módulos</a></li>
                    <li class="breadcrumb-item active">Tela Inicial</li>
                </ol>
            </div>
        </div>
    </div>
</div>

<!-- Conteudo principal vazio conforme solicitado -->
<div class="content">
    <div class="container-fluid">
    </div>
</div>
<?= $this->endSection() ?>
