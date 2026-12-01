<?php

namespace App\Libraries;

use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * PDF de um documento montado pelos modelos de documentos (Parâmetros > Modelos de documentos): a API devolve o HTML
 * pronto (POST /documento_modelo/render ou /previa) e aqui o Dompdf gera o arquivo. Usado na impressão com modelo e no
 * envio do contrato para assinatura eletrônica.
 */
class DocumentoPdf
{
    /** HTML pronto da API → bytes do PDF (A4; logomarca BMP vira PNG, que o Dompdf exibe; total de páginas). */
    public static function gerar(string $html, string $orientacao = 'retrato'): string
    {
        $html = preg_replace_callback('/data:image\/bmp;base64,([A-Za-z0-9+\/=]+)/', function ($m) {
            return Exportacao::logoDataUri('image/bmp', $m[1]) ?? 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
        }, $html);
        $montar = function (string $html) use ($orientacao) {
            $opcoes = new Options();
            $opcoes->set('defaultFont', 'DejaVu Sans');
            $opcoes->set('isRemoteEnabled', false);
            $opcoes->set('isPhpEnabled', false);
            $opcoes->set('isJavascriptEnabled', false);
            $pdf = new Dompdf($opcoes);
            $pdf->loadHtml($html, 'UTF-8');
            $pdf->setPaper('A4', $orientacao === 'paisagem' ? 'landscape' : 'portrait');
            $pdf->render();
            return $pdf;
        };
        $pdf = $montar($html);
        // "Total de páginas" ({{pagina.total}}): o Dompdf não conta as páginas por CSS no cabeçalho/rodapé fixos; a
        // primeira montagem conta e a segunda escreve o número
        if (strpos($html, 'doc-pag-total') !== false) {
            $total = $pdf->getCanvas()->get_page_count();
            $pdf = $montar(str_replace('<span class="doc-pag-total"></span>', '<span>' . $total . '</span>', $html));
        }
        return $pdf->output();
    }
}
