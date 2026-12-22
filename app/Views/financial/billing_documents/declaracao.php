<?php
/*
 * Declaração de isenção de CSLL e PIS/Pasep (Billing_documents::declaracao): o texto configurado na empresa da nota já
 * vem da API com os campos do cliente e da empresa trocados (ImprimirDeclar do desktop).
 * Variáveis: $d (GET /faturamentos/:id/documento/declaracao), $usuario, $emissao.
 */
echo \App\Libraries\TextoConfigurado::pagina((string) ($d->texto ?? ''), (string) $d->forma, 'Declaração - faturamento ' . ($d->nota->numero ?? ''));
