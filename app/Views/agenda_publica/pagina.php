<?php
/**
 * Link de agendamento da Agenda (sem login, sem o template administrativo). Não traz nenhum dado no HTML: o título é
 * genérico e tudo é carregado por public/dist/js/agenda_publica/pagina.js depois de aberta (a prévia do link no
 * WhatsApp não vê nada). Caminhos relativos ($raiz até a pasta pública, $acoes até agendar/). Visual da cotação
 * pública (cotacao_fornecedor.css) com os acréscimos da agenda (agenda_publica.css).
 * $estado: ok | invalido | limite | fora; $modo: agendar | cancelar
 */
$mensagens = [
    'invalido' => ['Link inválido ou desativado', 'Este link de agendamento não está mais disponível. Peça um novo link a quem o enviou.'],
    'limite'   => ['Muitas tentativas', 'Foram feitas muitas tentativas seguidas a partir desta rede. Aguarde e tente de novo mais tarde.'],
    'fora'     => ['Indisponível no momento', 'Não foi possível abrir a agenda agora. Tente de novo em alguns minutos.'],
];
?><!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow, noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="format-detection" content="telephone=no">
    <title>Agendar reunião</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap">
    <link rel="stylesheet" href="<?= esc($raiz, 'attr') ?>dist/css/cotacao_fornecedor.css?v=2">
    <link rel="stylesheet" href="<?= esc($raiz, 'attr') ?>dist/css/agenda_publica.css?v=1">
</head>
<body>
<?php if ($estado === 'ok'): ?>
    <main id="ag" class="cf ag" data-codigo="<?= esc($codigo, 'attr') ?>" data-cancelar="<?= esc($cancelar, 'attr') ?>"
          data-modo="<?= esc($modo, 'attr') ?>" data-acoes="<?= esc($acoes, 'attr') ?>" aria-busy="true">
        <div class="cf-carregando" role="status">
            <span class="cf-spinner" aria-hidden="true"></span>
            <span>Abrindo a agenda…</span>
        </div>
    </main>
    <noscript><div class="cf"><div class="cf-card cf-aviso">Ative o JavaScript do navegador para agendar a reunião.</div></div></noscript>
    <script type="module" src="<?= esc($raiz, 'attr') ?>dist/js/agenda_publica/pagina.js?v=1"></script>
<?php else: [$titulo, $texto] = $mensagens[$estado] ?? $mensagens['invalido']; ?>
    <main class="cf">
        <div class="cf-card cf-fim">
            <div class="cf-fim-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
            <h1><?= esc($titulo) ?></h1>
            <p><?= esc($texto) ?></p>
        </div>
    </main>
<?php endif ?>
</body>
</html>
