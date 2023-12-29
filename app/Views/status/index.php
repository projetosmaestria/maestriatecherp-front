<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<style>
    th, td {
        min-width: max-content;
        min-height: 20px;
    }
    tr td {
        padding-top: 0 !important;
    }
    /* .text-shadow {
        text-shadow: 1px 0 #000, -1px 0 #000, 0 1px #000, 0 -1px #000,
               0px 0px #000, -0px -0px #000, 0px -0px #000, -0px 0px #000;
    } */
    .table_limit {
        width: 100%;
        overflow-x: scroll;
        transform: rotateX(180deg);
    }
    .table_limit table {
        transform: rotateX(180deg);
    }
    .card_os {
        border: 1px solid #aaa;
        border-radius: 5px;
        padding: 5px 15px;
        margin-bottom: 10px;
        box-shadow: 0 0 5px #888;
        min-width: 100px;
        max-width: 250px;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Status</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Status</li>
                    <li class="breadcrumb-item active">Listar Status</li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
    <?= !empty(session()->getFlashdata('msg')) ? session()->getFlashdata('msg') : '' ?>
        <div class="row">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <div class="mb-7">
                            <div class="d-flex align-items-center justify-content-between flex-wrap">
                                <div class="d-flex align-items-center buttons-grade">
                                    <button type="button" class="btn btn-default mr-2" data-toggle="modal" data-target="#modalFiltroList">
                                        <i class="fas fa-filter"></i> Filtro (F8)
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <!-- /.card-header -->
                    <div class="card-body">
                        <div class="table_limit">
                            <table class="table table-bordered">
                                <thead>
                                    <tr>
                                        <th>Padrão</th>
                                        <?php foreach($lista_status->data as $status){ ?>
                                            <th>
                                                <input type="hidden" class="inputIdStatus" value="<?=$status->codigo?>">
                                                <?=$status->descricao?>
                                            </th>
                                        <?php } ?>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td id='td_0' class="col_status">
                                            <p style="margin: 0 -10px 15px -10px;">&nbsp;</p>
                                            <div id='st_0'></div>
                                            <?php /*
                                            foreach($pedidos as $pedido){ 
                                                if($pedido->status == 0){
                                                ?>
                                                <div id='os_<?=$pedido->codigo?>' class="card_os">
                                                    <b>OS:</b> <?=$pedido->codigo?><br>
                                                    <b>Cliente:</b> <?=$pedido->cliente->nome?><br>
                                                    <b>Cadastro:</b> <?=date('d/m/Y', strtotime($pedido->data_cadastro))?>
                                                </div>
                                            <?php }}*/ ?>
                                        </td>

                                        <?php foreach($lista_status->data as $status){ ?>
                                            <td id='td_<?=$status->codigo?>' class="col_status">
                                                <p style="background: #<?=str_pad(dechex($status->cor),6,'0', STR_PAD_LEFT)?>; margin: 0 -10px 15px -10px;">&nbsp;</p>
                                                <div id='st_<?=$status->codigo?>'></div>
                                                <?php /*
                                                foreach($pedidos as $pedido){ 
                                                    if($pedido->status == $status->codigo){
                                                    ?>
                                                    <div id='os_<?=$pedido->codigo?>' class="card_os">
                                                        <b>OS:</b> <?=$pedido->codigo?><br>
                                                        <b>Cliente:</b> <?=$pedido->cliente->nome?><br>
                                                        <b>Cadastro:</b> <?=date('d/m/Y', strtotime($pedido->data_cadastro))?>
                                                    </div>
                                                <?php }}*/ ?>
                                            </td>
                                        <?php } ?>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal-->
<div class="modal fade" id="modalFiltroList" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
    <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="exampleModalLabel">Filtro</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <i aria-hidden="true" class="ki ki-close"></i>
                </button>
            </div>
            <div class="modal-body" style="height: 300px;">
                <div class="row">
                    <div class="col-xl-12">
                        <div class="kt-section kt-section--first">
                        <div class="kt-section__body">
                            
                            <div class="row">
                                <div class="form-group validated col-sm-12 col-lg-12">
                                    <label class="col-form-label">Buscar</label>
                                    <div class="">
                                    <input type="text" class="form-control" id="qtxt" name="qtxt" value="">
                                    </div>
                                </div>
                            </div>

                            <div class="row">
                                <div class="form-group validated col-sm-12 col-lg-12">
                                    <label class="col-form-label">Situação</label>
                                    <div class="">
                                    <select id="situacao" name="situacao" class="form-control select2" multiple="multiple">
                                        <?php foreach($situacoes as $key_sit => $value_sit): ?>
                                        <option value="<?= $key_sit ?>" 
                                            <?php if($key_sit != "BM" && $key_sit != "CA" && $key_sit != "RE" && $key_sit != "FI"): ?>
                                            selected
                                            <?php endif ?>
                                            ><?= $value_sit ?></option>
                                        <?php endforeach; ?>
                                    </select>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="row">
                                <div class="form-group col-sm-12 col-lg-6">
                                    <label class="col-form-label">Data Inicial</label>
                                    <div class="">
                                    <div class="input-group">
                                        <div class="input-group-prepend">
                                        <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                        </div>
                                        <input type="date" id="data_inicial" name="data_inicial" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                    </div>
                                    </div>
                                </div>

                                <div class="form-group col-sm-12 col-lg-6">
                                    <label class="col-form-label">Data Final</label>
                                    <div class="">
                                    <div class="input-group">
                                        <div class="input-group-prepend">
                                        <span class="input-group-text"><i class="far fa-calendar-alt"></i></span>
                                        </div>
                                        <input type="date" id="data_final" name="data_final" class="form-control" data-inputmask-alias="datetime" data-inputmask-inputformat="dd/mm/yyyy" data-mask>
                                    </div>
                                    </div>
                                </div>
                            </div>
                            
                        </div>

                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnLimparBusca" class="btn btn-light-primary font-weight-bold" data-dismiss="modal">Limpar</button>
                <button type="button" id="btnBuscar" class="btn btn-primary font-weight-bold" data-dismiss="modal">Buscar</button>
            </div>
        </div>
    </div>
</div>

<script> 
function drag(ev) {
    ev.dataTransfer.setData("elem_id", ev.target.id);
}
</script>
<script src='/dist/js/pages/status.js' type='module'></script>
<?= $this->endSection() ?>