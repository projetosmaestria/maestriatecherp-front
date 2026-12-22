<?php

namespace App\Libraries;

/**
 * Documento com o texto configurado na empresa (declaração, recibo e holerite): a API devolve o texto com as tags já
 * trocadas e aqui ele vira a página que o Dompdf imprime. Forma H = HTML; M = texto de impressora matricial, em fonte de
 * largura fixa.
 */
class TextoConfigurado
{
    private const QUEBRA = '<div style="page-break-after: always"></div>';

    /** Bytes do PDF (A4), com o texto repetido em cada via. */
    public static function pdf(string $texto, string $forma, string $titulo, int $vias = 1): string
    {
        return DocumentoPdf::gerar(self::pagina($texto, $forma, $titulo, $vias));
    }

    /** Página HTML pronta para o Dompdf. */
    public static function pagina(string $texto, string $forma, string $titulo, int $vias = 1): string
    {
        if ($forma !== 'H') {
            return self::moldura('<pre>' . esc($texto) . '</pre>', $titulo, $vias);
        }
        $html = self::limpar($texto);
        // Página completa (com <body>): vale a formatação dela, e só o conteúdo se repete nas vias
        $corpo = stripos($html, '<body');
        $inicio = $corpo === false ? false : strpos($html, '>', $corpo);
        if ($inicio !== false) {
            $fim = strripos($html, '</body>') ?: strlen($html);
            return substr($html, 0, $inicio + 1) . self::repetir(substr($html, $inicio + 1, $fim - $inicio - 1), $vias) . '</body></html>';
        }
        return self::moldura($html, $titulo, $vias);
    }

    /** HTML configurado pela empresa: sem scripts, eventos, quadros ou recursos externos. */
    public static function limpar(string $html): string
    {
        $html = preg_replace('#<(script|style|iframe|object|embed|link|meta)\b[^>]*>.*?</\1>#is', '', $html);
        $html = preg_replace('#<(script|iframe|object|embed|link|meta)\b[^>]*/?>#is', '', $html);
        $html = preg_replace('#\son\w+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $html);
        return preg_replace('#(href|src)\s*=\s*("|\')\s*javascript:[^"\']*\2#i', '$1=$2#$2', $html);
    }

    private static function repetir(string $conteudo, int $vias): string
    {
        return implode(self::QUEBRA, array_fill(0, max(1, $vias), $conteudo));
    }

    private static function moldura(string $conteudo, string $titulo, int $vias): string
    {
        return '<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>' . esc($titulo) . '</title><style>
            @page { margin: 20mm 18mm; }
            body { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #111827; line-height: 1.5; }
            pre { font-family: "DejaVu Sans Mono", monospace; font-size: 8.5pt; white-space: pre-wrap; line-height: 1.35; }
        </style></head><body>' . self::repetir($conteudo, $vias) . '</body></html>';
    }
}
