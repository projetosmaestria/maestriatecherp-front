<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Etiqueta de Identificação - Amplisign</title>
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
            padding: 4pt 7pt 3pt 7pt;
            page-break-after: always;
            background: #ffffff;
            width: 100%;
        }
        .card-amplisign:last-child {
            page-break-after: avoid;
        }

        /* Logotipo AMPLISIGN COMUNICAÇÃO VISUAL */
        .logo-wrap {
            text-align: center;
            margin-bottom: 4pt;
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
            margin-top: 1.5pt;
        }

        /* Tabelas de campos com linhas sublinhadas */
        .form-table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
            margin-bottom: 3.5pt;
        }
        .form-table td {
            padding: 0;
            vertical-align: bottom;
        }

        .label-text {
            font-size: 8.5pt;
            font-weight: 900;
            color: #000000;
            white-space: nowrap;
            padding-right: 3pt;
        }
        .field-underlined {
            border-bottom: 1.2pt solid #000000;
            font-size: 8pt;
            font-weight: 700;
            color: #000000;
            padding-bottom: 1pt;
            padding-left: 2pt;
            text-transform: uppercase;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .field-underlined-line2 {
            width: 100%;
            border-bottom: 1.2pt solid #000000;
            font-size: 8pt;
            font-weight: 700;
            color: #000000;
            height: 11pt;
            padding-left: 2pt;
            padding-bottom: 1pt;
            margin-bottom: 3pt;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            text-transform: uppercase;
        }

        .divider-black {
            width: 100%;
            border-bottom: 1.5pt solid #000000;
            margin-top: 2pt;
            margin-bottom: 4pt;
        }

        /* Rodapé: Gabarito e Volumes */
        .table-footer {
            width: 100%;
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
                <!-- Logotipo Amplisign -->
                <div class="logo-wrap">
                    <div class="logo-title">AMPLISIGN</div>
                    <div class="logo-subtitle">COMUNICAÇÃO VISUAL</div>
                </div>

                <!-- Linha 1: CLIENTE e OP -->
                <table class="form-table">
                    <tr>
                        <td style="width: 72%;">
                            <table style="width: 100%; table-layout: fixed; border-collapse: collapse;">
                                <tr>
                                    <td class="label-text" style="width: 44pt;">CLIENTE:</td>
                                    <td class="field-underlined"><?= htmlspecialchars($etiqueta['cliente'] ?? '') ?></td>
                                </tr>
                            </table>
                        </td>
                        <td style="width: 3%;"></td>
                        <td style="width: 25%;">
                            <table style="width: 100%; table-layout: fixed; border-collapse: collapse;">
                                <tr>
                                    <td class="label-text" style="width: 22pt;">OP.:</td>
                                    <td class="field-underlined"><?= htmlspecialchars($etiqueta['op'] ?? '') ?></td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>

                <!-- Linha 2: OBRA -->
                <table class="form-table">
                    <tr>
                        <td class="label-text" style="width: 34pt;">OBRA:</td>
                        <td class="field-underlined"><?= htmlspecialchars($etiqueta['obra'] ?? '') ?></td>
                    </tr>
                </table>

                <!-- Linha 3: CIDADE e UF -->
                <table class="form-table">
                    <tr>
                        <td style="width: 75%;">
                            <table style="width: 100%; table-layout: fixed; border-collapse: collapse;">
                                <tr>
                                    <td class="label-text" style="width: 42pt;">CIDADE:</td>
                                    <td class="field-underlined"><?= htmlspecialchars($etiqueta['cidade'] ?? '') ?></td>
                                </tr>
                            </table>
                        </td>
                        <td style="width: 5%;"></td>
                        <td style="width: 20%;">
                            <table style="width: 100%; table-layout: fixed; border-collapse: collapse;">
                                <tr>
                                    <td class="label-text" style="width: 20pt;">UF.:</td>
                                    <td class="field-underlined"><?= htmlspecialchars($etiqueta['uf'] ?? '') ?></td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>

                <!-- Linha 4: DESCRIÇÃO Linha 1 -->
                <table class="form-table" style="margin-bottom: 0;">
                    <tr>
                        <td class="label-text" style="width: 60pt;">DESCRIÇÃO:</td>
                        <td class="field-underlined"><?= htmlspecialchars($etiqueta['desc_linha1'] ?? ($etiqueta['descricao_produto'] ?? '')) ?></td>
                    </tr>
                </table>

                <!-- Linha 5: Segunda linha da descrição (sublinhado como na foto física) -->
                <div class="field-underlined-line2"><?= !empty($etiqueta['desc_linha2']) ? htmlspecialchars($etiqueta['desc_linha2']) : '&nbsp;' ?></div>

                <!-- Linha divisória horizontal preta -->
                <div class="divider-black"></div>

                <!-- Linha 6: Rodapé com Gabarito e Volumes -->
                <table class="table-footer">
                    <tr>
                        <td style="width: 45%;">
                            <span class="label-text">GABARITO:</span>
                            <span class="gabarito-box"></span>
                        </td>
                        <td class="volumes-wrap" style="width: 55%;">
                            <span class="label-text">VOLUMES:</span>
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
