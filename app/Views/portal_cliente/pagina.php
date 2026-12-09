<?php
/**
 * Portal do cliente do projeto (sem login, sem o template administrativo). Não traz nenhum dado do projeto no HTML:
 * o título é genérico e tudo é carregado por public/dist/js/portal_cliente/pagina.js depois de aberta (a prévia do
 * link no WhatsApp não vê nada). Caminhos relativos (a página fica em portal/<código>). Visual da cotação pública
 * (cotacao_fornecedor.css) com os acréscimos do portal (portal_cliente.css).
 * $estado: ok | invalido | limite | fora
 */
$mensagens = [
    'invalido' => ['Link inválido ou expirado', 'Este link do projeto não está mais disponível. Peça um novo link à empresa responsável pelo projeto.'],
    'limite'   => ['Muitas tentativas', 'Foram feitas muitas tentativas seguidas a partir desta rede. Aguarde e tente de novo mais tarde.'],
    'fora'     => ['Indisponível no momento', 'Não foi possível abrir o projeto agora. Tente de novo em alguns minutos.'],
];
?><!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow, noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="format-detection" content="telephone=no">
    <title>Acompanhamento do projeto</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap">
    <link rel="stylesheet" href="../dist/css/cotacao_fornecedor.css?v=2">
    <link rel="stylesheet" href="../dist/css/portal_cliente.css?v=2">
</head>
<body>
<?php if ($estado === 'ok'): ?>
    <main id="pc" class="cf pc" data-codigo="<?= esc($codigo, 'attr') ?>" aria-busy="true">
        <div class="cf-carregando" role="status">
            <span class="cf-spinner" aria-hidden="true"></span>
            <span>Abrindo o projeto…</span>
        </div>
    </main>
    <noscript><div class="cf"><div class="cf-card cf-aviso">Ative o JavaScript do navegador para acompanhar o projeto.</div></div></noscript>
    <script type="module" src="../dist/js/portal_cliente/pagina.js?v=1"></script>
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
