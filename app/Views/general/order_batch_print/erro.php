<?php /** Erro da impressão em lote (aberta numa aba nova). @var string $mensagem */ ?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Impressão de pedidos em lote</title>
    <style>
        body { font: 15px/1.5 Arial, sans-serif; color: #333; background: #f4f6f9; margin: 0; padding: 32px 16px; }
        .caixa { max-width: 640px; margin: 0 auto; background: #fff; border-left: 4px solid #d33; padding: 16px 20px; border-radius: 4px; box-shadow: 0 1px 3px rgba(0,0,0,.1); }
        h1 { font-size: 18px; margin: 0 0 8px; }
        small { color: #666; }
    </style>
</head>
<body>
    <div class="caixa">
        <h1>Não foi possível imprimir</h1>
        <p><?= strip_tags((string) $mensagem, '<br><b><small>') ?></p>
        <small>Feche esta aba, ajuste a escolha na tela de impressão em lote e tente de novo.</small>
    </div>
</body>
</html>
