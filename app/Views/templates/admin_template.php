<!DOCTYPE html>
<?php /* Tamanho das letras do usuário já no <html> (Fonte_helper.php), antes de desenhar a página */ ?>
<html lang="pt-br"<?= atributos_tamanho_fonte() ?>>

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <?= $this->include('includes/tamanho_fonte_head') ?>
    <?= $this->include('includes/tema_escuro') ?>
    <link rel="icon" href="<?= base_url() ?>/maestriatech-icone.png">
    <title>Maestria ERP | <?= $pagetitle ?></title>

    <!-- Google Font: Source Sans Pro -->
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,400i,700&display=fallback">
    <!-- Font Awesome Icons -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/fontawesome-free/css/all.min.css">
    <!-- IonIcons -->
    <link rel="stylesheet" href="https://code.ionicframework.com/ionicons/2.0.1/css/ionicons.min.css">
    <!-- Theme style -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/select2/css/select2.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/adminlte.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/styles.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/telas.css?<?= @filemtime(FCPATH . 'dist/css/telas.css') ?>">
    <!-- Visual das telas (padrão desde 01/11/2026): escopado em body.tela-nova, sempre depois de telas.css -->
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/telas_nova.css?<?= @filemtime(FCPATH . 'dist/css/telas_nova.css') ?>">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/menu_lateral.css?<?= @filemtime(FCPATH . 'dist/css/menu_lateral.css') ?>"><!-- Visual do menu lateral -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.5.0/font/bootstrap-icons.min.css">
    <?php
    if (isset($styles)) {
        foreach ($styles as $style) {
            echo '<link rel="stylesheet" href="' . base_url($style) . '">';
        }
    }
    ?>

    <!-- Datatables -->
    <link rel="stylesheet" href="<?= base_url('plugins/datatables-bs4/css/dataTables.bootstrap4.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('plugins/datatables-responsive/css/responsive.bootstrap4.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('plugins/datatables-buttons/css/buttons.bootstrap4.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('plugins/bootstrap-datepicker/css/bootstrap-datepicker.min.css') ?>">
    <!-- BS Stepper -->
    <link rel="stylesheet" href="../../plugins/bs-stepper/css/bs-stepper.min.css">
    <!-- BS-Stepper -->
    <script src="../../plugins/bs-stepper/js/bs-stepper.min.js"></script>
    <!-- Dropzone import  -->
    <script src="https://unpkg.com/dropzone@5/dist/min/dropzone.min.js"></script>
    <link rel="stylesheet" href="https://unpkg.com/dropzone@5/dist/min/dropzone.min.css" type="text/css" />

    <!-- Comprimir Fotos -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/compressorjs/1.2.1/compressor.min.js"></script>
    <!-- Sweet Alert 2 -->
    <link href=" https://cdn.jsdelivr.net/npm/sweetalert2@11.7.5/dist/sweetalert2.min.css " rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/promise-polyfill@8/dist/polyfill.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <!-- Toastr -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.css" integrity="sha512-3pIirOrwegjM6erE5gPSwkUzO+3cTjpnV9lexlNZqvupR64iZBnOOTiiLPb9M36zpMScbmUNIcHUqKD47M719g==" crossorigin="anonymous" referrerpolicy="no-referrer" />

    <style>
        /* Dropdown de Usuário Moderno - Transições Melhoradas */
        .navbar .dropdown-menu {
            border: none;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
            padding: 0;
            min-width: 280px;
            overflow: hidden;
            margin-top: 8px;
            border: 1px solid rgba(0, 0, 0, 0.08);
            opacity: 0;
            transform: translateY(-15px) scale(0.95);
            transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
            pointer-events: none;
            display: block !important;
        }

        .navbar .dropdown-menu.show {
            opacity: 1;
            transform: translateY(0) scale(1);
            pointer-events: all;
        }

        .navbar .dropdown-toggle {
            display: flex;
            align-items: center;
            padding: 8px 16px;
            border-radius: 8px;
            transition: all 0.3s ease;
            border: 1px solid transparent;
            text-decoration: none;
        }

        .navbar .dropdown-toggle:hover {
            background-color: rgba(0, 0, 0, 0.05);
            border-color: rgba(0, 0, 0, 0.1);
            text-decoration: none;
        }

        /* REMOVER SETA PADRÃO DO BOOTSTRAP */
        .navbar .nav-item.dropdown .dropdown-toggle::after {
            display: none !important;
        }

        .user-avatar-mini {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            overflow: hidden;
            margin-right: 10px;
            border: 2px solid #516480;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .user-avatar-mini img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        .user-avatar-mini .default-avatar {
            color: #333;
            font-size: 0.875rem;
        }

        .user-info-header {
            display: flex;
            align-items: center;
        }

        .username-mini {
            font-weight: 600;
            color: #333;
            font-size: 0.875rem;
            margin-right: 8px;
        }

        .dropdown-arrow {
            color: #6E86A9;
            transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
            font-size: 0.75rem;
        }

        /* Conteúdo expandido do dropdown */
        .dropdown-user-content {
            padding: 0;
        }

        .user-profile-section {
            background: #516480;
            padding: 20px;
            text-align: center;
            color: white;
        }

        .user-avatar-large {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            overflow: hidden;
            margin: 0 auto 12px;
            border: 3px solid rgba(255, 255, 255, 0.3);
            background: rgba(255, 255, 255, 0.2);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .user-avatar-large img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        .user-avatar-large .default-avatar-large {
            color: rgba(255, 255, 255, 0.8);
            font-size: 2.25rem;
        }

        .user-fullname {
            font-size: 1.125rem;
            font-weight: 600;
            margin-bottom: 4px;
        }

        .user-email {
            font-size: 0.875rem;
            opacity: 0.9;
        }

        .dropdown-options {
            padding: 15px 0;
        }

        .dropdown-option {
            display: flex;
            align-items: center;
            padding: 12px 20px;
            color: #333;
            text-decoration: none;
            transition: all 0.3s ease;
            border: none;
            background: none;
            width: 100%;
            text-align: left;
        }

        .dropdown-option:hover {
            background-color: #f8f9fa;
            color: #6E86A9;
            text-decoration: none;
            transform: translateX(5px);
        }

        .dropdown-option i {
            margin-right: 12px;
            width: 20px;
            text-align: center;
            color: #6c757d;
            transition: color 0.3s ease;
        }

        .dropdown-option:hover i {
            color: #516480;
        }

        .dropdown-divider {
            height: 1px;
            background-color: #e9ecef;
            margin: 8px 0;
        }

        .dropdown-option.logout {
            color: #dc3545;
        }

        .dropdown-option.logout:hover {
            background-color: #fff5f5;
            color: #dc3545;
            transform: translateX(5px);
        }

        .dropdown-option.logout i {
            color: #dc3545;
        }

        /* Botão de ocultar/mostrar o menu lateral (ícone + texto do que o clique faz) */
        .main-header .botao-menu-lateral {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            height: 36px;
            margin-top: 2px;
            padding: 0 12px !important;
            border: 1px solid #d7dde4;
            border-radius: 8px;
            color: #1e1d3f !important;
            font-weight: 600;
            font-size: 0.875rem;
            line-height: 1;
            white-space: nowrap;
            transition: background-color .2s ease, border-color .2s ease;
        }
        .main-header .botao-menu-lateral:hover,
        .main-header .botao-menu-lateral:focus-visible {
            background-color: #eef3f7;
            border-color: #1e1d3f;
        }
        .main-header .botao-menu-lateral .botao-menu-icone {
            width: 14px;
            text-align: center;
            font-size: 0.9375rem;
        }
        /* No celular só o ícone e um texto curto */
        @media (max-width: 575.98px) {
            .main-header .botao-menu-lateral { padding: 0 10px !important; }
        }

        /* Empresa conectada, ao lado do botão do menu lateral (mesmo visual do topo da tela de módulos) */
        /* .navbar-nav .nav-item no seletor: o AdminLTE zera a margem de .main-header .navbar-nav .nav-item */
        .main-header .navbar-nav .nav-item.empresa-conectada {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            height: 36px;
            margin: 2px 0 0 18px;
            color: #5b6b7c;
            font-size: 0.8125rem;
            min-width: 0;
            max-width: 40vw;
            white-space: nowrap;
        }
        .main-header .empresa-conectada i { color: #8796a5; }
        .main-header .empresa-conectada span { overflow: hidden; text-overflow: ellipsis; }
        @media (max-width: 767.98px) {
            .main-header .navbar-nav .nav-item.empresa-conectada { display: none; }
        }

        /* Estilos para o modal modernizado */
        .modal-icon-container {
            width: 50px;
            height: 50px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.2);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .password-strength .progress {
            border-radius: 3px;
            background-color: #e9ecef;
        }

        .password-requirements {
            border-left: 3px solid #516480;
            ;
        }

        .toggle-password {
            border-left: none !important;
        }

        .input-group-text {
            transition: all 0.3s ease;
        }

        .form-control:focus+.input-group-prepend .input-group-text {
            border-color: #516480;
            ;
        }

        #btnAltSenhaSalvar:hover {
            background: #6E86A9;
        }
    </style>

    <?php
    if (isset($styles)) {
        foreach ($styles as $style) {
            echo '<link rel="stylesheet" href="' . base_url($style) . '">';
        }
    }
    ?>
    <?php
        $sessToken = session()->get('token') ?? ($_SESSION['token'] ?? '');
    ?>
    <script>
        var base_url = '<?= rtrim(base_url(), '/') ?>';
        if (window.location.protocol === 'http:' && base_url.indexOf('https://') === 0) {
            base_url = base_url.replace('https://', 'http://');
        }
        var is_pag_unica = <?= !empty(session()->get('user_data')['pag_unica']) ? 'true' : 'false' ?>;
        var session_token = <?= json_encode($sessToken) ?>;
        if (session_token) {
            try {
                localStorage.setItem("x-access-token", session_token);
            } catch (e) {}
        }
        // URL da API com a empresa logada e token-api-sax (lidos por dist/js/api_config.js; ver Empresa_helper.php)
        window.SAX_API = <?= json_encode(['url' => api_url_empresa(true), 'token' => api_token(), 'empresa' => empresa_cnpj()]) ?>;
    </script>
    <?= $this->include('includes/inatividade') ?>
</head>
<!--
`body` tag options:

    Apply one or more of the following classes to to the body tag
    to get the desired effect

    * sidebar-collapse
    * sidebar-mini
-->

<?php $is_pag_unica = session()->get('user_data')['pag_unica'] ?? false; ?>
<body class="hold-transition tela-nova <?= $is_pag_unica ? 'layout-top-nav' : 'sidebar-mini layout-fixed' ?>">
    <script>
        (function() {
            try {
                if (window.innerWidth >= 992 && localStorage.getItem('sidebar_collapsed') === 'true') {
                    document.body.classList.add('sidebar-collapse');
                }
            } catch (e) {}
        })();
    </script>
    <div class="wrapper">
        <!-- Navbar -->
        <nav class="main-header navbar navbar-expand navbar-white navbar-light">
            <!-- Left navbar links -->
            <ul class="navbar-nav">
                <?php if(!$is_pag_unica): ?>
                <li class="nav-item">
                    <?php /* Botão de ocultar/mostrar o menu lateral: ícone + texto do que o clique faz (o texto é trocado pelo script conforme o estado) */ ?>
                    <a class="nav-link botao-menu-lateral" data-widget="pushmenu" href="#" role="button" id="hamburgerButton" title="Ocultar o menu lateral" aria-label="Ocultar o menu lateral" aria-expanded="true">
                        <i class="fas fa-angle-double-left botao-menu-icone" aria-hidden="true"></i>
                        <span class="botao-menu-texto">Ocultar menu</span>
                    </a>
                </li>
                <?php endif; ?>
                <?php /* Empresa conectada (a do CNPJ do login, na sessão), ao lado do botão do menu lateral */ ?>
                <?php $empresaNome = trim((string) (session()->get('empresa')['nome'] ?? '')); ?>
                <?php if ($empresaNome !== ''): ?>
                <li class="nav-item empresa-conectada" title="Empresa conectada: <?= esc($empresaNome, 'attr') ?>">
                    <i class="fas fa-building" aria-hidden="true"></i>
                    <span><?= esc($empresaNome) ?></span>
                </li>
                <?php endif; ?>
                <?php /*
                <li class="nav-item">
                    <a class="nav-link" href="https://app.powerbi.com/reportEmbed?reportId=49a2f6eb-ed24-4f2d-b74d-819f6105d087&appId=921620f6-bae1-463e-a108-9485179c113f&autoAuth=true&ctid=659894bd-dc39-4e5a-b7c1-7ab8ed5d16f2&config=eyJjbHVzdGVyVXJsIjoiaHR0cHM6Ly93YWJpLWJyYXppbC1zb3V0aC1iLXByaW1hcnktcmVkaXJlY3QuYW5hbHlzaXMud2luZG93cy5uZXQvIn0%3D" target="_blank" role="button"><i class="fab fa-windows"></i> Power BI</a>
                </li>
                */ ?>
            </ul>

            <!-- Right navbar links -->
            <ul class="navbar-nav ml-auto">
                <!-- Tema claro/escuro (includes/tema_escuro.php): sol no claro, lua no escuro -->
                <li class="nav-item">
                    <a class="nav-link" href="#" role="button" data-acao="alternar-tema" title="Tema claro ativo: clique para usar o tema escuro" aria-label="Tema claro ativo: clique para usar o tema escuro">
                        <i class="fas fa-sun" aria-hidden="true"></i>
                    </a>
                </li>
                <!-- Notificações (public/dist/js/helpers/notificacoes.js): relatórios em segundo plano e avisos do sistema -->
                <li class="nav-item dropdown notificacoes" id="notificacoes">
                    <a class="nav-link" data-toggle="dropdown" href="#" role="button" aria-haspopup="true" aria-expanded="false" aria-label="Notificações" title="Notificações">
                        <i class="far fa-bell"></i>
                        <span class="badge badge-danger navbar-badge d-none" id="notificacoes_qtd"></span>
                    </a>
                    <div class="dropdown-menu dropdown-menu-lg dropdown-menu-right notificacoes-menu">
                        <div class="notificacoes-topo">
                            <strong>Notificações</strong>
                            <button type="button" class="btn btn-link btn-sm p-0" id="notificacoes_lidas">Marcar todas como lidas</button>
                        </div>
                        <div class="notificacoes-lista" id="notificacoes_lista"><p class="notificacoes-vazio">Carregando…</p></div>
                    </div>
                </li>
                <li class="nav-item dropdown user-dropdown">
                    <a class="nav-link dropdown-toggle" data-toggle="dropdown" href="#" role="button" aria-haspopup="true" aria-expanded="false">
                        <div class="user-info-header">
                            <div class="user-avatar-mini">
                                <?php if (isset(session()->get('user_data')['foto']) && !empty(session()->get('user_data')['foto'])): ?>
                                    <img src="<?= base_url(session()->get('user_data')['foto']) ?>" alt="<?= session()->get('user_data')['nome'] ?? 'Usuário' ?>">
                                <?php else: ?>
                                    <i class="fas fa-user default-avatar"></i>
                                <?php endif; ?>
                            </div>
                            <span class="username-mini"><?= current(explode(' ', @session()->get('user_data')['nome'] ?? 'Usuário')) ?></span>
                            <i class="fas fa-chevron-down dropdown-arrow"></i>
                        </div>
                    </a>
                    <div class="dropdown-menu dropdown-menu-right">
                        <div class="dropdown-user-content">
                            <div class="user-profile-section">
                                <div class="user-avatar-large">
                                    <?php if (isset(session()->get('user_data')['foto']) && !empty(session()->get('user_data')['foto'])): ?>
                                        <img src="<?= base_url(session()->get('user_data')['foto']) ?>" alt="<?= session()->get('user_data')['nome'] ?? 'Usuário' ?>">
                                    <?php else: ?>
                                        <i class="fas fa-user default-avatar-large"></i>
                                    <?php endif; ?>
                                </div>
                                <div class="user-fullname"><?= session()->get('user_data')['nome'] ?? 'Usuário' ?></div>
                                <div class="user-email"><?= session()->get('user_data')['email'] ?? '' ?></div>
                            </div>
                            <div class="dropdown-options">
                                <a class="dropdown-option" href="<?= base_url('users/profile') ?>">
                                    <i class="fas fa-user"></i>
                                    <span>Perfil</span>
                                </a>
                                <a class="dropdown-option" href="javascript:void(0)" data-toggle="modal" data-target="#modalAltSenha">
                                    <i class="fas fa-key"></i>
                                    <span>Alterar Senha</span>
                                </a>
                                <?php /* dist/js/helpers/tamanho_fonte.js */ ?>
                                <button type="button" class="dropdown-option" data-acao="tamanho-fonte">
                                    <i class="fas fa-text-height"></i>
                                    <span>Tamanho das letras</span>
                                </button>
                                <div class="dropdown-divider"></div>
                                <button class="dropdown-option logout" onclick="Logout()">
                                    <i class="fas fa-sign-out-alt"></i>
                                    <span>Sair</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </li>
            </ul>
        </nav>
        <!-- /.navbar -->

        <?php if(!$is_pag_unica): ?>
        <!-- Main Sidebar Container -->
        <aside class="main-sidebar sidebar-dark-primary elevation-4">
            <!-- Brand Logo -->
            <a href="<?= base_url() ?>" class="brand-link">
                <img src="<?= base_url() ?>/dist/img/maestriatech-icone-branco.png" alt="MaestriaTech" class="brand-image" style="opacity: .8">
                <span class="brand-text font-weight-light"> <?= $pagetitle ?></span>
                <?php /* Módulo atual: aparece só com dist/css/menu_lateral.css (sem ele, fica oculto) */ ?>
                <span class="brand-modulo" style="display:none"><small>Maestria ERP</small><strong><?= esc(\App\Libraries\MapaTelas::modulos()[(int) session()->get('modulo')][0] ?? 'Módulos') ?></strong></span>
            </a>

            <!-- Sidebar -->
            <div class="sidebar">
                <?= $this->include('templates/admin_sidebar.php') ?>
            </div>
            <!-- /.sidebar -->
        </aside>
        <?php endif; ?>

        <!-- Content Wrapper. Contains page content -->
        <div class="content-wrapper">
            <?php $acessadoPor = session()->get('user_data')['acessado_por'] ?? null; ?>
            <?php if (!empty($acessadoPor) && is_array($acessadoPor)): ?>
                <div class="alert alert-warning mb-0 rounded-0 py-2" role="status" style="padding-left:16px;padding-right:16px;border-left:0;border-right:0;border-top:0">
                    <div class="container-fluid d-flex flex-wrap align-items-center justify-content-between" style="max-width:1440px;margin:0 auto;padding-left:8px;padding-right:8px;gap:.5rem">
                        <div class="small">
                            <i class="fas fa-user-secret mr-1" aria-hidden="true"></i>
                            Acessando como <b><?= esc((string) (session()->get('user_data')['nome'] ?? 'Colaborador')) ?></b>
                            (sessão iniciada por <b><?= esc((string) ($acessadoPor['nome'] ?? $acessadoPor['apelido'] ?? 'Supervisor')) ?></b>).
                            Alterações feitas aqui serão registradas no log em seu nome utilizando esta conta.
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-dark" onclick="Logout()">
                            <i class="fas fa-sign-out-alt mr-1" aria-hidden="true"></i>Sair desta conta
                        </button>
                    </div>
                </div>
            <?php endif; ?>
            <?= $this->renderSection('content') ?>
        </div>
        <!-- /.content-wrapper -->

        <!-- Control Sidebar -->
        <aside class="control-sidebar control-sidebar-dark">
            <!-- Control sidebar content goes here -->
        </aside>
        <!-- /.control-sidebar -->

        <!-- Main Footer -->
        <footer class="main-footer">
            <strong>Copyright &copy; <?= date('Y') ?>.</strong>
            All rights reserved.
            <div class="float-right d-none d-sm-inline-block">
                <b>MaestriaTech</b>
            </div>
        </footer>
    </div>
    <!-- ./wrapper -->

    <!-- Modal alt senha -->
    <div id="modalAltSenha" class="modal fade" role="dialog">
        <div class="modal-dialog modal-dialog-centered">
            <!-- Modal content-->
            <div class="modal-content">
                <div class="modal-header" style="background: #516480; border-bottom: none;">
                    <div class="d-flex align-items-center w-100">
                        <div class="modal-icon-container mr-3">
                            <i class="fas fa-key" style="color: white; font-size: 1.5rem;"></i>
                        </div>
                        <div>
                            <h4 class="modal-title mb-0" style="color: white; font-weight: 600;">Alterar Senha</h4>
                            <p class="mb-0" style="color: rgba(255,255,255,0.8); font-size: 0.875rem;">Atualize sua senha de acesso</p>
                        </div>
                    </div>
                    <button type="button" class="close" data-dismiss="modal" style="color: white; opacity: 0.8;">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="modal-body py-4">
                    <form id="change_pass_form">
                        <div class="form-group">
                            <label for="old_password" class="form-label">Senha Atual</label>
                            <div class="input-group">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-light border-right-0">
                                        <i class="fas fa-lock text-muted"></i>
                                    </span>
                                </div>
                                <input type="password" id="old_password" class="form-control border-left-0" placeholder="Digite sua senha atual">
                                <div class="input-group-append">
                                    <button class="btn btn-outline-secondary toggle-password" type="button" data-target="old_password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="oldp" class="text-danger mt-1 mb-0 small"></p>
                        </div>

                        <div class="form-group">
                            <label for="new_password" class="form-label">Nova Senha</label>
                            <div class="input-group">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-light border-right-0">
                                        <i class="fas fa-key text-muted"></i>
                                    </span>
                                </div>
                                <input type="password" id="new_password" class="form-control border-left-0" placeholder="Digite a nova senha">
                                <div class="input-group-append">
                                    <button class="btn btn-outline-secondary toggle-password" type="button" data-target="new_password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="password-strength mt-2">
                                <div class="progress" style="height: 4px;">
                                    <div class="progress-bar" role="progressbar" style="width: 0%"></div>
                                </div>
                                <small class="text-muted" id="password-strength-text">Força da senha</small>
                            </div>
                            <p id="newp" class="text-danger mt-1 mb-0 small"></p>
                        </div>

                        <div class="form-group">
                            <label for="repeat_password" class="form-label">Confirmar Nova Senha</label>
                            <div class="input-group">
                                <div class="input-group-prepend">
                                    <span class="input-group-text bg-light border-right-0">
                                        <i class="fas fa-redo text-muted"></i>
                                    </span>
                                </div>
                                <input type="password" id="repeat_password" class="form-control border-left-0" placeholder="Repita a nova senha">
                                <div class="input-group-append">
                                    <button class="btn btn-outline-secondary toggle-password" type="button" data-target="repeat_password">
                                        <i class="fas fa-eye"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="repeatp" class="text-danger mt-1 mb-0 small"></p>
                        </div>
                    </form>

                    <div class="password-requirements mt-3 p-3 bg-light rounded">
                        <h6 class="mb-2" style="font-size: 0.875rem; font-weight: 600;">Requisitos da senha:</h6>
                        <ul class="list-unstyled mb-0 small">
                            <li class="d-flex align-items-center mb-1">
                                <i class="fas fa-check-circle text-success mr-2" style="font-size: 0.75rem;"></i>
                                <span>Mínimo de 8 caracteres</span>
                            </li>
                            <li class="d-flex align-items-center mb-1">
                                <i class="fas fa-check-circle text-success mr-2" style="font-size: 0.75rem;"></i>
                                <span>Pelo menos uma letra maiúscula</span>
                            </li>
                            <li class="d-flex align-items-center mb-1">
                                <i class="fas fa-check-circle text-success mr-2" style="font-size: 0.75rem;"></i>
                                <span>Pelo menos um número</span>
                            </li>
                            <li class="d-flex align-items-center">
                                <i class="fas fa-check-circle text-success mr-2" style="font-size: 0.75rem;"></i>
                                <span>Pelo menos um caractere especial</span>
                            </li>
                        </ul>
                    </div>
                </div>
                <div class="modal-footer" style="border-top: 1px solid #e9ecef;">
                    <button type="button" class="btn btn-light" data-dismiss="modal" style="border-radius: 6px; padding: 8px 16px;">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="btnAltSenhaSalvar">
                        <i class="fas fa-save mr-2"></i>Salvar Alterações
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal alt senha Sucesso -->
    <div id="modalAltSenhaSuccess" class="modal fade" role="dialog">
        <div class="modal-dialog modal-dialog-centered modal-sm">
            <!-- Modal content-->
            <div class="modal-content text-center">
                <div class="modal-body py-4">
                    <div class="success-icon mb-3">
                        <i class="fas fa-check-circle" style="color: #28a745; font-size: 3rem;"></i>
                    </div>
                    <h5 class="mb-2" style="color: #28a745;">Sucesso!</h5>
                    <p class="mb-0">Senha alterada com sucesso!</p>
                </div>
                <div class="modal-footer justify-content-center" style="border-top: none;">
                    <button type="button" class="btn btn-success" data-dismiss="modal" style="border-radius: 6px; padding: 8px 20px;">
                        <i class="fas fa-check mr-2"></i>OK
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- REQUIRED SCRIPTS -->

    <!-- jQuery -->
    <script src="<?= base_url() ?>/plugins/jquery/jquery.min.js"></script>
    <script>
        // Select2 4.0.13 com jQuery 3.6: ao abrir a lista o cursor não ia para o campo de busca e digitar não fazia nada.
        // Vale para todos os selects com select2 do sistema.
        $(document).on("select2:open", function () {
            setTimeout(function () {
                var busca = document.querySelector(".select2-container--open .select2-search--dropdown .select2-search__field");
                if (busca) busca.focus();
            }, 0);
        });
    </script>
    <!-- Bootstrap -->
    <script src="<?= base_url() ?>/plugins/bootstrap/js/bootstrap.bundle.min.js"></script>
    <!-- AdminLTE -->
    <script src="<?= base_url() ?>/dist/js/adminlte.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@3.7.1/dist/chart.min.js"></script>
    <!-- OPTIONAL SCRIPTS -->
    <?php if (!defined('VERSION')) define('VERSION', '0.0.8'); ?>
    <script src="<?= base_url() ?>/plugins/chart.js/Chart.min.js"></script>
    <script src="<?= base_url() ?>/dist/js/api_config.js?<?= VERSION ?>"></script>
    <script src="<?= base_url() ?>/dist/js/helpers/utils.js?<?= VERSION ?>"></script>
    <script src="<?= base_url() ?>/dist/js/admin.js?<?= VERSION ?>" type="module"></script>
    <script src="<?= base_url() ?>/dist/js/helpers/notificacoes.js?<?= VERSION ?>" type="module"></script>
    <!-- Novidades (public/dist/js/helpers/novidades.js): modal com o que há de novo no módulo em que o usuário entrou -->
    <script>
        window.SAX_NOVIDADES = { modulo: <?= (int) session()->get('modulo') ?>, usuario: <?= json_encode((string) ((session()->get('user_data') ?? [])['id'] ?? '')) ?>, empresa: <?= json_encode((string) empresa_cnpj()) ?> };
    </script>
    <script src="<?= base_url() ?>/dist/js/helpers/novidades.js?<?= @filemtime(FCPATH . 'dist/js/helpers/novidades.js') ?>" type="module"></script>
    <!-- Tamanho das letras (menu do usuário) -->
    <script src="<?= base_url() ?>/dist/js/helpers/tamanho_fonte.js?<?= @filemtime(FCPATH . 'dist/js/helpers/tamanho_fonte.js') ?>"></script>
    <!-- Seletor segmentado: select[data-segmentos] vira .tn-segmentos em qualquer tela (ver o cabeçalho do arquivo) -->
    <script src="<?= base_url() ?>/dist/js/helpers/segmentos.js?<?= @filemtime(FCPATH . 'dist/js/helpers/segmentos.js') ?>" type="module"></script>
    <script>
        // "Recentes" da tela inicial (dist/js/pages/modulos_novo.js): registra a tela do menu lateral que está aberta,
        // com a mesma chave (módulo|rota) e o mesmo localStorage por empresa e usuário
        (function () {
            try {
                var modulo = <?= (int) session()->get('modulo') ?>;
                var link = document.querySelector('.nav-sidebar a.nav-link.active[href]:not([href="#"])');
                if (!modulo || !link) return;
                var base = <?= json_encode(rtrim(base_url(), '/') . '/') ?>;
                var rota = link.href.indexOf(base) === 0 ? link.href.slice(base.length).split(/[?#]/)[0].replace(/\/+$/, '') : '';
                if (!rota || rota === 'modulos') return;
                var chave = 'saxweb_inicio_' + (<?= json_encode((string) empresa_cnpj()) ?> || 'unica') + '_' + (<?= json_encode((string) ((session()->get('user_data') ?? [])['id'] ?? '')) ?> || 'anon') + '_recentes';
                var lista = JSON.parse(localStorage.getItem(chave) || '[]').filter(function (c) { return c !== modulo + '|' + rota; });
                lista.unshift(modulo + '|' + rota);
                localStorage.setItem(chave, JSON.stringify(lista.slice(0, 8)));
            } catch (e) { /* sem armazenamento: a tela inicial só não mostra esta visita */ }
        })();
    </script>

    <script src="<?= base_url('plugins/bootstrap-datepicker/js/bootstrap-datepicker.min.js') ?>"></script>
    <script src="<?= base_url('plugins/bootstrap-datepicker/locales/bootstrap-datepicker.pt-BR.min.js') ?>"></script>

    <!-- Sweet Alert 2 -->
    <script src=" https://cdn.jsdelivr.net/npm/sweetalert2@11.7.5/dist/sweetalert2.all.min.js "></script>

    <!-- Toastr -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.min.js" integrity="sha512-VEd+nq25CkR676O+pLBnDW09R7VQX9Mdiij052gVCp5yVH3jGtH70Ho/UUv4mJDsEdTvqRCFZg0NKGiojGnUCw==" crossorigin="anonymous" referrerpolicy="no-referrer"></script>

    <script>
        // Script para controlar a animação da seta do dropdown
        document.addEventListener('DOMContentLoaded', function() {
            const userDropdown = document.querySelector('.navbar .user-dropdown');
            const dropdownToggle = userDropdown.querySelector('.dropdown-toggle');
            const dropdownArrow = userDropdown.querySelector('.dropdown-arrow');
            const dropdownMenu = userDropdown.querySelector('.dropdown-menu');

            // Remover seta padrão do Bootstrap via JavaScript (backup)
            const style = document.createElement('style');
            style.textContent = `
        .navbar .user-dropdown .dropdown-toggle::after {
            display: none !important;
        }
    `;
            document.head.appendChild(style);

            // Controlar a abertura/fechamento do menu dropdown de usuário
            if (dropdownToggle && dropdownMenu) {
                dropdownToggle.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    const isShowing = dropdownMenu.classList.contains('show');

                    if (isShowing) {
                        dropdownMenu.classList.remove('show');
                        if (userDropdown) userDropdown.classList.remove('show');
                        if (dropdownArrow) dropdownArrow.style.transform = 'rotate(0deg)';
                    } else {
                        dropdownMenu.classList.add('show');
                        if (userDropdown) userDropdown.classList.add('show');
                        if (dropdownArrow) dropdownArrow.style.transform = 'rotate(180deg)';
                    }
                });
            }

            // Fechar dropdown ao clicar fora
            document.addEventListener('click', function(event) {
                if (userDropdown && !userDropdown.contains(event.target)) {
                    if (dropdownMenu) dropdownMenu.classList.remove('show');
                    userDropdown.classList.remove('show');
                    if (dropdownArrow) dropdownArrow.style.transform = 'rotate(0deg)';
                }
            });

            // Efeitos hover adicionais nas opções
            const dropdownOptions = document.querySelectorAll('.dropdown-option');

            dropdownOptions.forEach(option => {
                option.addEventListener('mouseenter', function() {
                    this.style.transform = 'translateX(5px)';
                });

                option.addEventListener('mouseleave', function() {
                    this.style.transform = 'translateX(0)';
                });
            });
        });

        // Script para animação do menu hamburguer
        document.addEventListener('DOMContentLoaded', function() {
            const hamburgerButton = document.getElementById('hamburgerButton');
            const body = document.body;

            // Ícone, texto e dica do botão conforme o estado do menu lateral: o texto diz o que o clique faz.
            // Abaixo de 992px o AdminLTE abre o menu por cima (classe sidebar-open); acima, ele fica fixo e recolhe com sidebar-collapse.
            function checkSidebarState() {
                if (!hamburgerButton) return;
                const celular = window.innerWidth < 992;
                const aberto = celular ? body.classList.contains('sidebar-open') : !body.classList.contains('sidebar-collapse');
                const icone = hamburgerButton.querySelector('.botao-menu-icone');
                const texto = hamburgerButton.querySelector('.botao-menu-texto');
                const dica = aberto ? 'Ocultar o menu lateral' : 'Mostrar o menu lateral';
                if (icone) icone.className = 'fas ' + (aberto ? 'fa-angle-double-left' : 'fa-bars') + ' botao-menu-icone';
                if (texto) texto.textContent = window.innerWidth < 576 ? 'Menu' : (aberto ? 'Ocultar menu' : 'Mostrar menu');
                hamburgerButton.title = dica;
                hamburgerButton.setAttribute('aria-label', dica);
                hamburgerButton.setAttribute('aria-expanded', aberto ? 'true' : 'false');
            }
            window.addEventListener('resize', checkSidebarState);

            // Verificar estado inicial
            checkSidebarState();

            // Observar mudanças no sidebar
            const observer = new MutationObserver(function(mutations) {
                mutations.forEach(function(mutation) {
                    if (mutation.attributeName === 'class') {
                        checkSidebarState();
                    }
                });
            });

            // Iniciar observação
            observer.observe(body, {
                attributes: true,
                attributeFilter: ['class']
            });
        });

        // Persistência do estado do menu lateral pelo clique do usuário
        $(document).ready(function() {
            function saveSidebarState() {
                if (window.innerWidth >= 992) {
                    const isCollapsed = document.body.classList.contains('sidebar-collapse');
                    try {
                        localStorage.setItem('sidebar_collapsed', isCollapsed ? 'true' : 'false');
                    } catch (e) {}
                }
            }

            // Eventos nativos do AdminLTE PushMenu
            $(document).on('collapsed.lte.pushmenu', function() {
                saveSidebarState();
            });

            $(document).on('shown.lte.pushmenu', function() {
                saveSidebarState();
            });

            // Listener direto no clique do botão pushmenu
            $(document).on('click', '[data-widget="pushmenu"]', function() {
                setTimeout(saveSidebarState, 150);
            });
        });

        // Alternativa usando eventos do Bootstrap (mais robusta)
        $(document).ready(function() {
            // Remover seta do Bootstrap via jQuery
            $('.navbar .user-dropdown .dropdown-toggle').after('');

            $('.navbar .user-dropdown').on('show.bs.dropdown', function() {
                $(this).find('.dropdown-arrow').css('transform', 'rotate(180deg)');
            });

            $('.navbar .user-dropdown').on('hide.bs.dropdown', function() {
                $(this).find('.dropdown-arrow').css('transform', 'rotate(0deg)');
            });
        });

        if (typeof session_token !== 'undefined' && session_token) {
            try {
                localStorage.setItem("x-access-token", session_token);
            } catch (e) {}
        }

        // Links/botões sem permissão (atributo data-sem-permissao, ver bloqueio_permissao()):
        // continuam visíveis, mas o clique só informa a permissão que o supervisor precisa liberar.
        // Fase de captura: roda antes de modal, dropdown, collapse, menu e envio de formulário.
        document.addEventListener('click', function(e) {
            var alvo = e.target.closest ? e.target.closest('[data-sem-permissao]') : null;
            if (!alvo) return;
            e.preventDefault();
            e.stopPropagation();
            Swal.fire({
                icon: 'error',
                title: 'Acesso Negado',
                html: alvo.getAttribute('data-sem-permissao'),
                confirmButtonColor: '#06afa8',
                confirmButtonText: 'Entendi'
            });
        }, true);

        // Itens do menu que ainda só existem no SAX desktop (atributo data-so-desktop com o caminho do menu)
        document.addEventListener('click', function(e) {
            var alvo = e.target.closest ? e.target.closest('[data-so-desktop]') : null;
            if (!alvo) return;
            e.preventDefault();
            e.stopPropagation();
            var caminho = document.createElement('b');
            caminho.textContent = alvo.getAttribute('data-so-desktop');
            Swal.fire({
                icon: 'info',
                title: 'Disponível no SAX desktop',
                html: 'Esta tela ainda não está no Maestria ERP. Use o SAX desktop, no menu:<br>' + caminho.outerHTML,
                confirmButtonColor: '#06afa8',
                confirmButtonText: 'Entendi'
            });
        }, true);

        function Logout() {
            localStorage.removeItem('x-access-token')
            location.href = '<?= base_url('auth/logout') ?>'
        }
    </script>

    <script>
        document.addEventListener("DOMContentLoaded", function() {
            let checkTableReady = setInterval(function() {
                let tableContainer = document.querySelector(".datatable-container"); // Busca a classe para aplicar a função

                if (tableContainer) {
                    let tableElement = tableContainer.querySelector("table.dataTable");

                    if (tableElement && $.fn.DataTable.isDataTable(tableElement)) {
                        clearInterval(checkTableReady);
                        let tableId = tableElement.id || "datatable_default";
                        let table = $(tableElement).DataTable();

                        // Aplica preferências salvas ao carregar a página
                        loadColumnPreferences(table, tableId);

                        // Atualiza colunas ao clicar no checkbox
                        $(document).on("change", ".toggle-vis", function() {
                            let columnIndex = $(this).data("column");
                            let isChecked = $(this).prop("checked");

                            let column = table.column(columnIndex);
                            column.visible(isChecked);
                            saveColumnPreferences(tableId);
                        });

                        // Salva as colunas no localStorage ao fechar o modal
                        $("#modalColumns").on("hidden.bs.modal", function() {
                            saveColumnPreferences(tableId);
                        });
                    }
                }
            }, 500); // Verifica a cada 500ms

            // Função para salvar as colunas no localStorage
            function saveColumnPreferences(tableId) {
                let selectedColumns = [];
                $(".toggle-vis").each(function() {
                    let columnIndex = $(this).data("column");
                    let isChecked = $(this).prop("checked");
                    selectedColumns.push({
                        column: columnIndex,
                        visible: isChecked
                    });
                });

                localStorage.setItem("selectedColumns_" + tableId, JSON.stringify(selectedColumns));
            }

            // Função para restaurar as colunas salvas
            function loadColumnPreferences(table, tableId) {
                let storedColumns = localStorage.getItem("selectedColumns_" + tableId);
                if (!storedColumns) {
                    return;
                }

                let selectedColumns = JSON.parse(storedColumns);

                selectedColumns.forEach((item) => {
                    let checkbox = $(".toggle-vis[data-column='" + item.column + "']");
                    checkbox.prop('checked', item.visible);

                    let column = table.column(item.column);
                    column.visible(item.visible);
                });
            }
        });
    </script>

    <!-- Script para funcionalidades do modal de alterar senha -->
    <script>
        document.addEventListener('DOMContentLoaded', function() {
            // Toggle password visibility
            document.querySelectorAll('.toggle-password').forEach(button => {
                button.addEventListener('click', function() {
                    const targetId = this.getAttribute('data-target');
                    const passwordInput = document.getElementById(targetId);
                    const icon = this.querySelector('i');

                    if (passwordInput.type === 'password') {
                        passwordInput.type = 'text';
                        icon.classList.remove('fa-eye');
                        icon.classList.add('fa-eye-slash');
                    } else {
                        passwordInput.type = 'password';
                        icon.classList.remove('fa-eye-slash');
                        icon.classList.add('fa-eye');
                    }
                });
            });

            // Password strength indicator
            const newPasswordInput = document.getElementById('new_password');
            const strengthBar = document.querySelector('.password-strength .progress-bar');
            const strengthText = document.getElementById('password-strength-text');

            if (newPasswordInput && strengthBar && strengthText) {
                newPasswordInput.addEventListener('input', function() {
                    const password = this.value;
                    let strength = 0;

                    // Length check
                    if (password.length >= 8) strength += 25;

                    // Contains lowercase and uppercase
                    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength += 25;

                    // Contains numbers
                    if (/\d/.test(password)) strength += 25;

                    // Contains special characters
                    if (/[^A-Za-z0-9]/.test(password)) strength += 25;

                    // Update progress bar
                    strengthBar.style.width = strength + '%';

                    // Update text and color
                    if (strength < 50) {
                        strengthBar.className = 'progress-bar bg-danger';
                        strengthText.textContent = 'Senha fraca';
                    } else if (strength < 75) {
                        strengthBar.className = 'progress-bar bg-warning';
                        strengthText.textContent = 'Senha média';
                    } else {
                        strengthBar.className = 'progress-bar bg-success';
                        strengthText.textContent = 'Senha forte';
                    }
                });
            }

            // Form validation
            const changePassForm = document.getElementById('change_pass_form');
            const btnAltSenhaSalvar = document.getElementById('btnAltSenhaSalvar');

            if (btnAltSenhaSalvar) {
                btnAltSenhaSalvar.addEventListener('click', function() {
                    // Clear previous error messages
                    document.querySelectorAll('.text-danger').forEach(el => {
                        el.textContent = '';
                    });

                    // Get form values
                    const oldPassword = document.getElementById('old_password').value;
                    const newPassword = document.getElementById('new_password').value;
                    const repeatPassword = document.getElementById('repeat_password').value;

                    let isValid = true;

                    // Validate old password
                    if (!oldPassword) {
                        document.getElementById('oldp').textContent = 'Por favor, insira sua senha atual';
                        isValid = false;
                    }

                    // Validate new password
                    if (!newPassword) {
                        document.getElementById('newp').textContent = 'Por favor, insira uma nova senha';
                        isValid = false;
                    } else if (newPassword.length < 8) {
                        document.getElementById('newp').textContent = 'A senha deve ter pelo menos 8 caracteres';
                        isValid = false;
                    }

                    // Validate password confirmation
                    if (!repeatPassword) {
                        document.getElementById('repeatp').textContent = 'Por favor, confirme sua nova senha';
                        isValid = false;
                    } else if (newPassword !== repeatPassword) {
                        document.getElementById('repeatp').textContent = 'As senhas não coincidem';
                        isValid = false;
                    }

                    if (isValid) {
                        // Here you would typically submit the form via AJAX
                        // For demonstration, we'll just show the success modal
                        $('#modalAltSenha').modal('hide');
                        $('#modalAltSenhaSuccess').modal('show');
                    }
                });
            }
        });
    </script>

    <script>
        window.getSalesRedirectUrl = function(subpath) {
            subpath = (subpath !== undefined && subpath !== null ? String(subpath) : 'general/sales').replace(/^\/+/, '');
            var origin = window.location.origin;
            var pathname = window.location.pathname || '';
            var match = pathname.match(/^(.*?)(?:\/general)?\/sales(?:\/|$)/i);
            if (match && typeof match[1] === 'string') {
                var prefix = match[1].replace(/\/+$/, '');
                return origin + (prefix ? prefix : '') + (subpath ? '/' + subpath : '');
            }
            var segments = pathname.replace(/^\/+|\/+$/g, '').split('/');
            var systemRoutes = ['sales', 'general', 'auth', 'admin', 'financial', 'purchase', 'products', 'dashboard', 'ppcp', 'param'];
            if (segments.length > 0 && segments[0] && systemRoutes.indexOf(segments[0].toLowerCase()) === -1) {
                return origin + '/' + segments[0] + (subpath ? '/' + subpath : '');
            }
            return origin + (subpath ? '/' + subpath : '');
        };
        window.salesRedirectUrl = window.getSalesRedirectUrl('general/sales');
        window.salesWorkOrderRedirectUrl = window.getSalesRedirectUrl('general/sales/work_order');
        window.appBaseUrl = window.getSalesRedirectUrl('').replace(/\/+$/, '') + '/';
        var appBaseUrl = window.appBaseUrl;
    </script>

    <?php
    if (!defined('VERSION')) define('VERSION', '0.0.8');

    if (isset($scripts)) {
        foreach ($scripts as $script) {
            echo '<script src="' . $script . '?' . VERSION . '"></script>';
        }
    }
    if (isset($scripts_m)) {
        foreach ($scripts_m as $script_m) {
            $sep = (strpos($script_m, '?') !== false) ? '&' : '?';
            echo '<script src="' . $script_m . $sep . VERSION . '" type="module"></script>';
        }
    }
    ?>
    <?php if (session()->getFlashdata('error_permissao')): ?>
    <style>
        .swal2-popup {
            width: auto !important;
            min-width: 420px !important;
            max-width: 540px !important;
            border-radius: 12px !important;
            padding: 2rem !important;
        }
        .swal2-popup .swal2-icon,
        .swal2-icon {
            margin: 1rem auto 1rem auto !important;
            display: flex !important;
            justify-content: center !important;
        }
        .swal2-container .swal2-html-container,
        .swal2-html-container {
            max-height: none !important;
            overflow: visible !important;
            overflow-y: visible !important;
            padding: 0 1rem !important;
            line-height: 1.6 !important;
        }
    </style>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            Swal.fire({
                icon: 'error',
                title: 'Acesso Negado',
                html: <?= json_encode(session()->getFlashdata('error_permissao')) ?>,
                allowOutsideClick: false,
                confirmButtonColor: '#06afa8',
                confirmButtonText: 'Entendi'
            })<?= !empty($is_pag_unica) ? '.then(() => { window.location.href = "' . base_url('auth/logout') . '"; })' : '' ?>;
        });
    </script>
    <?php endif; ?>
</body>

</html>