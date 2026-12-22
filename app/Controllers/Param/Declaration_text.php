<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Declaração de CSLL e PIS/Pasep (SAX desktop: ConfigDeclaracao.pas), impressa pelo Gerenciador de
 * faturamentos.
 */
class Declaration_text extends Company_text_base
{
    protected const PERMISSAO = '099.01';
    protected const TITULO = 'Declaração de CSLL e PIS/Pasep';
    protected const DOCUMENTO = 'declaracao';
    protected const DESCRICAO = 'O texto da declaração de isenção de CSLL e PIS/Pasep de cada empresa, com os dados do cliente e da nota.';
    protected const USO = 'Impressa em Gerenciador de faturamentos > Mais ações > Declaração de isenção de CSLL e PIS/Pasep, com o texto da empresa da nota. Sem texto, a declaração não é impressa.';
    protected const AJUDA = 'saxweb-declaracao-de-csll-e-pis-pasep';
}
