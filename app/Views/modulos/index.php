<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <meta name="description" content="">
    <meta name="author" content="">
    <link rel="icon" href="../../xkey-05.png">

    <title>Lista de Módulos</title>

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
    <script>
        (function(h, o, t, j, a, r) {
            h.hj = h.hj || function() {
                (h.hj.q = h.hj.q || []).push(arguments)
            };
            h._hjSettings = {
                hjid: 1070954,
                hjsv: 6
            };
            a = o.getElementsByTagName('head')[0];
            r = o.createElement('script');
            r.async = 1;
            r.src = t + h._hjSettings.hjid + j + h._hjSettings.hjsv;
            a.appendChild(r);
        })(window, document, 'https://static.hotjar.com/c/hotjar-', '.js?sv=');
    </script>
    <!-- Global site tag (gtag.js) - Google Analytics -->

    <script>
        window.dataLayer = window.dataLayer || [];

        function gtag() {
            dataLayer.push(arguments);
        }
        gtag('js', new Date());
        gtag('config', 'UA-37564768-1');

        //if(localStorage.getItem("x-access-token") == null){
            localStorage.setItem("x-access-token","<?=session()->get('token')?>")
        //}
    </script>

</head>
    
<body id="kt_body" class="header-fixed header-mobile-fixed aside-enabled aside-fixed aside-minimize-hoverable page-loading">
            
    <div class="d-flex flex-column flex-lg-row flex-column-fluid page login-2">

            <!-- sidebar left start -->
            <div class="justify-content-between py-9 px-7 py-lg-13 px-lg-15 align-items-center d-flex">
                
                <div class="bg-dark-aside py-10 px-4 w-100 h-100 d-flex justify-content-center align-items-center">
                    <ul class="nav flex-column text-center">
                        <li class="nav-item">
                            <a class="nav-link"  title="Suporte Ténico" aria-label="Suporte Ténico" target="_blank" href="https://api.whatsapp.com/send?phone=554431234653"><img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" href="/"><img src="/login2/images/icons/iconDownload.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" aria-label="Sair/Log off" title="Sair/Log off" href="<?= base_url('auth/logout') ?>"><img src="/login2/images/icons/iconRefresh.png" class="img-responsive max-w-30px"></a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" href="/"><img src="/login2/images/icons/iconUser.png" class="img-responsive max-w-30px"></a>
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

            <!-- Center Div Modules  Start -->
            <div class="content order-1 order-lg-2 d-flex flex-column w-100 pb-10 px-15 pt-15 my-10" id="kt_wrapper">
                
                <a href="#" class="mt-20 mt-lg-0">
                        <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
                </a>

                <div id="kt_content" class="d-flex flex-column flex-column-fluid">

                    <div class="row">
                        <div class="list-group col-xl-4 col-lg-6">
                            <a href="/modulos/1" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-branco.png');">
                                <img src="/login2/images/icons/icone1-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Venda e Faturamento
                            </a> 

                            <a href="/modulos/2" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-branco.png');">
                                <img src="/login2/images/icons/icone2-50x50-branco.png" class="max-w-30px mx-5" alt="Compra e Estoque">Compra e Estoque
                            </a>  

                            <a href="/modulos/3" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-branco.png');">
                                <img src="/login2/images/icons/icone3-50x50-branco.png" class="max-w-30px mx-5" alt="Financeiro">Financeiro
                            </a>
                                                                                       
                            <a href="/modulos/4" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-branco.png');">
                                <img src="/login2/images/icons/icone4-50x50-branco.png" class="max-w-30px mx-5" alt="Contábil e Escrita">Contábil e Escrita 
                            </a>
                        </div>

                        <div class="list-group col-xl-4 col-lg-6">
                            <a href="/modulos/5" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-branco.png');">
                                <img src="/login2/images/icons/icone6-50x50-branco.png" class="max-w-30px mx-5" alt="Pedagogia">Pedagogia
                            </a>

                            <a href="/modulos/6" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-branco.png');">
                                <img src="/login2/images/icons/icone7-50x50-branco.png" class="max-w-30px mx-5" alt="CRM e BI">CRM e BI
                            </a>
                                                                                
                            <a href="/modulos/7" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-branco.png');">
                                <img src="/login2/images/icons/icone8-50x50-branco.png" class="max-w-30px mx-5" alt="Gerenciamento de Projeto">Gerenciamento de Projeto
                            </a>

                            <a href="/modulos/8" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-branco.png');">
                                <img src="/login2/images/icons/icone9-50x50-branco.png" class="max-w-30px mx-5" alt="Imobiliária">Imobiliária
                            </a>
                        </div>

                        <div class="list-group col-xl-4 col-lg-6">
                            
                            <a href="/modulos/9" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-branco.png');">
                                <img src="/login2/images/icons/icone5-50x50-branco.png" class="max-w-30px mx-5" alt="PPCP">PPCP
                            </a>
                                                                              
                            <a href="/modulos/10" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-branco.png');">
                                <img src="/login2/images/icons/icone10-50x50-branco.png" class="max-w-30px mx-5" alt="Editora">Editora
                            </a>
                                                                               
                            <a href="/modulos/11" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-branco.png');">
                                <img src="/login2/images/icons/icone11-50x50-branco.png" class="max-w-30px mx-5" alt="Parâmetros e Configurações">Parâmetros e Configurações
                            </a>
                        </div>
                    </div>
                </div>
                <div class="footer footer-fixed">
                    <div class="row">
                        <div class="col-lg-3">
                            <b>Usuário:</b> <a href="<?= base_url('users/profile') ?>"><?= @session()->get('user_data')['nome'] ?></a>
                        </div>
                        <div class="col-lg-3">
                            <!-- <b>IP:</b> 192.168.100.241
                            &nbsp;
                            <b>|</b>
                            &nbsp; -->
                            <!-- <b>Licenciado para:</b> <p href="<?= base_url('param/companies/views/2') ?>"><?= @session()->get('nome_fantasia')['nome_fantasia'] ?></p> -->
                        </div>
                        <div class="col-lg-3"><!-- <b>Ambiente: </b> Homologação --> 
                        </div>
                        <div class="col-lg-3 text-end">
                            <b>Suporte:</b> (44) 3026-0038
                        </div>
                    </div>
                </div>
            </div>
            <!-- Center Div Modules  End -->       
            <div class="modal fade" id="modal-tema" data-backdrop="static" tabindex="-1" role="dialog" aria-labelledby="staticBackdrop" aria-hidden="true">
            <div class="modal-dialog modal-sm" role="document">
                <form method="get" action="/usuarios/setTema">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">TEMA</h5>
                            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                                x
                            </button>
                        </div>
                        <div class="modal-body">
                            <div class="row">
                                <div class="form-group validated col-sm-12 col-lg-12 col-12">
                                    <label class="col-form-label" id="">Tema</label>
                                    <select class="form-control custom-select" name="tema">
                                        <option @if($tema == 1) selected @endif value="1">Claro</option>
                                        <option @if($tema == 2) selected @endif value="2">Escuro</option>
                                    </select>
                                </div>
                            </div>

                        </div>
                        <div class="modal-footer">
                            <button style="width: 100%" id="btn-cpf" type="submit" class="btn btn-success font-weight-bold spinner-white spinner-right">SALVAR</button>
                        </div>
                    </div>
                </form>
            </div>
        </div>

    </div>

    <script>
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