<?php
/**
 * Aviso de acesso negado do usuário de página única (Modulos::index): a sessão já foi encerrada; mostra o motivo e
 * volta para o login ao confirmar.
 */
?>
<!doctype html>
<html lang="pt-br" style="font-size:<?= tamanho_fonte_percentual() ?>%">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="<?= base_url('maestriatech-icone.png') ?>">
    <title>Acesso negado · Maestria ERP</title>
    <link rel="stylesheet" href="<?= base_url('plugins/sweetalert2/sweetalert2.min.css') ?>">
    <style>body { margin: 0; background: #f5f6f8; font-family: Poppins, Arial, sans-serif; }</style>
</head>
<body>
<script src="<?= base_url('plugins/sweetalert2/sweetalert2.all.min.js') ?>"></script>
<script>
    Swal.fire({
        icon: 'error',
        title: 'Acesso Negado',
        html: <?= json_encode((string) ($error_permissao_pag_unica ?? '')) ?>,
        allowOutsideClick: false,
        confirmButtonColor: '#1e1d3f',
        confirmButtonText: 'Entendi'
    }).then(() => { window.location.href = <?= json_encode(base_url('auth')) ?>; });
</script>
</body>
</html>
