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
    <link href="/dist/css/wizard.css" rel="stylesheet" type="text/css" />
    <link href="/css/style.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/plugins.bundle.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/prismjs.bundle.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/style.bundle.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/pricing.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/light.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/light-menu.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/dark-brand.css" rel="stylesheet" type="text/css" />
    <link href="/dist/css/dark-aside.css" rel="stylesheet" type="text/css" />
    <link rel="stylesheet" href="https://maxst.icons8.com/vue-static/landings/line-awesome/line-awesome/1.3.0/css/line-awesome.min.css">
    <link rel="stylesheet" type="text/css" href="https://stackpath.bootstrapcdn.com/font-awesome/4.7.0/css/font-awesome.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css" />
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.min.css">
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
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag() {
            dataLayer.push(arguments);
        }
        gtag('js', new Date());
        gtag('config', 'UA-37564768-1');
        localStorage.setItem("x-access-token", "<?= session()->get('token') ?>")
    </script>
    <script
        type="application/javascript"
        src="https://cdn.wts.chat/scripts/widget/v3/h-widget-min.js"
        data-widget="site-xkey-webchat-6f7394">
    </script>
    <style>
        .footer .btn-icon {
            width: 100px;
            height: 50px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 8px !important;
            transition: all 0.3s ease;
            font-size: 20px;
        }
        .footer .footer .btn-icon:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
        }
        /* Oculta modal em tela cheia do widget, backdrop e botão flutuante nativo */
        body > .h-widget-container,
        body > .h-widget-modal,
        .h-widget-container-backdrop,
        .h-widget-float {
            display: none !important;
        }

        /* Container Flutuante do Webchat no Canto Direito Inferior */
        .webchat-floating-wrapper {
            position: fixed;
            bottom: 25px;
            right: 25px;
            width: 380px;
            height: 570px;
            max-height: calc(100vh - 40px);
            max-width: calc(100vw - 40px);
            background: #ffffff;
            border-radius: 16px;
            box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
            border: 1px solid rgba(117, 141, 166, 0.25);
            z-index: 10000;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
            animation: webchatSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes webchatSlideUp {
            from {
                opacity: 0;
                transform: translateY(30px) scale(0.96);
            }
            to {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
        }

        .webchat-floating-header {
            background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);
            color: #ffffff;
            padding: 12px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            user-select: none;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .webchat-header-title {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 14px;
            font-weight: 600;
            color: #f8fafc;
        }

        .webchat-status-dot {
            width: 9px;
            height: 9px;
            background-color: #22c55e;
            border-radius: 50%;
            display: inline-block;
            box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3);
        }

        .webchat-status-dot.pulse {
            animation: pulseDot 2s infinite;
        }

        @keyframes pulseDot {
            0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
            70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(34, 197, 94, 0); }
            100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
        }

        .webchat-header-actions {
            display: flex;
            align-items: center;
            gap: 6px;
        }

        .webchat-btn-action {
            background: rgba(255, 255, 255, 0.12);
            border: none;
            color: #ffffff;
            width: 28px;
            height: 28px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 13px;
            transition: all 0.2s ease;
        }

        .webchat-btn-action:hover {
            background: rgba(255, 255, 255, 0.25);
            transform: translateY(-1px);
        }

        .webchat-floating-body {
            flex: 1;
            width: 100%;
            height: 100%;
            position: relative;
            background: #ffffff;
        }

        .webchat-floating-body iframe {
            width: 100% !important;
            height: 100% !important;
            border: none !important;
            display: block;
        }

        /* Barra Minimizada no Canto Inferior Direito */
        .webchat-minimized-bar {
            position: fixed;
            bottom: 25px;
            right: 25px;
            background: linear-gradient(135deg, #375265 0%, #2b3a4a 100%);
            color: #ffffff;
            padding: 10px 18px;
            border-radius: 30px;
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 10px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 500;
            transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            border: 1px solid rgba(255, 255, 255, 0.15);
            animation: webchatSlideUp 0.3s ease;
        }

        .webchat-minimized-bar:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
        }

        .webchat-minimized-bar.has-updates {
            animation: pulseBar 2s infinite ease-in-out;
            background: linear-gradient(135deg, #1D4ED8 0%, #1e3a8a 100%);
        }

        @keyframes pulseBar {
            0%, 100% { box-shadow: 0 0 0 0 rgba(29, 78, 216, 0.6); }
            50% { box-shadow: 0 0 0 10px rgba(29, 78, 216, 0); }
        }

        .webchat-minimized-close {
            background: none;
            border: none;
            color: rgba(255, 255, 255, 0.7);
            margin-left: 6px;
            padding: 2px 4px;
            cursor: pointer;
            font-size: 12px;
            border-radius: 50%;
            transition: color 0.2s;
        }

        .webchat-minimized-close:hover {
            color: #ffffff;
        }

        /* Badges de Notificação de Atualização */
        .webchat-badge {
            background-color: #ef4444;
            color: #ffffff;
            font-size: 11px;
            font-weight: 700;
            padding: 2px 7px;
            border-radius: 12px;
            line-height: 1.2;
            animation: badgePop 0.3s ease;
        }

        @keyframes badgePop {
            0% { transform: scale(0.5); }
            70% { transform: scale(1.2); }
            100% { transform: scale(1); }
        }

        .suporte-float-badge {
            position: absolute;
            top: -4px;
            right: -4px;
            background-color: #ef4444;
            color: #ffffff;
            font-size: 12px;
            font-weight: 700;
            min-width: 22px;
            height: 22px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid #ffffff;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
            animation: badgePop 0.3s ease;
        }

        /* Toast de Nova Mensagem Flutuante */
        .webchat-notification-toast {
            position: fixed;
            bottom: 80px;
            right: 25px;
            background: #ffffff;
            color: #1e293b;
            border-left: 4px solid #1D4ED8;
            padding: 12px 18px;
            border-radius: 10px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
            z-index: 10001;
            display: flex;
            align-items: center;
            gap: 12px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            max-width: 320px;
            animation: toastSlide 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            transition: all 0.2s ease;
        }

        .webchat-notification-toast:hover {
            transform: translateY(-2px);
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24);
        }

        @keyframes toastSlide {
            from { opacity: 0; transform: translateY(15px); }
            to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 575.98px) {
            .webchat-floating-wrapper {
                bottom: 0 !important;
                right: 0 !important;
                width: 100% !important;
                height: 100% !important;
                max-height: 100% !important;
                max-width: 100% !important;
                border-radius: 0 !important;
            }
            .webchat-minimized-bar {
                bottom: 15px;
                right: 15px;
            }
            .webchat-notification-toast {
                bottom: 70px;
                right: 15px;
                left: 15px;
                max-width: none;
            }
        }
        .suporte-float {
            position: fixed;
            bottom: 30px;
            right: 30px;
            width: 72px;
            height: 72px;
            background-color: #758da6;
            color: #FFF;
            border-radius: 50%;
            text-align: center;
            font-size: 34px;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
            z-index: 100;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.3s ease;
            opacity: 0;
            transform: translateY(20px);
        }
        .suporte-float.show {
            opacity: 1;
            transform: translateY(0);
            transition: opacity 0.8s ease, transform 0.8s ease;
        }
        .suporte-float:hover {
            transform: scale(1.08);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
        }
        .suporte-float i {
            font-size: 38px !important;
            line-height: 1 !important;
        }
        .support-modal .btn-support {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 15px;
            border-radius: 10px;
            transition: all 0.3s ease;
            text-align: center;
        }
        .support-modal .btn-support:hover {
            transform: translateY(-3px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
        }
        .support-modal .btn-support img {
            width: 50px;
            height: 50px;
            margin-bottom: 10px;
        }
        .fab {
            font-size: 30px !important;
            color: #f9f9f9 !important;
        }
        .fas {
            font-size: 1.6rem !important;
        }
        .btn-primary {
            background-color: #758da6 !important;
            border: 2px solid #758da6 !important;
        }
        .btn-primary:hover {
            transform: translateY(-2px);
            color: #375265 !important;
            border: 2px solid #375265 !important;
            background-color: #F9F9F9 !important;
        }
        .support-modal .btn-support img {
            border-radius: 5px;
        }
        .support-container {
            position: relative;
            display: inline-block;
        }
        .form-group {
            margin-bottom: 10px;
        }
        .form-control {
            border: 1px solid #ced4da;
            border-radius: 4px;
            padding: 8px;
            width: 100%;
        }
        .btn-send {
            background-color: #758da6;
            color: white;
            border: none;
            padding: 8px 15px;
            border-radius: 4px;
            cursor: pointer;
            width: 100%;
        }
        .btn-send:hover {
            background-color: #5a6b7f;
        }
        .swal2-popup {
            width: auto !important;
            min-width: 420px !important;
            max-width: 540px !important;
            border-radius: 12px !important;
            padding: 2rem !important;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2) !important;
        }
        .swal2-popup .swal2-icon,
        .swal2-icon,
        .my-sw-icon {
            margin: 1rem auto 1rem auto !important;
            display: flex !important;
            justify-content: center !important;
        }
        .swal2-title {
            font-size: 1.5rem !important;
            font-weight: 600 !important;
            color: #2b3a4a !important;
            margin: 0.5rem 0 1rem 0 !important;
            padding: 0 !important;
            text-align: center !important;
        }
        .swal2-container .swal2-html-container,
        .swal2-html-container {
            max-height: none !important;
            overflow: visible !important;
            overflow-y: visible !important;
            padding: 0 1rem !important;
            line-height: 1.6 !important;
            font-size: 1rem !important;
            color: #4a5568 !important;
            text-align: center !important;
        }
        .swal2-confirm {
            background-color: #758da6 !important;
            border: 2px solid #758da6 !important;
            border-radius: 6px !important;
            padding: 8px 24px !important;
            font-weight: 500 !important;
            font-size: 1rem !important;
            color: #FFF !important;
            transition: all 0.2s ease !important;
        }
        .swal2-confirm:hover {
            transform: translateY(-2px);
            color: #375265 !important;
            border: 2px solid #375265 !important;
            background-color: #F9F9F9 !important;
        }
        /* Estilos para o footer responsivo */
        .footer-fixed {
            bottom: 0;
            left: 0;
            right: 0;
            padding: 10px 0;
        }
        .footer .btn-group {
            flex-wrap: wrap;
            justify-content: center;
        }
        .footer .btn-icon {
            width: 60px;
            height: 40px;
            margin: 5px;
            font-size: 16px;
            opacity: 0;
            transform: translateY(20px);
            transition: opacity 0.6s ease, transform 0.6s ease;
        }
        .footer .btn-icon.show {
            opacity: 1;
            transform: translateY(0);
        }
        /* Estilos para o botão flutuante responsivo */
        .suporte-float {
            bottom: 30px;
            right: 30px;
            width: 72px;
            height: 72px;
            font-size: 34px;
        }
        /* Ajustes para telas muito pequenas */
        @media (max-width: 575.98px) {
            .footer .btn-icon {
                width: 50px;
                height: 35px;
                font-size: 14px;
                margin: 3px;
            }
            .suporte-float {
                width: 58px;
                height: 58px;
                bottom: 15px;
                right: 15px;
                font-size: 30px;
            }
            .suporte-float i {
                font-size: 30px !important;
            }
        }
        /* Ajustes para tablets */
        @media (min-width: 576px) and (max-width: 991.98px) {
            .footer .btn-icon {
                width: 70px;
                height: 45px;
                font-size: 18px;
            }
        }
        /* Animações personalizadas */
        .slide-left-to-right {
            animation: slideLeftToRight 0.8s ease-out forwards;
            opacity: 0;
        }
        .slide-top-to-bottom {
            animation: slideTopToBottom 0.8s ease-out forwards;
            opacity: 0;
        }
        .slide-right-to-left {
            animation: slideRightToLeft 0.8s ease-out forwards;
            opacity: 0;
        }
        .fade-in {
            animation: fadeIn 0.8s ease-out forwards;
            opacity: 0;
        }
        @keyframes slideLeftToRight {
            from {
                transform: translateX(-50px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes slideTopToBottom {
            from {
                transform: translateY(-50px);
                opacity: 0;
            }
            to {
                transform: translateY(0);
                opacity: 1;
            }
        }
        @keyframes slideRightToLeft {
            from {
                transform: translateX(50px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes fadeIn {
            from {
                opacity: 0;
            }
            to {
                opacity: 1;
            }
        }

        /* Efeito de hover para os itens do menu lateral */
        .bg-dark-aside .nav-item {
            transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
            border-radius: 8px;
            margin: 3px 0;
            padding: 5px;
            cursor: pointer;
        }

        .bg-dark-aside .nav-item:hover {
            background-color: rgba(117, 141, 166, 0.3);
            transform: translateX(5px);
        }

        /* Efeito de hover para os ícones */
        .bg-dark-aside .nav-item img {
            transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
        }

        .bg-dark-aside .nav-item:hover img {
            transform: scale(1.08);
        }

        /* Tooltip personalizado */
        .nav-item {
            position: relative;
        }

        .nav-item .tooltip-custom {
            position: absolute;
            left: calc(100% + 5px);
            top: 50%;
            transform: translateY(-50%);
            background-color: #758da6;
            color: white;
            padding: 8px 12px;
            border-radius: 6px;
            font-size: 14px;
            white-space: nowrap;
            opacity: 0;
            visibility: hidden;
            transition: opacity 0.3s ease, visibility 0.3s ease;
            z-index: 9999; /* Ajustado para garantir que fique sempre na frente */
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        }

        .nav-item .tooltip-custom:after {
            content: "";
            position: absolute;
            top: 50%;
            right: 100%;
            margin-top: -5px;
            width: 0;
            height: 0;
            border-width: 5px;
             z-index: 9999;
            border-style: solid;
            border-color: transparent #758da6 transparent transparent;
        }

        .nav-item:hover .tooltip-custom {
            opacity: 1;
            visibility: visible;
            z-index: 9999;
        }

        /* Efeito de pulse para o bloco de data */
        .my-10.l-none {
            animation: pulse 3s infinite ease-in-out;
        }

        @keyframes pulse {
            0% {
                transform: scale(1);
            }
            50% {
                transform: scale(1.02);
            }
            100% {
                transform: scale(1);
            }
        }

        /* Grid de módulos estilo App para Mobile */
        @media (max-width: 991.98px) {
            #kt_wrapper {
                padding: 10px 15px !important;
                margin-top: 0 !important;
            }
            #kt_wrapper > a {
                margin-top: 0 !important;
                display: flex;
                justify-content: center;
                margin-bottom: 20px;
            }
            #kt_wrapper > a img {
                max-height: 60px !important;
            }
            #kt_content .row {
                display: flex !important;
                flex-wrap: wrap !important;
                margin: 0 -5px !important;
                flex-direction: row !important;
            }
            #kt_content .list-group {
                display: contents !important; /* Permite que os itens ignorem o col-lg e fluam no row */
            }
            #kt_content .list-group-item {
                flex: 0 0 calc(50% - 10px) !important;
                margin: 5px !important;
                aspect-ratio: 1 / 1;
                min-height: 130px;
                display: flex !important;
                flex-direction: column !important;
                justify-content: center !important;
                align-items: center !important;
                text-align: center !important;
                padding: 15px !important;
                border-radius: 20px !important;
                font-size: 0.85rem !important;
                line-height: 1.2 !important;
                box-shadow: 0 4px 12px rgba(0,0,0,0.1) !important;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            #kt_content .list-group-item img {
                width: 45px !important;
                max-width: 45px !important;
                margin: 0 0 12px 0 !important;
            }
            /* Suaviza as animações no mobile para o novo layout */
            .slide-left-to-right, .slide-top-to-bottom, .slide-right-to-left {
                animation: fadeIn 0.8s ease-out forwards !important;
                opacity: 1 !important;
            }

            /* Centraliza o botão de suporte e coloca abaixo dos ícones */
            .suporte-float {
                right: auto !important;
                left: 50% !important;
                transform: translateX(-50%) !important;
                bottom: 5px !important;
                margin: 0 !important;
                width: 58px !important;
                height: 58px !important;
            }
            .suporte-float.show {
                transform: translateX(-50%) !important;
                opacity: 1 !important;
            }

            /* Sobe um pouco mais a barra de ícones para aumentar o espaço entre eles */
            .footer-fixed {
                bottom: 85px !important;
            }
        }
    </style>
