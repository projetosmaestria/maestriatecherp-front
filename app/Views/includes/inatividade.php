<?php
/*
 * Controle de inatividade da sessão, no <head> das páginas com login (templates/admin_template.php e modulos/novo.php).
 * Antes dos outros scripts, para segurar o clique ou a tecla que chega depois do tempo. Ver Helpers/Inatividade_helper.php.
 */
if (inatividade_minutos() > 0 && session()->has('logged_in')): ?>
<script>
    window.SAX_INATIVIDADE = <?= json_encode([
        'minutos' => inatividade_minutos(),
        'quem' => sessao_identidade(),
        'modulo' => (string) (session()->get('modulo') ?? ''),
        'base' => rtrim(base_url(), '/'),
        'aviso' => sessao_aviso_inatividade(),
    ], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script src="<?= base_url('dist/js/helpers/inatividade.js') ?>?<?= @filemtime(FCPATH . 'dist/js/helpers/inatividade.js') ?>"></script>
<?php endif; ?>
