<?php
/* Estilos comuns dos documentos do faturamento gerados em PDF (Financial\Billing_documents). */
?>
<style>
    @page { margin: 12mm 10mm 14mm 10mm; }
    body { font-family: "DejaVu Sans", sans-serif; font-size: 8pt; color: #1f2937; }
    h1 { font-size: 13pt; margin: 0; color: #1e1d3f; }
    table { border-collapse: collapse; }
    .largura { width: 100%; }
    .caixa { border: 1px solid #9aa7b4; padding: 5px 7px; margin-bottom: 6px; }
    .caixa-titulo { font-size: 6.5pt; text-transform: uppercase; letter-spacing: .3px; color: #4b5563; font-weight: bold; margin-bottom: 2px; }
    .rotulo { font-size: 6.5pt; color: #6b7280; text-transform: uppercase; }
    .valor { font-size: 8.5pt; }
    .destaque { font-size: 10pt; font-weight: bold; color: #111827; }
    .sub { color: #6b7280; font-size: 7pt; }
    .num { text-align: right; white-space: nowrap; }
    .centro { text-align: center; }
    table.grade { width: 100%; margin-bottom: 6px; }
    table.grade th { background: #1e1d3f; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 4px 5px; }
    table.grade td { padding: 3px 5px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
    table.grade tr:nth-child(even) td { background: #f3f6fa; }
    table.grade thead { display: table-header-group; }
    table.grade tr { page-break-inside: avoid; }
    table.grade th.num { text-align: right; }
    table.campos td { padding: 2px 6px 2px 0; vertical-align: top; }
    .selo { display: inline-block; padding: 2px 6px; border-radius: 3px; font-size: 7pt; font-weight: bold; }
    .selo-alerta { background: #fde2e1; color: #9b1c1c; }
    .selo-info { background: #e6eef5; color: #1e1d3f; }
    .rodape-doc { margin-top: 8px; color: #6b7280; font-size: 6.5pt; }
    .linha-assinatura { border-top: 1px solid #374151; padding-top: 2px; text-align: center; font-size: 7pt; }
</style>
