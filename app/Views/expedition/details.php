<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
    <div class="content-header">
        <div class="container-fluid">
            <div class="row mb-2">
                <div class="col-sm-6">
                    <h1 class="m-0">Expedições</h1>
                </div><!-- /.col -->
                <div class="col-sm-6">
                    <ol class="breadcrumb float-sm-right">
                        <li class="breadcrumb-item"><a href="#">Home</a></li>
                        <li class="breadcrumb-item">Expedições</li>
                        <li class="breadcrumb-item active">Detalhes</li>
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
                            <div class="row">
                                <div class="col-sm-4">
                                    <label>Código:&nbsp;</label>
                                    <?=$expedicao->codigo?>
                                </div>
                                <div class="col-sm-4">
                                    <label>Data de cadastro:&nbsp;</label>
                                    <?=$expedicao->data_cadastro?>
                                </div>
                                <div class="col-sm-4">
                                    <label>Total:&nbsp;</label>
                                    R$ <?=$total?>
                                </div>
                            </div>
                        </div>
                        <div class="card-body">
                            <input type="hidden" id="endereco_origem" value="<?=$expedicao->origem?>">

                            <table class="table table-sm table-bordered table-striped">
                                <thead>
                                    <tr>
                                        <th>Número</th>
                                        <th>Endereço</th>
                                        <th>Total</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php foreach($expedicao->notas as $nota){ ?>
                                    <tr>
                                        <td><?=$nota->numero_nf?></td>
                                        <td class="notasEndereco"><?=
                                        str_replace(', , ',', ',implode(', ',[
                                            $nota->endereco,
                                            $nota->numero,
                                            $nota->complemento,
                                            $nota->bairro,
                                            $nota->cidade,
                                            $nota->estado,
                                            $nota->cep
                                        ]))
                                        ?></td>
                                        <td><?=str_replace('.',',',$nota->total_nf)?></td>
                                        <td class="notasEntregue">
                                            <?php if($nota->codRastreamento == null || $nota->codRastreamento->data_entrega == '1899-12-30'){ ?>
                                                <button id="btnFinalizarNF_<?=$nota->codigo?>" class="btn btn-sm btn-light btnFinalizarNF">Finalizar entrega</button>
                                            <?php }else{ ?>
                                                Entregue
                                            <?php } ?>
                                        </td>
                                    </tr>
                                    <?php } ?>
                                </tbody>
                            </table>

                            <button id="btnViewGoogleMaps" class="btn btn-lg btn-primary mt-4">Vusualizar no Google Maps</button>
                            <!-- <div id="map" style="width:100%;height:100%;border:1px solid #000"></div> -->
                        </div>
                        <!-- /.card-body -->
                    </div>
                    <!-- /.card -->
                </div>
                <!-- /.col -->
            </div>
            <!-- /.row -->
        </div>
        <!-- /.container-fluid -->
    </div>
    <!-- /.container -->

    <script type="module" src='/dist/js/pages/expedition_details.js'></script>

    <!-- <script src="https://polyfill.io/v3/polyfill.min.js?features=default"></script>
    <script
      src="https://maps.googleapis.com/maps/api/js?key=AIzaSyB41DRUbKWJHPxaFjMAwdrzWzbVKartNGg&callback=initMap&v=weekly"
      defer
    ></script> -->
<?= $this->endSection() ?>