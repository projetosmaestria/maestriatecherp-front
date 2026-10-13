<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Etiqueta de Identificação<?= !empty($etiquetas[0]['nome_fantasia']) ? ' - ' . htmlspecialchars($etiquetas[0]['nome_fantasia']) : (!empty($etiquetas[0]['empresa_nome_fantasia']) ? ' - ' . htmlspecialchars($etiquetas[0]['empresa_nome_fantasia']) : ' - Amplisign') ?></title>
    <style>
        @page {
            size: 283.46pt 198.42pt; /* 100mm x 70mm padrão Amplisign */
            margin: 4pt 6pt;
        }
        * {
            box-sizing: border-box;
            -webkit-box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 0;
            font-family: Arial, Helvetica, sans-serif;
            color: #000000;
            background: #ffffff;
        }
        .card-amplisign {
            border: 3.5pt solid #00a0e9;
            border-radius: 4pt;
            padding: 5pt 7pt 4pt 7pt;
            page-break-after: always;
            background: #ffffff;
        }
        .card-amplisign:last-child {
            page-break-after: avoid;
        }

        /* Logotipo AMPLISIGN COMUNICAÇÃO VISUAL */
        .logo-wrap {
            text-align: center;
            margin-bottom: 5pt;
        }
        .logo-title {
            font-size: 13pt;
            font-weight: 900;
            color: #c49a38;
            letter-spacing: 2.5pt;
            line-height: 1;
        }
        .logo-subtitle {
            font-size: 4.8pt;
            font-weight: 700;
            color: #333333;
            letter-spacing: 2pt;
            margin-top: 2pt;
        }

        /* Tabelas de campos com linhas sublinhadas */
        .form-table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
            margin-bottom: 4pt;
        }
        .form-table td {
            padding: 0;
            vertical-align: bottom;
        }

        .label-cell {
            white-space: nowrap;
            padding-right: 2pt !important;
            font-size: 8.5pt;
            font-weight: 900;
            color: #000000;
        }
        .field-underlined {
            border-bottom: 1.2pt solid #000000;
            font-size: 8pt;
            font-weight: 700;
            color: #000000;
            padding-bottom: 1.5pt;
            padding-left: 2pt;
            text-transform: uppercase;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .divider-black {
            width: 100%;
            border-bottom: 1.5pt solid #000000;
            margin-top: 3pt;
            margin-bottom: 4pt;
        }

        /* Rodapé: Gabarito e Volumes */
        .table-footer {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
        }
        .table-footer td {
            padding: 0;
            vertical-align: middle;
        }
        .gabarito-box {
            display: inline-block;
            width: 13pt;
            height: 13pt;
            border: 1.5pt solid #000000;
            vertical-align: middle;
            margin-left: 4pt;
            background: #ffffff;
        }
        .volumes-wrap {
            text-align: right;
        }
        .volumes-line {
            display: inline-block;
            border-bottom: 1.2pt solid #000000;
            width: 30pt;
            height: 11pt;
            vertical-align: bottom;
        }
        .volumes-slash {
            font-size: 13pt;
            font-weight: 900;
            vertical-align: middle;
            margin: 0 1pt;
        }
    </style>
</head>
<body>
    <?php if (!empty($etiquetas) && is_array($etiquetas)): ?>
        <?php foreach ($etiquetas as $etiqueta): ?>
            <div class="card-amplisign">
                <!-- Logotipo / Nome Fantasia da Empresa vinculada à OP -->
                <div class="logo-wrap">
                    <div class="logo-title"><?= htmlspecialchars(!empty($etiqueta['nome_fantasia']) ? $etiqueta['nome_fantasia'] : (!empty($etiqueta['empresa_nome_fantasia']) ? $etiqueta['empresa_nome_fantasia'] : ($nome_fantasia ?? 'AMPLISIGN'))) ?></div>
                    <div class="logo-subtitle">COMUNICAÇÃO VISUAL</div>
                </div>

                <!-- Linha 1: CLIENTE e OP -->
                <table class="form-table">
                    <tr>
                        <td class="label-cell" style="width: 18%;">CLIENTE:</td>
                        <td class="field-underlined" style="width: 53%;"><?= htmlspecialchars($etiqueta['cliente'] ?? '') ?></td>
                        <td style="width: 3%;"></td>
                        <td class="label-cell" style="width: 9%;">OP.:</td>
                        <td class="field-underlined" style="width: 17%;"><?= htmlspecialchars($etiqueta['op'] ?? '') ?></td>
                    </tr>
                </table>

                <!-- Linha 2: OBRA -->
                <table class="form-table">
                    <tr>
                        <td class="label-cell" style="width: 14%;">OBRA:</td>
                        <td class="field-underlined" style="width: 86%;"><?= htmlspecialchars($etiqueta['obra'] ?? '') ?></td>
                    </tr>
                </table>

                <!-- Linha 3: CIDADE e UF -->
                <table class="form-table">
                    <tr>
                        <td class="label-cell" style="width: 17%;">CIDADE:</td>
                        <td class="field-underlined" style="width: 55%;"><?= htmlspecialchars($etiqueta['cidade'] ?? '') ?></td>
                        <td style="width: 3%;"></td>
                        <td class="label-cell" style="width: 9%;">UF.:</td>
                        <td class="field-underlined" style="width: 16%;"><?= htmlspecialchars($etiqueta['uf'] ?? '') ?></td>
                    </tr>
                </table>

                <!-- Linha 4: DESCRIÇÃO Linha 1 -->
                <table class="form-table" style="margin-bottom: 2pt;">
                    <tr>
                        <td class="label-cell" style="width: 24%;">DESCRIÇÃO:</td>
                        <td class="field-underlined" style="width: 76%;"><?= htmlspecialchars($etiqueta['desc_linha1'] ?? ($etiqueta['descricao_produto'] ?? '')) ?></td>
                    </tr>
                </table>

                <!-- Linha 5: Segunda linha da descrição (sublinhado como na foto física) -->
                <table class="form-table" style="margin-bottom: 0;">
                    <tr>
                        <td class="field-underlined" style="width: 100%;"><?= !empty($etiqueta['desc_linha2']) ? htmlspecialchars($etiqueta['desc_linha2']) : '&nbsp;' ?></td>
                    </tr>
                </table>

                <!-- Linha divisória horizontal preta -->
                <div class="divider-black"></div>

                <!-- Linha 6: Rodapé com Gabarito e Volumes -->
                <table class="table-footer">
                    <tr>
                        <td style="width: 45%;">
                            <span class="label-cell" style="padding-right: 0;">GABARITO:</span>
                            <span class="gabarito-box"></span>
                        </td>
                        <td class="volumes-wrap" style="width: 55%;">
                            <span class="label-cell" style="padding-right: 0;">VOLUMES:</span>
                            <span class="volumes-line"></span>
                            <span class="volumes-slash">/</span>
                            <span class="volumes-line"></span>
                        </td>
                    </tr>
                </table>
            </div>
        <?php endforeach; ?>
    <?php else: ?>
        <div class="card-amplisign">
            <div style="text-align: center; padding-top: 50pt; font-size: 10pt;">
                <strong>Nenhum dado de retalho para impressão.</strong>
            </div>
        </div>
    <?php endif; ?>
</body>
</html>
