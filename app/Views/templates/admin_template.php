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

    <!-- Toastr -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.css" integrity="sha512-3pIirOrwegjM6erE5gPSwkUzO+3cTjpnV9lexlNZqvupR64iZBnOOTiiLPb9M36zpMScbmUNIcHUqKD47M719g==" crossorigin="anonymous" referrerpolicy="no-referrer" />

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
                <a class="nav-link dropdown-toggle" data-toggle="dropdown" href="#" role="button" aria-haspopup="true" aria-expanded="false"><i class="fas fa-user-circle"></i> <?= @session()->get('user_data')['nome'] ?></a>
                <div class="dropdown-menu">
                    <a class="dropdown-item" href="<?= base_url('users/profile') ?>">Perfil</a>
                    <a class="dropdown-item" href="javascript:void(0)" data-toggle="modal" data-target="#modalAltSenha">Alterar Senha</a>
                    <!-- <a class="dropdown-item" href="<?= base_url('auth/logout') ?>">Sair</a> -->
                    <a class="dropdown-item" href="javascript:void(0)" onclick="Logout()">Sair</a>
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

                // console.log("DataTable identificado:", tableId);

                // Aplica preferências salvas ao carregar a página
                loadColumnPreferences(table, tableId);

                // Atualiza colunas ao clicar no checkbox
                $(document).on("change", ".toggle-vis", function () {
                    let columnIndex = $(this).data("column");
                    let isChecked = $(this).prop("checked");
                    // console.log(`Checkbox alterado - Coluna: ${columnIndex}, Status: ${isChecked}`);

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

        // console.log("Colunas salvas na sessão:", selectedColumns);
        localStorage.setItem("selectedColumns_" + tableId, JSON.stringify(selectedColumns));
    }

    // Função para restaurar as colunas salvas
    function loadColumnPreferences(table, tableId) {
        let storedColumns = localStorage.getItem("selectedColumns_" + tableId);
        if (!storedColumns) {
            // console.log("Nenhuma configuração encontrada para:", tableId);
            return;
        }

        let selectedColumns = JSON.parse(storedColumns);
        // console.log("Colunas carregadas da sessão:", selectedColumns);

        selectedColumns.forEach((item) => {
            let checkbox = $(".toggle-vis[data-column='" + item.column + "']");
            checkbox.prop("checked", item.visible);
            // console.log(`Aplicando configuraçõess - Coluna: ${item.column}, Visível: ${item.visible}`);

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
