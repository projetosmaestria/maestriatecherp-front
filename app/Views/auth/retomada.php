<?php
/**
 * Fim do login depois da sessão encerrada por inatividade (GET auth/retomada).
 * Dentro da tela coberta (iframe de helpers/inatividade.js) avisa a tela, que volta como estava; fora dela, abre o destino.
 *
 * @var array $dados { quem, token, destino }
 */
?>
<!doctype html>
<html lang="pt-br">
<head>
    <meta charset="utf-8">
    <meta name="referrer" content="no-referrer">
    <title>Entrando · Maestria ERP</title>
</head>
<body>
<script>
    (function () {
        var dados = <?= json_encode($dados, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
        var tela = null;
        try { tela = window.parent !== window ? window.parent.SaxInatividade : null; } catch (e) { /* outra origem */ }
        if (tela) tela.retomar(dados);
        else window.location.replace(dados.destino);
    })();
</script>
<noscript><a href="<?= esc($dados['destino'], 'attr') ?>">Continuar</a></noscript>
</body>
</html>
