<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Termo dos livros fiscais (SAX desktop: ConfigTermo.pas): o texto dos termos de abertura e de encerramento.
 */
class Fiscal_term_text extends Company_text_base
{
    protected const PERMISSAO = '334.01';
    protected const TITULO = 'Termo de abertura/encerramento dos livros fiscais';
    protected const DOCUMENTO = 'termo';
    protected const DESCRICAO = 'O texto dos termos de abertura e de encerramento dos livros de entradas e de saídas de cada empresa.';
    protected const USO = 'Usado em Contábil e Escrita > Termos abertura/encerramento. Se houver um modelo de termo em Modelos de documentos, ele vale no lugar deste texto; sem nenhum dos dois, sai o termo padrão.';
    protected const AJUDA = 'saxweb-termo-de-abertura-e-encerramento-dos-livros-fiscais';
}
