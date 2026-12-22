<?php

namespace App\Controllers\Param;

/**
 * Base das telas com o texto de um documento por empresa (declaração, recibo, termo dos livros fiscais e holerite): a
 * mesma página e o mesmo JS, com a API /textos_empresa/<DOCUMENTO>. Cada tela declara as constantes.
 */
abstract class Company_text_base extends Supervisor_base
{
    protected const PAGINA = 'company_text';

    /** Documento na API: declaracao, recibo, termo ou holerite. */
    protected const DOCUMENTO = '';
    /** O que o texto faz, abaixo do título. */
    protected const DESCRICAO = '';
    /** Onde o texto é usado e o que vale sem ele. */
    protected const USO = '';
    /** Página da wiki. */
    protected const AJUDA = '';
    /** O desktop guarda também se o recibo matricial usa formulário razão. */
    protected const FORMULARIO_RAZAO = false;

    protected function contexto(): array
    {
        return [
            'documento'        => static::DOCUMENTO,
            'descricao'        => static::DESCRICAO,
            'uso'              => static::USO,
            'ajuda'            => static::AJUDA,
            'formulario_razao' => static::FORMULARIO_RAZAO,
        ];
    }
}
