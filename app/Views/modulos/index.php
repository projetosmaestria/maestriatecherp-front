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
    </script>


    <script>
        if(localStorage.getItem("x-access-token") == null){
            localStorage.setItem("x-access-token","<?=session()->get('token')?>")
        }
    </script>


</head>
    
<body id="kt_body" class="header-fixed header-mobile-fixed aside-enabled aside-fixed aside-minimize-hoverable page-loading">

    <div id="kt_header_mobile" class="header-mobile align-items-center header-mobile-fixed">

        <a href="/modulos">
            <!-- <img width="100" alt="Logo" src="/../../imgs/slym.png" /> -->
            
            <img width="100" alt="Logo" src="../../imgs/xkey-03.png" />
            
            <img width="120" height="45" alt="Logo" src="/logos/{{$logo}}" />
            
        </a>
        <div class="d-flex align-items-center">
            <!--begin::Aside Mobile Toggle-->
            <button class="btn p-0 burger-icon burger-icon-left" id="kt_aside_mobile_toggle">
                <span></span>
            </button>

            <button class="btn p-0 burger-icon ml-4" id="kt_header_mobile_toggle">
                <span></span>
            </button>



            <button class="btn btn-hover-text-primary p-0 ml-2" id="kt_header_mobile_topbar_toggle">
                <span class="svg-icon svg-icon-xl">
                    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                        <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                            <polygon points="0 0 24 0 24 24 0 24" />
                            <path d="M12,11 C9.790861,11 8,9.209139 8,7 C8,4.790861 9.790861,3 12,3 C14.209139,3 16,4.790861 16,7 C16,9.209139 14.209139,11 12,11 Z" fill="#000000" fill-rule="nonzero" opacity="0.3" />
                            <path d="M3.00065168,20.1992055 C3.38825852,15.4265159 7.26191235,13 11.9833413,13 C16.7712164,13 20.7048837,15.2931929 20.9979143,20.2 C21.0095879,20.3954741 20.9979143,21 20.2466999,21 C16.541124,21 11.0347247,21 3.72750223,21 C3.47671215,21 2.97953825,20.45918 3.00065168,20.1992055 Z" fill="#000000" fill-rule="nonzero" />
                        </g>
                    </svg>
                </span>
            </button>
        </div>

    </div>

    <div class="d-flex flex-column flex-root" >

        <div id="kt_header" class="header px-7 px-lg-15">

            <div class="d-flex align-items-stretch justify-content-between">
                <div id="kt_header_menu_wrapper" class="header-menu-wrapper header-menu-wrapper-left">
                    <div id="kt_header_menu" class="header-menu header-menu-mobile  header-menu-layout-default ">
                        <ul class="menu-nav ">
                            <ul class="menu-nav">
                                <!-- <li class="menu-item menu-item-submenu menu-item-rel menu-item-active" data-menu-toggle="click" aria-haspopup="true">
                                    
                                    <a href="/pedidos" class="label label-xl label-inline label-light-primary">
                                        Pedidos Mesa/Comanda: <strong id="pedidos-aberto">x0</strong>
                                    </a>

                                </li> -->
                                <li class="menu-item menu-item-submenu menu-item-rel menu-item-active" data-menu-toggle="click" aria-haspopup="true">
                                    <a href="/configNF" class="label label-xl label-inline @if($tema == 1) label-light-success @else label-success @endif">
                                        Empresa: XKey
                                    </a>
                                </li>

                                <li class="menu-item menu-item-submenu menu-item-rel menu-item-active" data-menu-toggle="click" aria-haspopup="true">
                                    <a href="/configNF" class="label label-xl label-inline @if($tema == 1) label-light-info @else label-info @endif">
                                        Ambiente: Homologação
                                    </a>
                                </li>

                                
                                <!-- <li class="menu-item menu-item-submenu menu-item-rel menu-item-active" data-menu-toggle="click" aria-haspopup="true"> 
                                    <a href="/assinarContrato" class="label label-xl label-inline @if($tema == 1) label-light-danger @else label-danger @endif">
                                        <i class="la la-file-alt text-danger"></i>
                                        Assinar contrato
                                    </a>
                                </li>
                                

                                
                                <li class="menu-item menu-item-submenu menu-item-rel menu-item-active" data-menu-toggle="click" aria-haspopup="true">
                                    <a href="/payment" class="label label-xl label-inline @if($tema == 1) label-light-success @else label-success @endif">
                                        <i class="la la-money text-success"></i>
                                        Upgrade
                                    </a>
                                </li>-->
                                
                            </ul>

                        </ul>
                    </div>
                </div>
            </div>

            <div class="topbar">
                <div class="topbar-item">
                    <a class="btn btn-light-success" href="/frenteCaixa">
                        <i class="la la-barcode"></i>
                         PDV
                    </a>
                </div>

                <div class="dropdown">

                    <div class="topbar-item" data-toggle="dropdown" data-offset="10px,0px">
                        <div class="btn btn-icon btn-clean btn-dropdown btn-lg mr-1 pulse-dark">
                            <span class="svg-icon svg-icon-xl svg-icon-danger">
                                <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Code/Compiling.svg-->
                                <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                    <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                        <rect x="0" y="0" width="24" height="24"/>
                                        <path d="M11.6734943,8.3307728 L14.9993074,6.09979492 L14.1213255,5.22181303 C13.7308012,4.83128874 13.7308012,4.19812376 14.1213255,3.80759947 L15.535539,2.39338591 C15.9260633,2.00286161 16.5592283,2.00286161 16.9497526,2.39338591 L22.6066068,8.05024016 C22.9971311,8.44076445 22.9971311,9.07392943 22.6066068,9.46445372 L21.1923933,10.8786673 C20.801869,11.2691916 20.168704,11.2691916 19.7781797,10.8786673 L18.9002333,10.0007208 L16.6692373,13.3265608 C16.9264145,14.2523264 16.9984943,15.2320236 16.8664372,16.2092466 L16.4344698,19.4058049 C16.360509,19.9531149 15.8568695,20.3368403 15.3095595,20.2628795 C15.0925691,20.2335564 14.8912006,20.1338238 14.7363706,19.9789938 L5.02099894,10.2636221 C4.63047465,9.87309784 4.63047465,9.23993286 5.02099894,8.84940857 C5.17582897,8.69457854 5.37719743,8.59484594 5.59418783,8.56552292 L8.79074617,8.13355557 C9.76799113,8.00149544 10.7477104,8.0735815 11.6734943,8.3307728 Z" fill="#000000"/>
                                        <polygon fill="#000000" opacity="0.3" transform="translate(7.050253, 17.949747) rotate(-315.000000) translate(-7.050253, -17.949747) " points="5.55025253 13.9497475 5.55025253 19.6640332 7.05025253 21.9497475 8.55025253 19.6640332 8.55025253 13.9497475"/>
                                     </g>
                                </svg>
                                <!--end::Svg Icon-->
                            </span>
                            <span class="pulse-ring"></span>
                        </div>
                    </div>

                    <div class="dropdown-menu p-0 m-0 dropdown-menu-right dropdown-menu-anim-up dropdown-menu-lg">

                        <form>

                            <div class="d-flex flex-column pt-12 bgi-size-cover bgi-no-repeat rounded-top">

                            
                                <h4 class="d-flex flex-center rounded-top">
                                    <span class="text-white">Notificações</span>
                                    <span class="btn btn-text btn-success btn-sm font-weight-bold btn-font-md ml-2"> novas</span>
                                </h4>
                            
                            </div>

                            <div class="tab-content">

                                <div class="tab-pane active show p-8" id="topbar_notifications_notifications" role="tabpanel">
                                    
                                    <div class="scroll pr-7 mr-n7 ps" data-scroll="true" data-height="300" data-mobile-height="200" style="height: 300px; overflow: hidden;">
                                        
                                        <div class="d-flex align-items-center mb-6">
                                            
                                            <a href="{{$a['link']}}">
                                                
                                                <div class="symbol symbol-40 symbol-light-warning mr-5">
                                                    <span class="symbol-label">
                                                        <span class="svg-icon svg-icon-lg svg-icon-warning">
                                                            <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Communication/Write.svg-->
                                                            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                                                <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                                    <rect x="0" y="0" width="24" height="24"/>
                                                                    <path d="M22,13.9146471 L22,19 C22,20.1045695 21.1045695,21 20,21 L14,21 C14,19.8954305 13.1045695,19 12,19 C10.8954305,19 10,19.8954305 10,21 L4,21 C2.8954305,21 2,20.1045695 2,19 L2,7 L22,7 L22,11.0853529 C21.8436105,11.0300771 21.6753177,11 21.5,11 C20.6715729,11 20,11.6715729 20,12.5 C20,13.3284271 20.6715729,14 21.5,14 C21.6753177,14 21.8436105,13.9699229 22,13.9146471 Z M9,17 C11.209139,17 13,15.209139 13,13 C13,10.790861 11.209139,9 9,9 C6.790861,9 5,10.790861 5,13 C5,15.209139 6.790861,17 9,17 Z M18,18 C18.5522847,18 19,17.5522847 19,17 C19,16.4477153 18.5522847,16 18,16 C17.4477153,16 17,16.4477153 17,17 C17,17.5522847 17.4477153,18 18,18 Z M5,21 C5.55228475,21 6,20.5522847 6,20 C6,19.4477153 5.55228475,19 5,19 C4.44771525,19 4,19.4477153 4,20 C4,20.5522847 4.44771525,21 5,21 Z" fill="#000000"/>
                                                                    <path d="M19.5954729,5.83476152 L4.60883918,4.07162814 C4.23525261,4.02767678 3.86860536,4.19709197 3.65994764,4.51007855 L2,7 C15.3333333,7 22,7 22,7 C22,7 22,7 22,7 L22,7 C21.352294,6.35229396 20.5051936,5.94178748 19.5954729,5.83476152 Z" fill="#000000" opacity="0.3"/>
                                                                </g>
                                                            </svg>
                                                            <!--end::Svg Icon-->
                                                        </span>
                                                    </span>
                                                </div>

                                                <div class="symbol symbol-40 symbol-light-danger mr-5">
                                                    <span class="symbol-label">
                                                        <span class="svg-icon svg-icon-lg svg-icon-danger">
                                                            <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Communication/Write.svg-->
                                                            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                                                <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                                    <rect x="0" y="0" width="24" height="24"/>
                                                                    <polygon fill="#000000" opacity="0.3" points="12 20.6599888 9.46440699 20.6354368 7.31805655 19.2852462 5.19825383 17.8937466 4.12259707 15.5974894 3.09160702 13.2808335 3.42815736 10.7675551 3.81331204 8.26126488 5.45521712 6.32891335 7.13423264 4.4287182 9.5601992 3.69080156 12 3 14.4398008 3.69080156 16.8657674 4.4287182 18.5447829 6.32891335 20.186688 8.26126488 20.5718426 10.7675551 20.908393 13.2808335 19.8774029 15.5974894 18.8017462 17.8937466 16.6819434 19.2852462 14.535593 20.6354368"/>
                                                                    <circle fill="#000000" opacity="0.3" cx="8.5" cy="13.5" r="1.5"/>
                                                                    <circle fill="#000000" opacity="0.3" cx="13.5" cy="7.5" r="1.5"/>
                                                                    <circle fill="#000000" opacity="0.3" cx="14.5" cy="15.5" r="1.5"/>
                                                                </g>
                                                            </svg>
                                                            <!--end::Svg Icon-->
                                                        </span>
                                                    </span>
                                                </div>
                                                <div class="symbol symbol-40 symbol-light-info mr-5">
                                                    <span class="symbol-label">
                                                        <span class="svg-icon svg-icon-lg svg-icon-info">
                                                            <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Communication/Write.svg-->
                                                            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                                                <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                                    <rect x="0" y="0" width="24" height="24"/>
                                                                    <path d="M2,6 L21,6 C21.5522847,6 22,6.44771525 22,7 L22,17 C22,17.5522847 21.5522847,18 21,18 L2,18 C1.44771525,18 1,17.5522847 1,17 L1,7 C1,6.44771525 1.44771525,6 2,6 Z M11.5,16 C13.709139,16 15.5,14.209139 15.5,12 C15.5,9.790861 13.709139,8 11.5,8 C9.290861,8 7.5,9.790861 7.5,12 C7.5,14.209139 9.290861,16 11.5,16 Z" fill="#000000" opacity="0.3" transform="translate(11.500000, 12.000000) rotate(-345.000000) translate(-11.500000, -12.000000) "/>
                                                                    <path d="M2,6 L21,6 C21.5522847,6 22,6.44771525 22,7 L22,17 C22,17.5522847 21.5522847,18 21,18 L2,18 C1.44771525,18 1,17.5522847 1,17 L1,7 C1,6.44771525 1.44771525,6 2,6 Z M11.5,16 C13.709139,16 15.5,14.209139 15.5,12 C15.5,9.790861 13.709139,8 11.5,8 C9.290861,8 7.5,9.790861 7.5,12 C7.5,14.209139 9.290861,16 11.5,16 Z M11.5,14 C12.6045695,14 13.5,13.1045695 13.5,12 C13.5,10.8954305 12.6045695,10 11.5,10 C10.3954305,10 9.5,10.8954305 9.5,12 C9.5,13.1045695 10.3954305,14 11.5,14 Z" fill="#000000"/>
                                                                </g>
                                                            </svg>
                                                            <!--end::Svg Icon-->
                                                        </span>
                                                    </span>
                                                </div>

                                                <div class="symbol symbol-40 symbol-light-success mr-5">
                                                    <span class="symbol-label">
                                                        <span class="svg-icon svg-icon-lg svg-icon-success">
                                                            <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Communication/Write.svg-->
                                                            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                                                <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                                    <rect x="0" y="0" width="24" height="24"/>
                                                                    <path d="M2,6 L21,6 C21.5522847,6 22,6.44771525 22,7 L22,17 C22,17.5522847 21.5522847,18 21,18 L2,18 C1.44771525,18 1,17.5522847 1,17 L1,7 C1,6.44771525 1.44771525,6 2,6 Z M11.5,16 C13.709139,16 15.5,14.209139 15.5,12 C15.5,9.790861 13.709139,8 11.5,8 C9.290861,8 7.5,9.790861 7.5,12 C7.5,14.209139 9.290861,16 11.5,16 Z" fill="#000000" opacity="0.3" transform="translate(11.500000, 12.000000) rotate(-345.000000) translate(-11.500000, -12.000000) "/>
                                                                    <path d="M2,6 L21,6 C21.5522847,6 22,6.44771525 22,7 L22,17 C22,17.5522847 21.5522847,18 21,18 L2,18 C1.44771525,18 1,17.5522847 1,17 L1,7 C1,6.44771525 1.44771525,6 2,6 Z M11.5,16 C13.709139,16 15.5,14.209139 15.5,12 C15.5,9.790861 13.709139,8 11.5,8 C9.290861,8 7.5,9.790861 7.5,12 C7.5,14.209139 9.290861,16 11.5,16 Z M11.5,14 C12.6045695,14 13.5,13.1045695 13.5,12 C13.5,10.8954305 12.6045695,10 11.5,10 C10.3954305,10 9.5,10.8954305 9.5,12 C9.5,13.1045695 10.3954305,14 11.5,14 Z" fill="#000000"/>
                                                                </g>
                                                            </svg>
                                                            <!--end::Svg Icon-->
                                                        </span>
                                                    </span>
                                                </div>

                                                <div class="symbol symbol-40 symbol-light-dark mr-5">
                                                    <span class="symbol-label">
                                                        <span class="svg-icon svg-icon-lg svg-icon-dark">
                                                            <!--begin::Svg Icon | path:/metronic/theme/html/demo1/dist/assets/media/svg/icons/Communication/Write.svg-->
                                                            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                                                                <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                                                                    <rect x="0" y="0" width="24" height="24"/>
                                                                    <path d="M8,4 C8.55228475,4 9,4.44771525 9,5 L9,17 L18,17 C18.5522847,17 19,17.4477153 19,18 C19,18.5522847 18.5522847,19 18,19 L9,19 C8.44771525,19 8,18.5522847 8,18 C7.44771525,18 7,17.5522847 7,17 L7,6 L5,6 C4.44771525,6 4,5.55228475 4,5 C4,4.44771525 4.44771525,4 5,4 L8,4 Z" fill="#000000" opacity="0.3"/>
                                                                    <rect fill="#000000" opacity="0.3" x="11" y="7" width="8" height="8" rx="4"/>
                                                                    <circle fill="#000000" cx="8" cy="18" r="3"/>
                                                                </g>
                                                            </svg>
                                                            <!--end::Svg Icon-->
                                                        </span>
                                                    </span>
                                                </div>

                                            </a>

                                            <div class="d-flex flex-column font-weight-bold">
                                                <a href="{{$a['link']}}" class="text-dark-75 text-hover-primary mb-1 font-size-lg">titulo</a>
                                                <span class="text-muted">msg</span>
                                            </div>

                                        </div>

                                        <!-- <div class="ps__rail-x" style="left: 0px; bottom: 0px;"><div class="ps__thumb-x" tabindex="0" style="left: 0px; width: 0px;"></div></div><div class="ps__rail-y" style="top: 0px; right: 0px;"><div class="ps__thumb-y" tabindex="0" style="top: 0px; height: 0px;"></div></div></div> -->

                                    </div>

                                    <div class="tab-pane" id="topbar_notifications_logs" role="tabpanel">
                                        <!--begin::Nav-->
                                        <div class="d-flex flex-center text-center text-muted min-h-200px">All caught up! 
                                            <br>No new notifications.</div>
                                        <!--end::Nav-->
                                    </div>
                                    <!--end::Tabpane-->

                                </div>

                        </form>    
                            
                    </div>
                </div>

                </div>

   

                <div class="topbar-item">
                    <span class="kt-header__topbar-welcome kt-hidden-mobile">Olá,</span>
                    <span style="margin-left: 3px; width: 1005" class="kt-header__topbar-username kt-hidden-mobile"> <span style="font-weight: bold;" class="text-info text-left"><a href="<?= base_url('users/profile') ?>"><?= @session()->get('user_data')['nome'] ?></a></span></span>
                    <div class="btn btn-icon w-auto btn-clean d-flex align-items-center btn-lg px-2">
                        
                                    
                        <a href="<?= base_url('auth/logout') ?>" class="btn btn-danger">
                            <i class="la la-user"></i>
                                Logoff
                        </a>
                    </div>
                </div>
                    
            </div>

            <div id="kt_scrolltop" class="scrolltop">
                <span class="svg-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="24px" height="24px" viewBox="0 0 24 24" version="1.1">
                        <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
                            <polygon points="0 0 24 0 24 24 0 24" />
                            <rect fill="#000000" opacity="0.3" x="11" y="10" width="2" height="10" rx="1" />
                            <path d="M6.70710678,12.7071068 C6.31658249,13.0976311 5.68341751,13.0976311 5.29289322,12.7071068 C4.90236893,12.3165825 4.90236893,11.6834175 5.29289322,11.2928932 L11.2928932,5.29289322 C11.6714722,4.91431428 12.2810586,4.90106866 12.6757246,5.26284586 L18.6757246,10.7628459 C19.0828436,11.1360383 19.1103465,11.7686056 18.7371541,12.1757246 C18.3639617,12.5828436 17.7313944,12.6103465 17.3242754,12.2371541 L12.0300757,7.38413782 L6.70710678,12.7071068 Z" fill="#000000" fill-rule="nonzero" />
                        </g>
                    </svg>
                </span>
            </div>

        </div>   
            
    <div class="d-flex flex-row flex-column-fluid page login-2">

            <!-- sidebar left start -->
            <div class="aside-left aside-fixed d-flex flex-column flex-row-auto position-relative overflow-hidden" style="overflow-y: auto;">
                <!--begin: Aside Container-->
                <div class="justify-content-between py-7 px-7 py-lg-8 py-xl-10 px-lg-15 d-none d-lg-block">
                    <div class="bg-dark-aside py-10 px-4 w-100 h-100">
                        <ul class="nav flex-column text-center">
                          <li class="nav-item">
                            <a class="nav-link active" href="/"><img src="/login2/images/icons/iconHome.png" class="img-responsive max-w-30px"></a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" href="/"><img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px"></a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" href="/"><img src="/login2/images/icons/iconDownload.png" class="img-responsive max-w-30px"></a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" href="<?= base_url('auth/logout') ?>"><img src="/login2/images/icons/iconRefresh.png" class="img-responsive max-w-30px"></a>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" href="/"><img src="/login2/images/icons/iconUser.png" class="img-responsive max-w-30px"></a>
                          </li>
                          <li class="nav-item my-10">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light"><?php echo date("d") ?></h3>
                            <hr class="m-0 border-white">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light"><?php echo strtoupper(date("M")) ?></h3>
                            <hr class="m-0 border-white">
                            <h2 class="m-0 text-white font-size-h2 font-size-h2-lg font-weight-boldest"><?php echo date("Y") ?></h2>
                          </li>
                          <li class="nav-item">
                            <a class="nav-link" target="_blank" href="http://wa.me/55{{getenv('CONTATO_SUPORTE')}}"><img src="/login2/images/icons/iconInfo.png" class="img-responsive max-w-30px"></a>
                          </li>
                        </ul>
                    </div>

                </div>
            <!-- sidebar left end -->
            </div>

            <!-- Center Div Modules  Start -->
            <div class="content order-1 order-lg-2 d-flex flex-column w-100 pb-0 px-15" id="kt_wrapper">
                
                <a href="#" class="mt-20 mt-lg-0">
                        <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
                </a>

                <div id="kt_content" class="d-flex flex-column flex-column-fluid">

                    <div class="row">
                        <div class="list-group col-xl-4 col-lg-6">
                            <a href="/sales" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-branco.png');">
                                <img src="/login2/images/icons/icone1-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Venda e Faturamento
                            </a> 

                            <a href="/purchases" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-branco.png');">
                                <img src="/login2/images/icons/icone2-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Compra e Estoque
                            </a>  

                            <a href="/financial" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded " onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-branco.png');">
                                <img src="/login2/images/icons/icone3-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Financeiro
                            </a>
                                                                                       
                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-branco.png');">
                                <img src="/login2/images/icons/icone4-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Contábil e Escrita 
                            </a>
                        </div>

                        <div class="list-group col-xl-4 col-lg-6">
                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-branco.png');">
                                <img src="/login2/images/icons/icone6-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Pedagogia
                            </a>

                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-branco.png');">
                                <img src="/login2/images/icons/icone7-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">CRM e BI
                            </a>
                                                                                
                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-branco.png');">
                                <img src="/login2/images/icons/icone8-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Gerenciamento de Projeto
                            </a>

                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-branco.png');">
                                <img src="/login2/images/icons/icone9-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Imobiliária
                            </a>
                        </div>

                        <div class="list-group col-xl-4 col-lg-6">
                            
                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-branco.png');">
                                <img src="/login2/images/icons/icone5-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">PPCP
                            </a>
                                                                              
                            <a href="/dashboard" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-branco.png');">
                                <img src="/login2/images/icons/icone10-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Editora
                            </a>
                                                                               
                            <a href="/param/companies" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-branco.png');">
                                <img src="/login2/images/icons/icone11-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">Parâmetros e Configurações
                            </a>
                        </div>
                    </div>

                    <div class="footer footer-fixed">
                        <div class="row">
                            <div class="col-lg-2">
                                <b>Usuário:</b> <a href="<?= base_url('users/profile') ?>"><?= @session()->get('user_data')['nome'] ?></a>
                            </div>
                            <div class="col-lg-2">
                                <b>Suporte:</b> (44) 3026-0038
                            </div>
                            <div class="col-lg-5 offset-lg-3">
                                <b>IP:</b> 192.168.100.241
                                &nbsp;
                                <b>|</b>
                                &nbsp;
                                <b>Licenciado para:</b> <a href="<?= base_url('param/companies') ?>"><?= @session()->get('razao_social')['razao_social'] ?></a>
                            </div>
                            <div class="col-lg-3">
                                
                            </div>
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
</body>
</html>    