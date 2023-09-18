<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="../../xkey-05.png">

    <title>Buscar OS</title>

    <!-- new sax start sidebar-->

    <!--begin::Fonts -->
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:300,400,500,600,700|Roboto:300,400,500,600,700">
    <link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/4.3.1/css/bootstrap.min.css" integrity="sha384-ggOyR0iXCbMQv3Xipma34MD+dH/1fQ784/j6cY/iJTQUOhcWr7x9JvoRxT2MZw1T" crossorigin="anonymous">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:300,400,500,600,700|Roboto:300,400,500,600,700">
    <link rel="stylesheet" href="../../plugins/fontawesome-free/css/all.min.css">
    <link rel="stylesheet" href="../../plugins/icheck-bootstrap/icheck-bootstrap.min.css">
    <link rel="stylesheet" href="../../dist/css/adminlte.min.css">
    <link rel="stylesheet" href="../../dist/css/styles.css">

    <link href="/dist/css/fullcalendar.bundle.css" rel="stylesheet" type="text/css" />
    <!-- <link href="/metronic/css/uppy.bundle.css" rel="stylesheet" type="text/css" /> -->
    <link href="/dist/css/wizard.css" rel="stylesheet" type="text/css" />

    <link href="/css/style.css" rel="stylesheet" type="text/css" />

    <!--end::Page Vendors Styles -->


    <!--begin::Global Theme Styles(used by all pages) -->
    <link href="/dist/css/plugins.bundle.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/prismjs.bundle.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/style.bundle.css" rel="stylesheet" type="text/css" />

    <link href="/dist/css/pricing.css" rel="stylesheet" type="text/css" />
    <!--end::Global Theme Styles -->

    <!--begin::Layout Skins(used by all pages) -->

    <link href="/dist/css/light.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/light-menu.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/dark-brand.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/dark-aside.css" rel="stylesheet" type="text/css" />

    <link rel="stylesheet" href="https://maxst.icons8.com/vue-static/landings/line-awesome/line-awesome/1.3.0/css/line-awesome.min.css">

    <link rel="stylesheet" type="text/css" href="https://stackpath.bootstrapcdn.com/font-awesome/4.7.0/css/font-awesome.min.css">

    <link
    rel="stylesheet"
    href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"
    />

    <!-- new sax end sidebar-->
    
    <?= $this->renderSection('pageStyles') ?>
</head>
    
<body id="kt_body" class="header-fixed header-mobile-fixed aside-enabled aside-fixed aside-minimize-hoverable page-loading">

    <div class="d-flex flex-column flex-root">

        <div class="login login-2 login-signin-on d-flex flex-column flex-lg-row flex-column-fluid" id="kt_login">
            
            <!-- sidebar left start --
            <div class="justify-content-between py-9 px-7 py-lg-13 px-lg-15 d-none d-lg-block">
                
                <div class="bg-dark-aside py-10 px-4 w-100 h-100">
                    <ul class="nav flex-column text-center">
                        <li class="nav-item">
                            <a class="nav-link active" href="/"><img src="/login2/images/icons/iconHome.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link"  target="_blank" href="https://api.whatsapp.com/send?phone=554431234653"><img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" href="javascript:void(0)" onclick="ChangeAdmin()"><img src="/login2/images/icons/iconLock.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item my-10">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light"><?php echo date("d") ?></h3>
                            <hr class="m-0 border-white">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light"><?php echo strtoupper(date("M")) ?></h3>
                            <hr class="m-0 border-white">
                            <h2 class="m-0 text-white font-size-h2 font-size-h2-lg font-weight-boldest"><?php echo date("Y") ?></h2>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link"><img src="/login2/images/icons/iconInfo.png" class="img-responsive max-w-30px"></a>
                        </li>
                    </ul>
                </div>

            </div>
            -- sidebar left start -->

            <div class="content order-1 order-lg-2 d-flex flex-column w-100 pb-0 px-15">
                
                <!-- logo start -->
                <a href="#" class="pt-2">
                    <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
                </a>
                <!-- logo end -->

                <!-- login body start -->
                <div class="d-flex flex-column-fluid flex-column">

                    <div class="login-form login-signin py-11">

                        <form action="<?= base_url('sales/check') ?>" method="post">
                            <?= csrf_field() ?>

                            <div class="pb-8">
                                <h2 id="headForm" class="text-dark font-size-h2 font-size-h1-lg font-weight-boldest">Seja bem vindo</h2>
                                <p class="text-dark font-size-base">Buscador de Ordens de Serviços</p>
                            </div>
                            
                            <?php if(!empty(session()->getFlashdata('error'))) : ?>
                                <div class="alert alert-danger alert-dismissible form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button><?= session()->getFlashdata('error') ?></div>
                            <?php endif; ?>


                            <input type="hidden" value="{{session('uri')}}" name="uri">
                            <div class="form-group">
                                <input type="number" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50 <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" id="id" name="id" placeholder="Código da O.S.">
                                <div class="invalid-feedback">
                                    <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "id") : '' ?>
                                </div>
                            </div>
                            <div class="form-group">
                                <input type="text" id="doc" name="doc" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50 <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" placeholder="CPF/CNPJ">
                                <div class="invalid-feedback">
                                    <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "doc") : '' ?>
                                </div>
                            </div>
                            
                            <div class="text-center pt-2">
                                <button type="submit" class="btn btn-dark btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Entrar</button>
                            </div>
                        </form>    
                    </div>    

                    <div class="login-form login-forgot pt-11">
                        <p class="text-dark font-size-base">Av. Carneiro Leão, 294 - Sala 302 - Zona 01 | Tel. (44) 3026-0038 | Maringá/PR | CEP: 87014-010</p>
                        <h5 class="text-dark font-size-h5 font-weight-bold">www.xkeysti.com.br | contato@xkeysti.com.br | Skype: contatoxkey</h5>
                    </div>
                </div>    
                <!-- login body end -->

            </div> 

        </div>       

    </div>    

    <script></script>
</body>
</html>