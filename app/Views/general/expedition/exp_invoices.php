<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Notas da Expedição</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Expedição</li>
                    <li class="breadcrumb-item active">Notas da Expedição</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">

                <form method="post" enctype="multipart/form-data">
                    <input type="hidden" name="id" id="id" value="<?= $id ?>">

                    <!-- Cards das Notas Fiscais - um abaixo do outro -->
                    <div class="row">
                        <div class="col-md-12" id="notas-container">
                            <!-- As notas serão carregadas aqui via JavaScript -->
                        </div>
                    </div>
                </form>
                <div class="row">
                    <div class="col-12">
                        <div class="card-footer">
                            <a href="/general/expedition" class="btn btn-default">Voltar</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->

<?= $this->endSection() ?>

<?= $this->section('scripts') ?>
<script src="<?= base_url('assets/js/vendas/exp_invoices.js') ?>?v=1.0.1"></script>
<?= $this->endSection() ?>