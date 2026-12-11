<?php
/**
 * Orçamento online do cliente (orcamento/<código>, sem login e sem o template administrativo). O HTML não traz nenhum
 * dado do orçamento: o título é genérico e tudo é carregado por public/dist/js/orcamento_cliente/pagina.js depois de
 * aberta (a prévia do link no WhatsApp não vê nada). Caminhos relativos (a página fica em orcamento/<código>).
 * $estado: ok | invalido | limite | fora
 */
$mensagens = [
    'invalido' => ['Link inválido ou expirado', 'Este orçamento não está mais disponível por este link. Peça um novo link a quem enviou o orçamento.'],
    'limite'   => ['Muitas tentativas', 'Foram feitas muitas tentativas seguidas a partir desta rede. Aguarde e tente de novo mais tarde.'],
    'fora'     => ['Indisponível no momento', 'Não foi possível abrir o orçamento agora. Tente de novo em alguns minutos.'],
];
?><!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow, noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="format-detection" content="telephone=no">
    <title>Orçamento</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap">
    <link rel="stylesheet" href="../dist/css/orcamento_cliente.css?v=1">
</head>
<body>
<?php if ($estado === 'ok'): ?>
    <main id="oc" class="oc" data-codigo="<?= esc($codigo, 'attr') ?>" aria-busy="true">
        <div class="oc-carregando" role="status">
            <span class="oc-spinner" aria-hidden="true"></span>
            <span>Abrindo o orçamento…</span>
        </div>
    </main>
    <noscript><div class="oc"><div class="oc-card">Ative o JavaScript do navegador para ver o orçamento.</div></div></noscript>
    <script type="module" src="../dist/js/orcamento_cliente/pagina.js?v=1"></script>
<?php else: [$titulo, $texto] = $mensagens[$estado] ?? $mensagens['invalido']; ?>
    <main class="oc">
        <div class="oc-card oc-fim">
            <div class="oc-fim-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
            <h1><?= esc($titulo) ?></h1>
            <p><?= esc($texto) ?></p>
        </div>
    </main>
<?php endif ?>
</body>
</html>
