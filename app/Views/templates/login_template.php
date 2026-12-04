<?php
/**
 * Template da tela de login (auth/login), no visual novo do Maestria ERP (sem AdminLTE/Bootstrap).
 * CSS em dist/css/login.css e comportamento de apresentação em dist/js/pages/login.js.
 */
$versaoCss = @filemtime(FCPATH . 'dist/css/login.css');
$versaoJs = @filemtime(FCPATH . 'dist/js/pages/login.js');
?>
<!doctype html>
<html lang="pt-br" style="font-size:<?= tamanho_fonte_percentual() ?>%">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#1e1d3f">
    <?= $this->include('includes/tema_escuro') ?>
    <link rel="icon" href="<?= base_url('maestriatech-icone.png') ?>">
    <title>Entrar · Maestria ERP</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:400,500,600&display=swap">
    <link rel="stylesheet" href="<?= base_url('plugins/fontawesome-free/css/all.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/login.css') ?>?<?= $versaoCss ?>">
</head>
<body>
<?= $this->renderSection('content') ?>

<script src="<?= base_url('dist/js/pages/login.js') ?>?<?= $versaoJs ?>" defer></script>
<?php if (session()->getFlashdata('error_permissao')): ?>
    <link rel="stylesheet" href="<?= base_url('plugins/sweetalert2/sweetalert2.min.css') ?>">
    <script src="<?= base_url('plugins/sweetalert2/sweetalert2.all.min.js') ?>"></script>
    <script>
        document.addEventListener('DOMContentLoaded', function () {
            Swal.fire({
                icon: 'error',
                title: 'Acesso Negado',
                html: <?= json_encode(session()->getFlashdata('error_permissao')) ?>,
                allowOutsideClick: false,
                confirmButtonColor: '#1e1d3f',
                confirmButtonText: 'Entendi'
            });
        });
    </script>
<?php endif; ?>
</body>
</html>
