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
    <!-- new sax end sidebar-->
    <style>
        /* OVERRIDE PARA AS ANIMAÇÕES DO MENU LATERAL */
        /* Sobrescreve a regra que desabilita transições apenas para os elementos do menu */
        body.page-loading .bg-dark-aside .nav-item,
        body.page-loading .bg-dark-aside .nav-item *,
        body.page-loading .bg-dark-aside .nav-item:hover,
        body.page-loading .bg-dark-aside .nav-item:hover * {
            -webkit-transition: all 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
            transition: all 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
        }

        body.page-loading .bg-dark-aside .nav-item img {
            -webkit-transition: all 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
            transition: all 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
        }

        body.page-loading .nav-item .tooltip-icon {
            -webkit-transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
            transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
        }

        /* Animações personalizadas para o login */
        @keyframes fadeIn {
            from {
                opacity: 0;
                transform: translateY(-20px);
            }

            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }

            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes fadeInScale {
            from {
                opacity: 0;
                transform: scale(0.95);
            }

            to {
                opacity: 1;
                transform: scale(1);
            }
        }

        @keyframes slideInLeft {
            from {
                opacity: 0;
                transform: translateX(-20px);
            }

            to {
                opacity: 1;
                transform: translateX(0);
            }
        }

        /* Aplicando animações aos elementos */
        .d-flex.flex-root {
            opacity: 0;
            animation: fadeIn 0.6s ease-out forwards;
        }

        .login-logo {
            opacity: 0;
            animation: fadeInUp 0.8s ease-out forwards 0.2s;
            text-align: left !important;
        }

        .login-form {
            opacity: 0;
            animation: fadeInScale 0.8s ease-out forwards 0.4s;
        }

        .justify-content-between {
            opacity: 0;
            animation: slideInLeft 0.8s ease-out forwards;
        }

        .btn-entrar {
            transition: all 0.3s ease;
            transform: translateY(0);
        }

        .btn-entrar:hover {
            transform: translateY(-3px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
        }

        .form-control {
            transition: all 0.3s ease;
            border-color: #ced4da;
        }

        .form-control:focus {
            border-color: #758da6;
            box-shadow: 0 0 0 0.2rem rgba(117, 141, 166, 0.25);
        }

        .title-transition {
            transition: all 0.4s cubic-bezier(0.68, -0.55, 0.27, 1.55);
        }

        .admin-title {
            color: #F64E60 !important;
        }

        .title-slide {
            animation: slideIn 0.5s forwards;
        }

        @keyframes slideIn {
            0% {
                opacity: 0;
                transform: translateY(-20px);
            }

            100% {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .btn-icon {
            transition: all 0.4s ease;
            filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
        }

        .btn-icon-active {
            animation: iconBounce 0.6s;
        }

        @keyframes iconBounce {

            0%,
            100% {
                transform: scale(1);
            }

            30% {
                transform: scale(1.2);
            }

            60% {
                transform: scale(0.9);
            }
        }

        .admin-icon {
            animation: adminPulse 2s infinite;
        }

        .btn-entrar {
            background-color: #375265 !important;
            color: #fff !important;
            transition: all 0.3s ease;
        }

        .btn-entrar:hover {
            background-color: #fff !important;
            border: 1px solid #375265 !important;
            color: #375265 !important;
        }

        .checkbox-primary input[type="checkbox"]:checked+span {
            background-color: #375265;
            animation: checkPop 0.3s ease;
        }

        @keyframes checkPop {
            0% {
                transform: scale(1);
            }

            50% {
                transform: scale(1.15);
            }

            100% {
                transform: scale(1);
            }
        }

        input#login {
            text-transform: lowercase;
        }

        .footer-info {
            opacity: 0;
            animation: fadeIn 1s ease-out forwards 0.8s;
        }

        /* Tooltips personalizados */
        .form-group {
            position: relative;
        }

        .tooltip-custom {
            position: absolute;
            left: 100%;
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
            z-index: 9999;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
            margin-left: 10px;
        }

        .tooltip-custom:after {
            content: "";
            position: absolute;
            top: 50%;
            right: 100%;
            margin-top: -5px;
            width: 0;
            height: 0;
            border-width: 5px;
            border-style: solid;
            border-color: transparent #758da6 transparent transparent;
        }

        .form-group:hover .tooltip-custom {
            opacity: 1;
            visibility: visible;
        }

        .page-loading {
            transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1) !important;
        }

        /* Efeitos do menu lateral - MESMOS DO INDEX.PHP */
        .bg-dark-aside .nav-item {
            transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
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

        /* Tooltip personalizado - MESMO DO INDEX.PHP */
        .nav-item {
            position: relative;
        }

        .nav-item .tooltip-icon {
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
            z-index: 9999;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        }

        .nav-item .tooltip-icon:after {
            content: "";
            position: absolute;
            top: 50%;
            right: 100%;
            margin-top: -5px;
            width: 0;
            height: 0;
            border-width: 5px;
            border-style: solid;
            border-color: transparent #758da6 transparent transparent;
        }

        .nav-item:hover .tooltip-icon {
            opacity: 1;
            visibility: visible;
            z-index: 9999;
        }

        /* Efeito de pulse para o bloco de data - MESMO DO INDEX.PHP */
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

        /* Estilos para o botão de mostrar/ocultar senha - MELHORADO */
        .password-toggle {
            position: absolute;
            right: 15px;
            top: 50%;
            transform: translateY(-50%);
            background: transparent;
            border: none;
            color: #8a9fb1;
            cursor: pointer;
            font-size: 20px;
            padding: 8px;
            transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
            z-index: 10;
            width: 44px;
            height: 44px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 8px;
        }

        .password-toggle:hover {
            color: #375265;
            background-color: rgba(55, 82, 101, 0.08);
            transform: translateY(-50%) scale(1.05);
        }

        .password-toggle:active {
            transform: translateY(-50%) scale(0.95);
        }

        .password-toggle:focus {
            outline: none;
            box-shadow: 0 0 0 2px rgba(117, 141, 166, 0.25);
        }

        .password-toggle i {
            transition: all 0.3s cubic-bezier(0.68, -0.55, 0.27, 1.55);
            transform-origin: center;
        }

        .password-toggle:hover i {
            transform: scale(1.1);
        }

        .password-input-wrapper {
            position: relative;
            width: 50%;
        }

        @media (max-width: 991px) {
            .password-input-wrapper {
                width: 100%;
            }
            
            .password-toggle {
                right: 10px;
                font-size: 18px;
                width: 40px;
                height: 40px;
            }
        }

        .form-control.form-control-solid.h-auto.py-7.px-6.rounded-lg {
            padding-right: 60px !important;
        }

        /* Animação suave para a troca do ícone */
        @keyframes eyeBlink {
            0% {
                transform: scale(1);
                opacity: 1;
            }
            50% {
                transform: scale(0.8);
                opacity: 0.7;
            }
            100% {
                transform: scale(1);
                opacity: 1;
            }
        }

        .password-toggle.eye-changing i {
            animation: eyeBlink 0.4s ease;
        }

        /* Efeito de tooltip para o botão do olho */
        .password-toggle::after {
            content: "Mostrar senha";
            position: absolute;
            top: -40px;
            left: 50%;
            transform: translateX(-50%);
            background-color: #758da6;
            color: white;
            padding: 6px 10px;
            border-radius: 4px;
            font-size: 12px;
            white-space: nowrap;
            opacity: 0;
            visibility: hidden;
            transition: all 0.3s ease;
            z-index: 10000;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
            pointer-events: none;
        }

        .password-toggle::before {
            content: "";
            position: absolute;
            top: -10px;
            left: 50%;
            transform: translateX(-50%);
            width: 0;
            height: 0;
            border-left: 6px solid transparent;
            border-right: 6px solid transparent;
            border-top: 6px solid #758da6;
            opacity: 0;
            visibility: hidden;
            transition: all 0.3s ease;
            z-index: 10000;
            pointer-events: none;
        }

        .password-toggle:hover::after,
        .password-toggle:hover::before {
            opacity: 1;
            visibility: visible;
        }

        /* Empresa em que o usuário está entrando (instalação com várias empresas) */
        .empresa-login {
            display: flex;
            align-items: center;
            gap: 14px;
            padding: 14px 16px;
            margin-bottom: 1.5rem;
            background: #eef3f7;
            border: 1px solid #d5e1ea;
            border-left: 4px solid #375265;
            border-radius: 0.6rem;
        }

        .empresa-login-icone {
            flex: 0 0 auto;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background: #375265;
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 22px;
        }

        .empresa-login-dados {
            flex: 1 1 0;
            min-width: 0;
            line-height: 1.3;
        }

        .empresa-login-rotulo {
            display: block;
            font-size: 0.8rem;
            color: #5c7184;
        }

        .empresa-login-nome {
            display: block;
            font-size: 1.05rem;
            font-weight: 700;
            color: #1f2d3a;
            overflow-wrap: anywhere;
        }

        .empresa-login-cnpj {
            display: block;
            font-size: 0.8rem;
            color: #5c7184;
        }

        .empresa-login-trocar {
            flex: 0 0 auto;
            font-size: 0.85rem;
            font-weight: 600;
            color: #375265;
            border: 1px solid #375265;
            border-radius: 0.45rem;
            padding: 6px 10px;
            white-space: nowrap;
        }

        .empresa-login-trocar:hover {
            background: #375265;
            color: #fff;
            text-decoration: none;
        }

        @media (max-width: 575px) {
            .empresa-login {
                flex-wrap: wrap;
            }

            .empresa-login-trocar {
                width: 100%;
                text-align: center;
            }
        }
    </style>
</head>

<body id="kt_body" class="header-fixed header-mobile-fixed aside-enabled aside-fixed aside-minimize-hoverable page-loading">
    <div class="d-flex flex-column flex-root justify-content-center">
        <div class="login login-2 login-signin-on d-flex flex-column flex-lg-row flex-column-fluid" id="kt_login">
            <!-- sidebar left start -->
            <div class="justify-content-between py-9 px-7 py-lg-13 px-lg-15 align-items-center d-flex" style="z-index: 999;">
                <div class="bg-dark-aside py-10 px-4 w-100 h-100 d-flex justify-content-center align-items-center">
                    <ul class="nav flex-column text-center">
                        <li class="nav-item">
                            <a class="nav-link active" aria-label="Home" title="Home" href="/">
                                <img src="/login2/images/icons/iconHome.png" class="img-responsive max-w-30px">
                            </a>
                            <span class="tooltip-icon">Home</span>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" title="Suporte Técnico" aria-label="Suporte Técnico" target="_blank" href="https://api.whatsapp.com/send?phone=554431234653">
                                <img src="/login2/images/icons/iconChat.png" class="img-responsive max-w-30px">
                            </a>
                            <span class="tooltip-icon">Suporte Técnico</span>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link restrito" aria-label="Solicitar acesso restrito" title="Solicitar acesso restrito" href="javascript:void(0)" onclick="ChangeAdmin()">
                                <img src="/login2/images/icons/iconUnlock.png" class="img-responsive max-w-30px btn-icon">
                            </a>
                            <span class="tooltip-icon">Acesso Restrito</span>
                        </li>
                        <li class="nav-item my-10 l-none" aria-label="Data atual" title="Data atual">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo date("d") ?></h3>
                            <hr class="m-0 border-white">
                            <h3 class="m-0 text-white font-size-h3 font-size-h3-lg font-weight-light" style="cursor: default !important;"><?php echo strtoupper(date("M")) ?></h3>
                            <hr class="m-0 border-white">
                            <h2 class="m-0 text-white font-size-h2 font-size-h2-lg font-weight-boldest" style="cursor: default !important;"><?php echo date("Y") ?></h2>
                        </li>
                        <li class="nav-item l-none">
                            <a class="nav-link" target="_blank" title="Ajuda/Wiki" arial-label="Ajuda/Wiki" href="https://www.xkeysti.com.br/wiki/">
                                <img src="/login2/images/icons/iconInfo.png" class="img-responsive max-w-30px">
                            </a>
                            <span class="tooltip-icon">Ajuda/Wiki</span>
                        </li>
                    </ul>
                </div>
            </div>
            <!-- sidebar left end -->
            <div class="content order-1 order-lg-2 d-flex flex-column w-100 py-20 px-15 justify-content-center align-items-left">
                <!-- logo start -->
                <a href="#" class="pt-2 login-logo">
                    <img src="/imgs/xkey-01.png" class="max-h-130px" alt="" />
                </a>
                <!-- logo end -->
                <!-- login body start -->
                <div class="d-flex flex-column-fluid flex-column">
                    <?php if (!empty($multi_empresa) && empty($empresa)) : ?>
                    <!-- Várias empresas na instalação: primeiro o CNPJ, guardado no navegador para o próximo login -->
                    <div class="login-form login-signin py-11">
                        <form action="<?= base_url('auth/empresa') ?>" method="post" id="formEmpresa">
                            <?= csrf_field() ?>
                            <div class="pb-8">
                                <h2 id="headForm" class="text-dark font-size-h2 font-size-h1-lg font-weight-boldest">Seja bem vindo</h2>
                                <p class="text-dark font-size-base">Informe o CNPJ da empresa para acessar</p>
                            </div>
                            <?php if (!empty(session()->getFlashdata('error'))) : ?>
                                <div class="alert alert-danger alert-dismissible form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50">
                                    <button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>
                                    <?= esc(session()->getFlashdata('error')) ?>
                                </div>
                            <?php endif; ?>
                            <div class="form-group">
                                <input type="text" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50" id="cnpj" name="cnpj"
                                    placeholder="CNPJ da empresa" value="<?= esc(empresa_formatar_cnpj((string) old('cnpj'))) ?>"
                                    autocapitalize="characters" autocomplete="off" inputmode="text" maxlength="18" required>
                                <small id="avisoCnpj" class="form-text text-muted" style="display: none">Informe primeiro o CNPJ da empresa; depois escolha o acesso restrito.</small>
                            </div>
                            <div class="text-center pt-2">
                                <button type="submit" class="btn-entrar btn btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Continuar</button>
                            </div>
                        </form>
                    </div>
                    <?php elseif ($troca = session()->get('troca_senha')) : ?>
                    <!-- Troca obrigatória da senha: vencida ou em branco (primeiro acesso), antes de entrar -->
                    <div class="login-form login-signin py-11">
                        <form action="<?= base_url('auth/trocar_senha') ?>" method="post" autocomplete="off" id="formTrocaSenha">
                            <?= csrf_field() ?>
                            <div class="pb-8">
                                <h2 class="text-dark font-size-h2 font-size-h1-lg font-weight-boldest"><?= $troca['motivo'] === 'inicial' ? 'Primeiro acesso' : 'Senha vencida' ?></h2>
                                <p class="text-dark font-size-base"><?= $troca['motivo'] === 'inicial' ? 'Crie a sua senha para entrar.' : 'A sua senha expirou. Crie uma senha nova para entrar.' ?></p>
                            </div>
                            <?php if (!empty(session()->getFlashdata('erro_troca'))) : ?>
                                <div class="alert alert-danger form-control-solid h-auto py-5 px-6 rounded-lg w-lg-50"><?= esc(session()->getFlashdata('erro_troca')) ?></div>
                            <?php endif; ?>
                            <div class="form-group">
                                <input type="text" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50" value="<?= esc($troca['usuario'], 'attr') ?>" aria-label="Usuário" disabled>
                            </div>
                            <?php if ($troca['motivo'] !== 'inicial') : ?>
                                <div class="form-group">
                                    <input type="password" name="senha_atual" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50" placeholder="Senha atual" autocomplete="current-password" required>
                                </div>
                            <?php endif; ?>
                            <div class="form-group">
                                <input type="password" name="senha_nova" id="senha_nova" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50" placeholder="Senha nova" autocomplete="new-password" required autofocus>
                            </div>
                            <div class="form-group">
                                <input type="password" name="confirmacao" id="confirmacao" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50" placeholder="Repita a senha nova" autocomplete="new-password" required>
                            </div>
                            <p class="text-muted w-lg-50"><?= !empty($troca['forte']) ? 'Use 8 ou mais caracteres, com pelo menos 1 número e 1 caractere especial (por exemplo ! @ # $ %).' : 'A senha não pode ficar em branco.' ?> A senha nova vale no SAX Web, no aplicativo e no SAX desktop.</p>
                            <div class="text-center pt-2">
                                <button type="submit" class="btn-entrar btn btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Gravar senha</button>
                                <button type="submit" name="cancelar" value="1" class="btn btn-link w-lg-50" formnovalidate>Voltar ao login</button>
                            </div>
                        </form>
                    </div>
                    <?php else : ?>
                    <div class="login-form login-signin py-11">
                        <form action="<?= base_url('auth/check') ?>" method="post">
                            <?= csrf_field() ?>
                            <input type="hidden" id="modo" name="modo" value="">
                            <input type="hidden" id="mobile" name="mobile">
                            <div class="pb-8">
                                <h2 id="headForm" class="text-dark font-size-h2 font-size-h1-lg font-weight-boldest">Seja bem vindo</h2>
                                <p class="text-dark font-size-base">Informe seus dados de acesso para efetuar login</p>
                            </div>
                            <?php if (!empty(session()->getFlashdata('error'))) : ?>
                                <div class="alert alert-danger alert-dismissible form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50">
                                    <button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>
                                    <?= session()->getFlashdata('error') ?>
                                </div>
                            <?php endif; ?>
                            <?php if (!empty(session()->getFlashdata('sucesso'))) : ?>
                                <div class="alert alert-success form-control-solid h-auto py-5 px-6 rounded-lg w-lg-50"><?= esc(session()->getFlashdata('sucesso')) ?></div>
                            <?php endif; ?>
                            <?php if (!empty($empresa)) : ?>
                                <div class="empresa-login w-lg-50" role="status">
                                    <span class="empresa-login-icone" aria-hidden="true"><i class="la la-building"></i></span>
                                    <div class="empresa-login-dados">
                                        <span class="empresa-login-rotulo">Você está entrando em</span>
                                        <strong class="empresa-login-nome"><?= esc($empresa['nome'] ?: empresa_formatar_cnpj($empresa['cnpj'])) ?></strong>
                                        <span class="empresa-login-cnpj">CNPJ <?= esc(empresa_formatar_cnpj($empresa['cnpj'])) ?></span>
                                    </div>
                                    <a class="empresa-login-trocar" href="<?= base_url('auth/trocar_empresa') ?>" title="Entrar em outra empresa">
                                        <i class="la la-exchange-alt"></i> Trocar empresa
                                    </a>
                                </div>
                            <?php endif; ?>
                            <input type="hidden" value="{{session('uri')}}" name="uri">
                            <div class="form-group">
                                <input type="text"
                                    class="form-control form-control-solid h-auto py-7 px-6 rounded-lg w-lg-50 <?php if (!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" id="login" name="login" placeholder="Usuário" autocapitalize="off" value="<?= esc((string) old('login'), 'attr') ?>">
                                <div class="invalid-feedback">
                                    <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "login") : '' ?>
                                </div>
                            </div>
                            <div class="form-group">
                                <div class="password-input-wrapper">
                                    <input type="password" name="password" id="password" class="form-control form-control-solid h-auto py-7 px-6 rounded-lg <?php if (!empty(session()->getFlashdata('validation'))) : ?>is-invalid<?php endif ?>" placeholder="Senha">
                                    <button type="button" class="password-toggle" id="togglePassword" aria-label="Mostrar senha" tabindex="-1">
                                        <i class="la la-eye"></i>
                                    </button>
                                </div>
                                <div class="invalid-feedback">
                                    <?= !empty(session()->getFlashdata('validation')) ? display_error(session()->getFlashdata('validation'), "password") : '' ?>
                                </div>
                            </div>
                            <label class="checkbox checkbox-inline checkbox-primary">
                                <input type="checkbox" id="remember" name="remember" class="form-check-input" <?php if (old('remember')) : ?> checked <?php endif ?>>
                                <span></span>
                                <b style="margin-left: 3px;">Lembrar-me</b>
                            </label>
                            <div class="text-center pt-2">
                                <button type="submit" class="btn-entrar btn btn-block font-weight-bolder font-size-h6 px-8 py-4 my-3 w-lg-50">Entrar</button>
                            </div>
                            <div class="text-center pt-2">
                            </div>
                        </form>
                    </div>
                    <?php endif; ?>
                    <?php if (empty($multi_empresa) || !empty($empresa)) : ?>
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
                    <?php endif; ?>
                </div>
                <!-- login body end -->
                <!-- footer info start -->
                <div class="login-form login-forgot pt-11 footer-info">
                    <p class="text-dark font-size-base">Av. Carneiro Leão, 294 - Sala 302 - Zona 01 | Tel. (44) 3026-0038 | Maringá/PR | CEP: 87014-010</p>
                    <h5 class="text-dark font-size-base font-weight-bold">
                        <a href="https://www.xkeysti.com.br" target="_blank" class="text-dark">www.xkeysti.com.br</a> |
                        <a href="mailto:contato@xkeysti.com.br" class="text-dark">contato@xkeysti.com.br</a>
                    </h5>
                </div>
                <!-- footer info end -->
            </div>
        </div>
    </div>
    <script>
        function ChangeAdmin() {
            // Várias empresas: o acesso restrito também precisa da empresa, informada antes
            if (!document.getElementById('modo')) {
                document.getElementById('avisoCnpj').style.display = '';
                document.getElementById('cnpj').focus();
                return;
            }
            const imgElement = document.querySelector('.restrito img');
            const headForm = document.getElementById('headForm');
            const loginField = document.getElementById('login');
            const restritoBtn = document.querySelector('.restrito');
            imgElement.classList.add('btn-icon');
            headForm.classList.add('title-transition');
            imgElement.classList.add('btn-icon-active');
            headForm.style.opacity = '0';
            headForm.style.transform = 'translateY(20px)';
            setTimeout(() => {
                const isAdminMode = document.getElementById('modo').value === '';
                if (isAdminMode) {
                    document.getElementById('modo').value = 'admin';
                    imgElement.src = '/login2/images/icons/iconLock.png';
                    headForm.innerText = 'Acesso restrito';
                    headForm.classList.add('admin-title');
                    loginField.placeholder = 'E-mail';
                    imgElement.classList.add('admin-icon');
                } else {
                    document.getElementById('modo').value = '';
                    imgElement.src = '/login2/images/icons/iconUnlock.png';
                    headForm.innerText = 'Seja bem vindo';
                    headForm.classList.remove('admin-title');
                    loginField.placeholder = 'Usuário';
                    imgElement.classList.remove('admin-icon');
                }
                headForm.classList.add('title-slide');
                headForm.style.opacity = '1';
                headForm.style.transform = 'translateY(0)';
                setTimeout(() => {
                    imgElement.classList.remove('btn-icon-active');
                    headForm.classList.remove('title-slide');
                }, 600);
            }, 200);
        }

        function WindowSize() {
            if (window.innerWidth < 990) {
                let navItens = document.getElementsByClassName('l-none')
                for (let i = 0; i < navItens.length; i++) {
                    navItens[i].style = "display:none"
                }
                document.getElementsByClassName('nav')[0].style = "display: ruby"
                document.getElementsByClassName('bg-dark-aside')[0].style = "padding: 0 !important"
                if (document.getElementById('mobile')) document.getElementById('mobile').value = 'mobile'
            } else {
                let navItens = document.getElementsByClassName('l-none')
                for (let i = 0; i < navItens.length; i++) {
                    navItens[i].removeAttribute('style')
                }
                document.getElementsByClassName('nav')[0].removeAttribute('style')
                document.getElementsByClassName('bg-dark-aside')[0].removeAttribute('style')
                if (document.getElementById('mobile')) document.getElementById('mobile').value = ''
            }
        }

        // Função para mostrar/ocultar senha com animações
        function togglePasswordVisibility() {
            const passwordInput = document.getElementById('password');
            const toggleButton = document.getElementById('togglePassword');
            const icon = toggleButton.querySelector('i');
            
            // Adiciona classe para animação
            toggleButton.classList.add('eye-changing');
            
            // Altera o tipo do input com delay para sincronizar com animação
            setTimeout(() => {
                if (passwordInput.type === 'password') {
                    passwordInput.type = 'text';
                    icon.classList.remove('la-eye');
                    icon.classList.add('la-eye-slash');
                    toggleButton.setAttribute('aria-label', 'Ocultar senha');
                    toggleButton.style.color = '#375265';
                } else {
                    passwordInput.type = 'password';
                    icon.classList.remove('la-eye-slash');
                    icon.classList.add('la-eye');
                    toggleButton.setAttribute('aria-label', 'Mostrar senha');
                    toggleButton.style.color = '#8a9fb1';
                }
                
                // Foca no input após alterar
                passwordInput.focus();
            }, 150);
            
            setTimeout(() => {
                toggleButton.classList.remove('eye-changing');
            }, 400);
        }

        // Redireciona o foco e envio para o botão Entrar ao pressionar Enter
        function handlePasswordKeydown(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const btnEntrar = document.querySelector('.btn-entrar');
                if (btnEntrar) {
                    btnEntrar.focus();
                    btnEntrar.click();
                }
            }
        }

        // Máscara 00.000.000/0000-00 (aceita letras nas 12 primeiras posições: CNPJ alfanumérico)
        function mascararCnpj(valor) {
            const c = valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
            const partes = [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8), c.slice(8, 12), c.slice(12, 14)];
            let texto = partes[0];
            if (partes[1]) texto += '.' + partes[1];
            if (partes[2]) texto += '.' + partes[2];
            if (partes[3]) texto += '/' + partes[3];
            if (partes[4]) texto += '-' + partes[4];
            return texto;
        }

        document.addEventListener('DOMContentLoaded', () => {
            WindowSize();

            const cnpjInput = document.getElementById('cnpj');
            if (cnpjInput) {
                cnpjInput.addEventListener('input', () => { cnpjInput.value = mascararCnpj(cnpjInput.value); });
                setTimeout(() => cnpjInput.focus(), 300);
            }

            // Adicionar evento ao botão de mostrar/ocultar senha
            const toggleButton = document.getElementById('togglePassword');
            const passwordInput = document.getElementById('password');
            const loginInput = document.getElementById('login');
            
            if (toggleButton) {
                toggleButton.addEventListener('click', togglePasswordVisibility);
            }
            
            if (loginInput) {
                loginInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        if (passwordInput && !passwordInput.value) {
                            e.preventDefault();
                            passwordInput.focus();
                        } else {
                            e.preventDefault();
                            const btnEntrar = document.querySelector('.btn-entrar');
                            if (btnEntrar) {
                                btnEntrar.focus();
                                btnEntrar.click();
                            }
                        }
                    }
                });
            }

            if (passwordInput) {
                // Adiciona evento de keydown para o input de senha
                passwordInput.addEventListener('keydown', handlePasswordKeydown);
                
                // Adiciona evento para focar no input quando página carrega
                setTimeout(() => {
                    if (!passwordInput.value) {
                        document.getElementById('login')?.focus();
                    }
                }, 500);
            }
        });

        window.addEventListener('resize', function(event) {
            WindowSize();
        }, true);
    </script>
    <?php if (session()->getFlashdata('error_permissao')): ?>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            Swal.fire({
                icon: 'error',
                title: 'Acesso Negado',
                html: <?= json_encode(session()->getFlashdata('error_permissao')) ?>,
                allowOutsideClick: false,
                confirmButtonColor: '#758da6',
                confirmButtonText: 'Entendi'
            });
        });
    </script>
    <?php endif; ?>
</body>

</html>