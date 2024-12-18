<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="../../xkey-05.png">

    <title>Login</title>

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

    <div class="d-flex flex-column flex-root justify-content-center">

        <div class="login login-2 login-signin-on d-flex flex-column flex-lg-row flex-column-fluid" id="kt_login">
            
            <!-- sidebar left start -->
            <div class="justify-content-between py-9 px-7 py-lg-13 px-lg-15 align-items-center d-flex">
                
                <div class="bg-dark-aside py-10 px-4 w-100 h-100 d-flex justify-content-center align-items-center">
                    <ul class="nav flex-column text-center">
                        <li class="nav-item">
                            <a class="nav-link active" aria-label="Home" title="Home" href="/"><img src="/login2/images/icons/iconHome.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link"  title="Suporte Ténico" aria-label="Suporte Ténico" target="_blank" href="https://api.whatsapp.com/send?phone=554431234653"><img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link restrito" aria-label="Solicitar acesso restrito" title="Solicitar acesso restrito" href="javascript:void(0)" onclick="ChangeAdmin()"><img src="/login2/images/icons/iconUnlock.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item my-10 l-none" aria-label="Data atual" title="Data atual">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo date("d") ?></h3>
                            <hr class="m-0 border-white">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo strtoupper(date("M")) ?></h3>
                            <hr class="m-0 border-white">
                            <h2 class="m-0 text-white font-size-h2 font-size-h2-lg font-weight-boldest" style="cursor: default !important;"><?php echo date("Y") ?></h2>
                        </li>
                        <li class="nav-item l-none">
                            <a class="nav-link" target="_blank" title="Ajuda/Wiki" arial-label="Ajuda/Wiki" href="https://www.xkeysti.com.br/wiki/" ><img src="/login2/images/icons/iconInfo.png" class="img-responsive max-w-30px"></a>
                        </li>
                    </ul>
                </div>

            </div>
            <!-- sidebar left start -->

            <div class="content order-1 order-lg-2 d-flex flex-column w-100 py-20 px-15 justify-content-center align-items-left">
                
                <!-- logo start -->
                <a href="#" class="pt-2">
                    <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
                </a>
                <!-- logo end -->

                <!-- login body start -->
                <div class="d-flex flex-column-fluid flex-column">

                    <div class="login-form login-signin py-11">

                        <form action="<?= base_url('auth/check') ?>" method="post">
                            <?= csrf_field() ?>
			                <input type="hidden" id="modo" name="modo" value="">
			                <input type="hidden" id="mobile" name="mobile">

                            <div class="pb-8">
                                <h2 id="headForm" class="text-dark font-size-h2 font-size-h1-lg font-weight-boldest">Seja bem vindo</h2>
                                <p class="text-dark font-size-base">Informe seus dados de acesso para efetuar login</p>
                            </div>
                            
                            <?php if(!empty(session()->getFlashdata('error'))) : ?>
                                <div class="alert alert-danger alert-dismissible form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button><?= session()->getFlashdata('error') ?></div>
                            <?php endif; ?>


                            <input type="hidden" value="{{session('uri')}}" name="uri">
                                <div class="form-group">
                                    <input type="text" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50 <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" id="login" name="login" placeholder="Usuário">
                                    <div class="invalid-feedback">
                                        <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "login") : '' ?>
                                    </div>
                                </div>
                                <div class="form-group">
                                    <input type="password" name="password" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50 <?php if(!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" placeholder="Senha">
                                    <div class="invalid-feedback">
                                        <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "password") : '' ?>
                                    </div>
                                </div>
                            <label class="checkbox checkbox-inline checkbox-primary">
                                <input type="checkbox" id="remember" name="remember" class="form-check-input" <?php if(old('remember')) : ?> checked <?php endif ?>>
                                <span></span> 
                                <b style="margin-left: 3px;">Lembrar-me</b>
                            </label> 

                            <div class="text-center pt-2">
                                <button type="submit" class="btn btn-dark btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Entrar</button>
                            </div>

                            <!-- <a class="btn btn-outline-success btn-block w-lg-50" href="/cadastro"> 
                                <i class="la la-check"></i>
                                Quero cadastrar minha empresa
                            </a>-->

                            <div class="text-center pt-2">
                                
                            </div>

                        </form>    

                    </div>    

                    <form class="form" method="post" action="/recuperarSenha">
                        <button id="btn-esqueci" type="button" class="btn btn-outline-danger btn-block w-lg-50">
                            <i class="la la-refresh"></i>
                            Esqueci minha senha
                        </button>

                        <div id="div-senha" class="animate__animated animate__backInDown" style="display: none">
                            <div class="form-group">
                                <input name="email" class="form-control form-control-solid h-auto py-7 px-12 rounded-lg w-lg-50" type="email" autocomplete="off" placeholder="E-mail" />
                            </div>

                            <div class="text-center pt-2">
                                <button id="kt_login_signin_submit" class="btn btn-dark btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Enviar</button>
                            </div>
                        </div>
                    </form>
                    <div class="login-form login-forgot pt-11">
                        <p class="text-dark font-size-base">Av. Carneiro Leão, 294 - Sala 302 - Zona 01 | Tel. (44) 3026-0038 | Maringá/PR | CEP: 87014-010</p>
                        <h5 class="text-dark font-size-h5 font-weight-bold">www.xkeysti.com.br | contato@xkeysti.com.br | Skype: contatoxkey</h5>
                    </div>
                </div>    
                <!-- login body end -->

            </div> 

        </div>       

    </div>    

    <script>
        function ChangeAdmin() {
            const imgElement = document.querySelector('.restrito img');

            if (document.getElementById('modo').value === '') {
                document.getElementById('modo').value = 'admin';
                document.getElementById('headForm').innerText = 'Acesso restrito';
                document.getElementById('headForm').style = "color: #c00 !important;";
                document.getElementById('login').setAttribute('placeholder', 'E-mail');
                
            
                imgElement.setAttribute('src', '/login2/images/icons/iconLock.png');
            } else {
                document.getElementById('modo').value = '';
                document.getElementById('headForm').innerText = 'Seja bem vindo';
                document.getElementById('headForm').removeAttribute('style');
                document.getElementById('login').setAttribute('placeholder', 'Usuário');
                
                imgElement.setAttribute('src', '/login2/images/icons/iconUnlock.png');
            }
        }


        function WindowSize(){
            if(window.innerWidth < 990)
            {
                let navItens = document.getElementsByClassName('l-none')
                for(let i = 0; i < navItens.length; i++){ navItens[i].style = "display:none" }
                
                document.getElementsByClassName('nav')[0].style = "display: ruby"
                document.getElementsByClassName('bg-dark-aside')[0].style = "padding: 0 !important"

                if(document.getElementById('mobile')) document.getElementById('mobile').value = 'mobile'
            }
            else
            {
                let navItens = document.getElementsByClassName('l-none')
                for(let i = 0; i < navItens.length; i++){ navItens[i].removeAttribute('style') }
                
                document.getElementsByClassName('nav')[0].removeAttribute('style')
                document.getElementsByClassName('bg-dark-aside')[0].removeAttribute('style')

                if(document.getElementById('mobile')) document.getElementById('mobile').value = ''
            }
        }

        document.addEventListener('DOMContentLoaded', ()=>{
            WindowSize()
        })
        window.addEventListener('resize', function(event) {
            WindowSize()
        }, true);
    </script>
</body>
</html>