</head>
<body id="kt_body" class="header-fixed header-mobile-fixed aside-enabled aside-fixed aside-minimize-hoverable page login-2">
    <div class="d-flex flex-column flex-lg-row flex-column-fluid page login-2">
        <!-- Menu lateral -->
        <div class="justify-content-between py-9 px-7 py-lg-13 px-lg-15 align-items-center d-flex fade-in" style="opacity: 1;z-index: 9999;">
            <div class="bg-dark-aside py-10 px-4 w-100 h-100 d-flex justify-content-center align-items-center fade-in">
                <ul class="nav flex-column text-center">
                    <li class="nav-item">
                        <a class="nav-link" aria-label="Suporte Técnico" data-toggle="modal" data-target="#supportModal" href="#">
                            <img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px">
                        </a>
                        <span class="tooltip-custom">Suporte Técnico</span>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" href="/" aria-label="Download">
                            <img src="/login2/images/icons/iconDownload.png" class="img-responsive max-w-30px">
                        </a>
                        <span class="tooltip-custom">Download</span>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" aria-label="Sair/Log off" title="Sair/Log off" href="<?= base_url('auth/logout') ?>">
                            <img src="/login2/images/icons/iconRefresh.png" class="img-responsive max-w-30px">
                        </a>
                        <span class="tooltip-custom">Sair/Log off</span>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" href="/" aria-label="Usuário">
                            <img src="/login2/images/icons/iconUser.png" class="img-responsive max-w-30px">
                        </a>
                        <span class="tooltip-custom">Usuário</span>
                    </li>
                    <li class="nav-item my-10 l-none" aria-label="Data atual">
                        <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo date("d") ?></h3>
                        <hr class="m-0 border-white">
                        <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo strtoupper(date("M")) ?></h3>
                        <hr class="m-0 border-white">
                        <h2 class="m-0 text-white font-size-h2 font-size-h2-lg font-weight-boldest" style="cursor: default !important;"><?php echo date("Y") ?></h2>
                    </li>
                    <li class="nav-item l-none">
                        <a class="nav-link" target="_blank" aria-label="Ajuda/Wiki" href="https://www.xkeysti.com.br/wiki/">
                            <img src="/login2/images/icons/iconInfo.png" class="img-responsive max-w-30px">
                        </a>
                        <span class="tooltip-custom">Ajuda/Wiki</span>
                    </li>
                </ul>
            </div>
        </div>
        <!-- Módulos -->
        <div class="content order-1 order-lg-2 d-flex flex-column w-100 pb-10 px-15 pt-15 my-10" id="kt_wrapper">
            <a href="#" class="mt-20 mt-lg-0 fade-in" style="opacity: 0; transition: opacity 0.8s ease;">
                <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
            </a>
            <div id="kt_content" class="d-flex flex-column flex-column-fluid">
                <div class="row">
                    <div class="list-group col-xl-4 col-lg-6 slide-left-to-right">
                        <a href="/modulos/1" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone1-50x50-branco.png');">
                            <img src="/login2/images/icons/icone1-50x50-branco.png" class="max-w-30px mx-5" alt="Venda e Faturamento">
                            Venda e Faturamento
                        </a>
                        <a href="/modulos/2" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone2-50x50-branco.png');">
                            <img src="/login2/images/icons/icone2-50x50-branco.png" class="max-w-30px mx-5" alt="Compra e Estoque">
                            Compra e Estoque
                        </a>
                        <a href="/modulos/3" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone3-50x50-branco.png');">
                            <img src="/login2/images/icons/icone3-50x50-branco.png" class="max-w-30px mx-5" alt="Financeiro">
                            Financeiro
                        </a>
                        <a href="/modulos/4" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone4-50x50-branco.png');">
                            <img src="/login2/images/icons/icone4-50x50-branco.png" class="max-w-30px mx-5" alt="Contábil e Escrita">
                            Contábil e Escrita
                        </a>
                    </div>
                    <div class="list-group col-xl-4 col-lg-6 slide-top-to-bottom">
                        <a href="/modulos/5" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone6-50x50-branco.png');">
                            <img src="/login2/images/icons/icone6-50x50-branco.png" class="max-w-30px mx-5" alt="Pedagogia">
                            Pedagogia
                        </a>
                        <a href="/modulos/6" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone7-50x50-branco.png');">
                            <img src="/login2/images/icons/icone7-50x50-branco.png" class="max-w-30px mx-5" alt="CRM e BI">
                            CRM e BI
                        </a>
                        <a href="/modulos/7" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone8-50x50-branco.png');">
                            <img src="/login2/images/icons/icone8-50x50-branco.png" class="max-w-30px mx-5" alt="Gerenciamento de Projeto">
                            Gerenciamento de Projeto
                        </a>
                        <a href="/modulos/8" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone9-50x50-branco.png');">
                            <img src="/login2/images/icons/icone9-50x50-branco.png" class="max-w-30px mx-5" alt="Imobiliária">
                            Imobiliária
                        </a>
                    </div>
                    <div class="list-group col-xl-4 col-lg-6 slide-right-to-left">
                        <a href="/modulos/9" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone5-50x50-branco.png');">
                            <img src="/login2/images/icons/icone5-50x50-branco.png" class="max-w-30px mx-5" alt="PPCP">
                            PPCP
                        </a>
                        <a href="/modulos/10" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone10-50x50-branco.png');">
                            <img src="/login2/images/icons/icone10-50x50-branco.png" class="max-w-30px mx-5" alt="Editora">
                            Editora
                        </a>
                        <a href="/modulos/11" class="list-group-item list-group-item-action py-lg-8 py-xxl-10 my-3 rounded" onmouseover="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-azul.png');" onmouseout="this.firstElementChild.setAttribute('src','/login2/images/icons/icone11-50x50-branco.png');">
                            <img src="/login2/images/icons/icone11-50x50-branco.png" class="max-w-30px mx-5" alt="Parâmetros e Configurações">
                            Parâmetros e Configurações
                        </a>
                    </div>
                </div>
            </div>
            <div class="footer footer-fixed">
                <div class="container-fluid">
                    <div class="d-flex justify-content-center">
                        <div class="btn-group" role="group">
                            <a href="https://bi.xkeysti.com.br" target="_blank" class="btn btn-icon btn-light mx-1 rounded" title="BI XKEY">
                                <i class="fas fa-chart-line"></i>
                            </a>
                            <a href="https://recebimentos.xkeysti.com.br" target="_blank" class="btn btn-icon btn-light mx-1 rounded" title="Recebimentos">
                                <i class="fas fa-money-bill-wave"></i>
                            </a>
                            <a href="https://xkeychat.xkeysti.com.br" target="_blank" class="btn btn-icon btn-light mx-1 rounded" title="XKEY Chat">
                                <i class="fas fa-comments"></i>
                            </a>
                            <a href="https://seller.xkeysti.com.br" target="_blank" class="btn btn-icon btn-light mx-1 rounded" title="XKEY Marketplace">
                                <i class="fas fa-store"></i>
                            </a>
                            <a href="#" class="btn btn-icon btn-light mx-1 rounded" title="Assinaturas">
                                <i class="fas fa-file-signature"></i>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <!-- Botão flutuante -->
        <div class="suporte-float" data-toggle="modal" data-target="#supportModal" title="Suporte Técnico">
            <i class="fas fa-headset" style="font-size: 38px !important; color: #f9f9f9 !important;"></i>
            <span id="suporteFloatBadge" class="suporte-float-badge" style="display: none;">0</span>
        </div>
        <!-- Modal Suporte -->
        <div class="modal fade support-modal" id="supportModal" tabindex="-1" role="dialog" aria-labelledby="supportModalLabel" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="supportModalLabel">Suporte</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="row text-center">
                            <div class="col-md-4 mb-3">
                                <a href="javascript:void(0)" class="btn btn-light btn-support h-widget-trigger" id="supportButton" title="Webchat">
                                    <i class="fas fa-comments" style="font-size: 50px !important; padding-bottom: 10px !important; color: #1D4ED8 !important;"></i>
                                    <span>Webchat</span>
                                </a>
                            </div>
                            <div class="col-md-4 mb-3">
                                <a href="https://xkeysti.com.br/wiki/xkey_remotepc.exe" class="btn btn-light btn-support">
                                    <img src="/imgs/rpc-logo.png" alt="RemotePC">
                                    <span>RemotePC</span>
                                </a>
                            </div>
                            <div class="col-md-4 mb-3">
                                <a href="https://anydesk.com/pt/downloads/thank-you?dv=win_exe" class="btn btn-light btn-support">
                                    <img src="/imgs/any-logo.png" alt="Team Viewer">
                                    <span>Anydesk</span>
                                </a>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-primary" data-dismiss="modal">Fechar</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Toast de Notificação de Mensagem Recebida -->
        <div id="webchatNotificationToast" class="webchat-notification-toast" style="display: none;" title="Clique para abrir">
            <i class="fas fa-comment-dots text-primary" style="font-size: 20px;"></i>
            <div>
                <strong class="d-block" style="font-size: 12px; color: #1D4ED8;">Suporte Técnico</strong>
                <span id="webchatToastText">Você tem uma nova mensagem!</span>
            </div>
            <button type="button" class="close ml-auto" id="btnCloseWebchatToast" aria-label="Fechar" style="font-size: 16px;">&times;</button>
        </div>

        <!-- Barra Minimizada no Canto Inferior Direito -->
        <div id="webchatMinimizedBar" class="webchat-minimized-bar" style="display: none;" title="Clique para abrir o Webchat">
            <span class="webchat-status-dot pulse"></span>
            <i class="fas fa-comments"></i>
            <span class="webchat-minimized-text">Suporte Webchat</span>
            <span id="webchatMinimizedBadge" class="webchat-badge" style="display: none;">0</span>
            <button type="button" class="webchat-minimized-close" id="btnCloseMinimizedBar" title="Fechar">
                <i class="fas fa-times"></i>
            </button>
        </div>

        <!-- Container do Webchat Canto Direito Inferior com Minimizar -->
        <div id="webchatFloatingWrapper" class="webchat-floating-wrapper" style="display: none;">
            <div class="webchat-floating-header">
                <div class="webchat-header-title">
                    <span class="webchat-status-dot"></span>
                    <i class="fas fa-headset"></i>
                    <span>Suporte Online</span>
                    <span id="webchatHeaderBadge" class="webchat-badge ml-1" style="display: none;">0</span>
                </div>
                <div class="webchat-header-actions">
                    <button type="button" class="webchat-btn-action" id="btnMinimizeWebchat" title="Minimizar">
                        <i class="fas fa-minus"></i>
                    </button>
                    <button type="button" class="webchat-btn-action" id="btnCloseWebchat" title="Fechar">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
            <div class="webchat-floating-body" id="webchatFloatingBody">
                <iframe
                    id="h-widget-iframe"
                    src="https://webchat.flw.chat/wc/w/site-xkey-webchat-6f7394"
                    frameborder="0"
                    width="100%"
                    height="100%"
                    allow="microphone; camera; clipboard-write">
                </iframe>
            </div>
        </div>
    </div>
    <script src="https://code.jquery.com/jquery-3.3.1.slim.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/popper.js/1.14.7/umd/popper.min.js"></script>
    <script src="https://stackpath.bootstrapcdn.com/bootstrap/4.3.1/js/bootstrap.min.js"></script>
    <script>
        // URL da API com a empresa logada e token-api-sax (lidos por dist/js/api_config.js; ver Empresa_helper.php)
        window.SAX_API = <?= json_encode(['url' => api_url_empresa(true), 'token' => api_token(), 'empresa' => empresa_cnpj()]) ?>;
    </script>
    <script src="/dist/js/api_config.js"></script>
    <script type="module" src="/dist/js/helpers/api/get.js"></script>
    <script type="module" src="/dist/js/pages/modulos.js"></script>
    <script>
        function adjustMobileElements() {
            const suporteIcon = document.querySelector('.suporte-float i');
            if (suporteIcon) {
                if (window.innerWidth < 576) {
                    suporteIcon.style.fontSize = '30px';
                } else {
                    suporteIcon.style.fontSize = '38px';
                }
            }
        }
        document.addEventListener("DOMContentLoaded", adjustMobileElements);
        window.addEventListener("resize", adjustMobileElements);
        document.addEventListener("DOMContentLoaded", function() {
            const originalDocTitle = document.title;
            const wrapper = document.getElementById("webchatFloatingWrapper");
            const minBar = document.getElementById("webchatMinimizedBar");
            const toast = document.getElementById("webchatNotificationToast");
            const toastText = document.getElementById("webchatToastText");
            const headerBadge = document.getElementById("webchatHeaderBadge");
            const minBadge = document.getElementById("webchatMinimizedBadge");
            const floatBadge = document.getElementById("suporteFloatBadge");

            function enableLocalhostWebchat() {
                if (window.location.hostname !== "xkeysti.com.br" && !window.location.hostname.endsWith(".xkeysti.com.br")) {
                    const iframe = document.getElementById("h-widget-iframe");
                    if (iframe && iframe.src && !iframe.src.includes("testMode=")) {
                        const separator = iframe.src.includes("?") ? "&" : "?";
                        iframe.src = iframe.src + separator + "testMode=1";
                    }
                }
            }

            function openWebchat() {
                $('#supportModal').modal('hide');
                if (minBar) minBar.style.display = "none";
                if (toast) toast.style.display = "none";

                // Se a biblioteca hWidget gerou outro iframe fora, move para o wrapper
                const targetBody = document.getElementById("webchatFloatingBody");
                const originalIframe = document.getElementById("h-widget-iframe");
                if (targetBody && originalIframe && originalIframe.parentElement !== targetBody) {
                    targetBody.appendChild(originalIframe);
                    originalIframe.style.display = "block";
                }

                enableLocalhostWebchat();

                if (wrapper) {
                    wrapper.style.display = "flex";
                }

                clearUnreadCount();
            }

            function minimizeWebchat() {
                if (wrapper) wrapper.style.display = "none";
                if (minBar) minBar.style.display = "flex";
            }

            function closeWebchat() {
                if (wrapper) wrapper.style.display = "none";
                if (minBar) minBar.style.display = "none";
                if (toast) toast.style.display = "none";
            }

            function clearUnreadCount() {
                if (minBadge) minBadge.style.display = "none";
                if (floatBadge) floatBadge.style.display = "none";
                if (headerBadge) headerBadge.style.display = "none";
                if (toast) toast.style.display = "none";
                if (minBar) minBar.classList.remove("has-updates");
                document.title = originalDocTitle;
            }

            function handleUnreadUpdate(count) {
                const isChatOpen = wrapper && wrapper.style.display === "flex";
                if (count > 0 && !isChatOpen) {
                    const textCount = count > 9 ? "9+" : String(count);
                    if (minBadge) { minBadge.textContent = textCount; minBadge.style.display = "inline-block"; }
                    if (floatBadge) { floatBadge.textContent = textCount; floatBadge.style.display = "flex"; }
                    if (headerBadge) { headerBadge.textContent = textCount; headerBadge.style.display = "inline-block"; }
                    if (minBar) minBar.classList.add("has-updates");

                    if (toast && toastText) {
                        toastText.textContent = count === 1 ? "Você tem 1 nova mensagem do suporte!" : `Você tem ${count} novas mensagens do suporte!`;
                        toast.style.display = "flex";
                    }

                    document.title = `(${count}) Nova mensagem - ${originalDocTitle}`;
                } else if (isChatOpen) {
                    clearUnreadCount();
                }
            }

            // Monitora mensagens do Webchat via postMessage
            window.addEventListener("message", function(e) {
                if (e.data && e.data.source === "h-webchat") {
                    if (e.data.type === "WEBCHAT_UNREAD_COUNT_CHANGED") {
                        const count = e.data.payload?.count ?? 0;
                        handleUnreadUpdate(count);
                    } else if (e.data.type === "WEBCHAT_TITLE_NOTIFICATION") {
                        if (e.data.payload?.text) {
                            document.title = e.data.payload.text;
                        }
                    } else if (e.data.type === "WEBCHAT_CLOSE") {
                        minimizeWebchat();
                    }
                }
            });

            // Botão no modal de suporte técnico
            const supportButton = document.getElementById("supportButton");
            if (supportButton) {
                supportButton.addEventListener("click", function(e) {
                    e.preventDefault();
                    openWebchat();
                });
            }

            // Ações do cabeçalho do wrapper
            const btnMinimizeWebchat = document.getElementById("btnMinimizeWebchat");
            if (btnMinimizeWebchat) {
                btnMinimizeWebchat.addEventListener("click", function(e) {
                    e.preventDefault();
                    minimizeWebchat();
                });
            }

            const btnCloseWebchat = document.getElementById("btnCloseWebchat");
            if (btnCloseWebchat) {
                btnCloseWebchat.addEventListener("click", function(e) {
                    e.preventDefault();
                    closeWebchat();
                });
            }

            // Ações da barra minimizada
            if (minBar) {
                minBar.addEventListener("click", function(e) {
                    if (e.target.closest("#btnCloseMinimizedBar")) {
                        e.stopPropagation();
                        closeWebchat();
                        return;
                    }
                    openWebchat();
                });
            }

            // Clique no toast de notificação
            if (toast) {
                toast.addEventListener("click", function(e) {
                    if (e.target.closest("#btnCloseWebchatToast")) {
                        e.stopPropagation();
                        toast.style.display = "none";
                        return;
                    }
                    openWebchat();
                });
            }

            const observer = new MutationObserver(function() {
                enableLocalhostWebchat();
            });
            observer.observe(document.body, { childList: true, subtree: true });
        });
        function WindowSize() {
            if (window.innerWidth < 990) {
                let navItens = document.getElementsByClassName("l-none");
                for (let i = 0; i < navItens.length; i++) {
                    navItens[i].style = "display:none";
                }
                document.getElementsByClassName("nav")[0].style = "display: ruby";
                document.getElementsByClassName("bg-dark-aside")[0].style = "padding: 0 !important";
                if (document.getElementById("mobile")) document.getElementById("mobile").value = "mobile";
            } else {
                let navItens = document.getElementsByClassName("l-none");
                for (let i = 0; i < navItens.length; i++) {
                    navItens[i].removeAttribute("style");
                }
                document.getElementsByClassName("nav")[0].removeAttribute("style");
                document.getElementsByClassName("bg-dark-aside")[0].removeAttribute("style");
                if (document.getElementById("mobile")) document.getElementById("mobile").value = "";
            }
        }
        document.addEventListener("DOMContentLoaded", () => { WindowSize(); });
        window.addEventListener("resize", function(event) { WindowSize(); }, true);
        // Animações de entrada
        document.addEventListener("DOMContentLoaded", function() {
            document.querySelector('.fade-in').style.opacity = '1';
            document.querySelector('a[href="#"] img').parentElement.style.opacity = '1';
            setTimeout(() => { document.querySelector('.suporte-float').classList.add('show'); }, 300);
            const footerIcons = document.querySelectorAll('.footer .btn-icon');
            footerIcons.forEach((icon, index) => {
                setTimeout(() => { icon.classList.add('show'); }, 200 * index);
            });
            const columns = document.querySelectorAll('.slide-left-to-right, .slide-top-to-bottom, .slide-right-to-left');
            columns.forEach((col, index) => {
                setTimeout(() => { col.style.opacity = '1'; }, 200 * index);
            });
        });
    </script>
    <?php 
    $errorPermissaoMsg = $error_permissao_pag_unica ?? session()->getFlashdata('error_permissao');
    $isBlockedPagUnica = !empty($is_pag_unica_blocked) || !empty(session()->get('user_data')['pag_unica']);
    ?>
    <?php if (!empty($errorPermissaoMsg)): ?>
    <?php if ($isBlockedPagUnica): ?>
    <style>
        .container, .content, main, .row, .container-fluid, header, nav, .card { display: none !important; }
        body { background-color: #f5f6f8 !important; }
    </style>
    <?php endif; ?>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            Swal.fire({
                icon: 'error',
                title: 'Acesso Negado',
                html: <?= json_encode($errorPermissaoMsg) ?>,
                allowOutsideClick: false,
                confirmButtonColor: '#758da6',
                confirmButtonText: 'Entendi',
                customClass: {
                    icon: 'my-sw-icon'
                }
            })<?= $isBlockedPagUnica ? '.then(() => { window.location.href = "' . base_url('auth') . '"; })' : '' ?>;
        });
    </script>
    <?php endif; ?>
</body>
</html>
