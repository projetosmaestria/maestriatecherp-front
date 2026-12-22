<?php

namespace App\Libraries;

/**
 * Tabelas dos relatórios em PDF com mais de um bloco (grupos, subtotais, listas de um registro), no estilo do modelo
 * padrão (includes/relatorio_pdf). Quebra a lista em blocos: uma tabela longa esgota a memória do Dompdf.
 */
class TabelaPdf
{
    private const LINHAS_POR_BLOCO = 50;

    public const ESTILOS = 'h2 { font-size: 9pt; color: #3d5170; margin: 10px 0 4px; } h3 { font-size: 8pt; color: #374151; margin: 6px 0 2px; }'
        . ' table.lista { margin-bottom: 0; } tr.total td { font-weight: bold; background: #e8eef5 !important; border-top: 1px solid #3d5170; }'
        . ' .nota { color: #4b5563; margin: 4px 0; }';

    /**
     * @param array $colunas [['Título', largura em %, alinhar à direita?], ...]
     * @param array $linhas  textos de cada linha, na ordem das colunas (escapados aqui)
     * @param array $total   textos da linha de total (opcional)
     */
    public static function html(array $colunas, array $linhas, array $total = []): string
    {
        $cabecalho = '<thead><tr>' . implode('', array_map(
            fn($c) => '<th style="width:' . $c[1] . '%"' . (!empty($c[2]) ? ' class="direita"' : '') . '>' . esc($c[0]) . '</th>',
            $colunas
        )) . '</tr></thead>';
        $blocos = array_chunk($linhas, self::LINHAS_POR_BLOCO) ?: [[]];
        $ultimo = count($blocos) - 1;
        $html = '';
        foreach ($blocos as $i => $bloco) {
            $corpo = implode('', array_map(fn($l) => self::linha($colunas, $l), $bloco));
            if ($i === $ultimo && $total) {
                $corpo .= self::linha($colunas, $total, 'total');
            }
            $html .= '<table class="lista">' . ($i === 0 ? $cabecalho : self::larguras($colunas)) . '<tbody>' . $corpo . '</tbody></table>';
        }
        return $html;
    }

    private static function linha(array $colunas, array $valores, string $classe = ''): string
    {
        $celulas = '';
        foreach (array_values($valores) as $i => $valor) {
            $celulas .= '<td' . (!empty($colunas[$i][2]) ? ' class="num direita"' : '') . '>' . nl2br(esc((string) $valor)) . '</td>';
        }
        return '<tr' . ($classe ? ' class="' . $classe . '"' : '') . '>' . $celulas . '</tr>';
    }

    /** Mantém as colunas alinhadas nos blocos seguintes, sem repetir o cabeçalho. */
    private static function larguras(array $colunas): string
    {
        return '<colgroup>' . implode('', array_map(fn($c) => '<col style="width:' . $c[1] . '%">', $colunas)) . '</colgroup>';
    }
}
