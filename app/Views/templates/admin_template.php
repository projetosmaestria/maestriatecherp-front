<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="<?= base_url() ?>/dist/img/xkey-05.png">
    <title>SAX ERP | <?= $pagetitle ?></title>

    <!-- Google Font: Source Sans Pro -->
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,400i,700&display=fallback">
    <!-- Font Awesome Icons -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/fontawesome-free/css/all.min.css">
    <!-- IonIcons -->
    <link rel="stylesheet" href="https://code.ionicframework.com/ionicons/2.0.1/css/ionicons.min.css">
    <!-- Theme style -->
    <link rel="stylesheet" href="<?= base_url() ?>/plugins/select2/css/select2.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/adminlte.min.css">
    <link rel="stylesheet" href="<?= base_url() ?>/dist/css/styles.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.5.0/font/bootstrap-icons.min.css">

    <!-- Datatables -->
    <link rel="stylesheet" href="/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/datatables-responsive/css/responsive.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/datatables-buttons/css/buttons.bootstrap4.min.css">
    <link rel="stylesheet" href="/plugins/bootstrap-datepicker/css/bootstrap-datepicker.min.css">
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
        /* Dropdown de Usuário Moderno */
        .navbar .dropdown-menu {
            border: none;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
            padding: 0;
            min-width: 280px;
            overflow: hidden;
            margin-top: 8px;
            border: 1px solid rgba(0, 0, 0, 0.08);
        }

        .navbar .dropdown-toggle {
            display: flex;
            align-items: center;
            padding: 8px 16px;
            border-radius: 8px;
            transition: all 0.3s ease;
            border: 1px solid transparent;
        }

        .navbar .dropdown-toggle:hover {
            background-color: rgba(0, 0, 0, 0.05);
            border-color: rgba(0, 0, 0, 0.1);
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
            font-size: 14px;
        }

        .user-info-header {
            display: flex;
            align-items: center;
        }

        .username-mini {
            font-weight: 600;
            color: #333;
            font-size: 14px;
        }

        .dropdown-arrow {
            margin-left: 8px;
            color: #6c757d;
            transition: transform 0.3s ease;
            font-size: 12px;
        }

        .navbar .dropdown-toggle.show .dropdown-arrow {
            transform: rotate(180deg);
        }

        /* Conteúdo expandido do dropdown */
        .dropdown-user-content {
            padding: 0;
        }

        .user-profile-section {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
            font-size: 36px;
        }

        .user-fullname {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 4px;
        }

        .user-email {
            font-size: 14px;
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
            transition: all 0.2s ease;
            border: none;
            background: none;
            width: 100%;
            text-align: left;
        }

        .dropdown-option:hover {
            background-color: #f8f9fa;
            color: #6E86A9;
            text-decoration: none;
        }

        .dropdown-option i {
            margin-right: 12px;
            width: 20px;
            text-align: center;
            color: #6c757d;
        }

        .dropdown-option:hover i {
            color: #6E86A9;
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
        }

        .dropdown-option.logout i {
            color: #dc3545;
        }

        /* Animações */
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(-10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .navbar .dropdown-menu.show {
            animation: fadeInUp 0.3s ease;
        }
    </style>

    <?php
        if(isset($styles))
        {
            foreach($styles as $style)
            {
                echo '<link rel="stylesheet" href="'.base_url($style).'">';
            }
        }
    ?>
    <script>var base_url = '<?= base_url() ?>';</script>
</head>
<!--
`body` tag options:

    Apply one or more of the following classes to to the body tag
    to get the desired effect

    * sidebar-collapse
    * sidebar-mini
-->
<body class="hold-transition sidebar-mini sidebar-collapse">
<div class="wrapper">
    <!-- Navbar -->
    <nav class="main-header navbar navbar-expand navbar-white navbar-light">
        <!-- Left navbar links -->
        <ul class="navbar-nav">
            <li class="nav-item">
                <a class="nav-link" data-widget="pushmenu" href="#" role="button"><i class="fas fa-bars"></i></a>
            </li>
            <li class="nav-item">
                <a class="nav-link" href="https://app.powerbi.com/reportEmbed?reportId=49a2f6eb-ed24-4f2d-b74d-819f6105d087&appId=921620f6-bae1-463e-a108-9485179c113f&autoAuth=true&ctid=659894bd-dc39-4e5a-b7c1-7ab8ed5d16f2&config=eyJjbHVzdGVyVXJsIjoiaHR0cHM6Ly93YWJpLWJyYXppbC1zb3V0aC1iLXByaW1hcnktcmVkaXJlY3QuYW5hbHlzaXMud2luZG93cy5uZXQvIn0%3D" target="_blank" role="button"><i class="fab fa-windows"></i> Power BI</a>
            </li>
        </ul>

        <!-- Right navbar links -->
        <ul class="navbar-nav ml-auto">
            <li class="nav-item dropdown">
                <a class="nav-link dropdown-toggle" data-toggle="dropdown" href="#" role="button" aria-haspopup="true" aria-expanded="false">
                    <div class="user-info-header">
                        <div class="user-avatar-mini">
                            <?php if(isset(session()->get('user_data')['foto']) && !empty(session()->get('user_data')['foto'])): ?>
                                <img src="<?= base_url(session()->get('user_data')['foto']) ?>" alt="<?= session()->get('user_data')['nome'] ?? 'Usuário' ?>">
                            <?php else: ?>
                                <i class="fas fa-user default-avatar"></i>
                            <?php endif; ?>
                        </div>
                        <span class="username-mini"><?= current(explode(' ', @session()->get('user_data')['nome'] ?? 'Usuário')) ?></span>
                    </div>
                </a>
                <div class="dropdown-menu dropdown-menu-right">
                    <div class="dropdown-user-content">
                        <div class="user-profile-section">
                            <div class="user-avatar-large">
                                <?php if(isset(session()->get('user_data')['foto']) && !empty(session()->get('user_data')['foto'])): ?>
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

    <!-- Main Sidebar Container -->
    <aside class="main-sidebar sidebar-dark-primary elevation-4">
        <!-- Brand Logo -->
        <a href="<?= base_url() ?>" class="brand-link">
            <img src="<?= base_url() ?>/dist/img/xkey-05.png" alt="XKEY" class="brand-image" style="opacity: .8">
            <span class="brand-text font-weight-light"> <?= $pagetitle ?></span>
        </a>

        <!-- Sidebar -->
        <div class="sidebar">
            <?= $this->include('templates/admin_sidebar.php') ?>
        </div>
        <!-- /.sidebar -->
    </aside>

    <!-- Content Wrapper. Contains page content -->
    <div class="content-wrapper">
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
            <b>XKEY STI</b>
        </div>
    </footer>
</div>
<!-- ./wrapper -->

<!-- Modal alt senha -->
<div id="modalAltSenha" class="modal fade" role="dialog">
    <div class="modal-dialog">

        <!-- Modal content-->
        <div class="modal-content">
            <div class="modal-header">
                <h4 class="modal-title">Alterar senha</h4>
                <button type="button" class="close" data-dismiss="modal">&times;</button>
            </div>
            <div class="modal-body">
                <form id="change_pass_form">
                    <div class="form-group">
                        <input type="password" id="old_password" class="form-control" placeholder="Senha antiga">
                        <p id="oldp" class="text-danger"></p>
                    </div>
                    <div class="form-group">
                        <input type="password" id="new_password" class="form-control" placeholder="Nova senha">
                        <p id="newp" class="text-danger"></p>
                    </div>
                    <div class="form-group">
                        <input type="password" id="repeat_password" class="form-control" placeholder="Repita a nova senha">
                        <p id="repeatp" class="text-danger"></p>
                    </div>
                </form>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-success" id="btnAltSenhaSalvar">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>

    </div>
</div>
<!--     -->

<!-- Modal alt senha Sucesso -->
<div id="modalAltSenhaSuccess" class="modal fade" role="dialog">
    <div class="modal-dialog">

        <!-- Modal content-->
        <div class="modal-content">
            <div class="modal-header">
                <button type="button" class="close" data-dismiss="modal">&times;</button>
            </div>
            <div class="modal-body">
                <h4>Senha alterada com sucesso!</h4>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-success" data-dismiss="modal">OK</button>
            </div>
        </div>

    </div>
</div>
<!--     -->

<!-- REQUIRED SCRIPTS -->

<!-- jQuery -->
<script src="<?= base_url() ?>/plugins/jquery/jquery.min.js"></script>
<!-- Bootstrap -->
<script src="<?= base_url() ?>/plugins/bootstrap/js/bootstrap.bundle.min.js"></script>
<!-- AdminLTE -->
<script src="<?= base_url() ?>/dist/js/adminlte.js"></script>
 <script src="https://cdn.jsdelivr.net/npm/chart.js@3.7.1/dist/chart.min.js"></script>
<!-- OPTIONAL SCRIPTS -->
<script src="<?= base_url() ?>/plugins/chart.js/Chart.min.js"></script>
<script src="<?= base_url() ?>/dist/js/api_config.js"></script>
<script src="<?= base_url() ?>/dist/js/helpers/utils.js"></script>
<script src="<?= base_url() ?>/dist/js/admin.js" type="module"></script>

<script src="/plugins/bootstrap-datepicker/js/bootstrap-datepicker.min.js"></script>
<script src="/plugins/bootstrap-datepicker/locales/bootstrap-datepicker.pt-BR.min.js"></script>

<!-- Sweet Alert 2 -->
<script src=" https://cdn.jsdelivr.net/npm/sweetalert2@11.7.5/dist/sweetalert2.all.min.js "></script>

<!-- Toastr -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.min.js" integrity="sha512-VEd+nq25CkR676O+pLBnDW09R7VQX9Mdiij052gVCp5yVH3jGtH70Ho/UUv4mJDsEdTvqRCFZg0NKGiojGnUCw==" crossorigin="anonymous" referrerpolicy="no-referrer"></script>

<script>
// Script para animar a seta do dropdown
document.addEventListener('DOMContentLoaded', function() {
    const dropdownToggles = document.querySelectorAll('.navbar .dropdown-toggle');
    
    dropdownToggles.forEach(toggle => {
        toggle.addEventListener('show.bs.dropdown', function () {
            const arrow = this.querySelector('.dropdown-arrow');
            if (arrow) {
                arrow.style.transform = 'rotate(180deg)';
            }
        });
        
        toggle.addEventListener('hide.bs.dropdown', function () {
            const arrow = this.querySelector('.dropdown-arrow');
            if (arrow) {
                arrow.style.transform = 'rotate(0deg)';
            }
        });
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

if(localStorage.getItem("x-access-token") == null){
    localStorage.setItem("x-access-token","<?=session()->get('token')?>")
}

function Logout(){
    localStorage.removeItem('x-access-token')
    location.href = '/auth/logout'
}
</script>

<script>
   document.addEventListener("DOMContentLoaded", function () {
    let checkTableReady = setInterval(function () {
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
                $(document).on("change", ".toggle-vis", function () {
                    let columnIndex = $(this).data("column");
                    let isChecked = $(this).prop("checked");

                    let column = table.column(columnIndex);
                    column.visible(isChecked);
                    saveColumnPreferences(tableId);
                });

                // Salva as colunas no localStorage ao fechar o modal
                $("#modalColumns").on("hidden.bs.modal", function () {
                    saveColumnPreferences(tableId);
                });
            }
        }
    }, 500); // Verifica a cada 500ms

    // Função para salvar as colunas no localStorage
    function saveColumnPreferences(tableId) {
        let selectedColumns = [];
        $(".toggle-vis").each(function () {
            let columnIndex = $(this).data("column");
            let isChecked = $(this).prop("checked");
            selectedColumns.push({ column: columnIndex, visible: isChecked });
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
            checkbox.prop("checked", item.visible);

            let column = table.column(item.column);
            column.visible(item.visible);
        });
    }
});


</script>

<?php
    define('VERSION', '0.0.2');

    if(isset($scripts_m))
    {
            foreach($scripts_m as $script_m)
            {
                    echo '<script src="'.$script_m.'" type="module"></script>';
            }
    }
    if(isset($scripts))
    {
            foreach($scripts as $script)
            {
                    echo '<script src="'.$script.'?'.VERSION.'"></script>';
            }
    }
?>
</body>
</html>