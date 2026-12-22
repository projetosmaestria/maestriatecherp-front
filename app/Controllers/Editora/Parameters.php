<?php

namespace App\Controllers\Editora;

/**
 * Editora > Parâmetros > Parâmetros gerais (SAX desktop: u_cadastroparametroEditora.pas): os status que as rotinas da
 * Editora aplicam ao contrato, por empresa. Tudo na API /editora/parametros.
 */
class Parameters extends Editora_base
{
    protected const PERMISSAO = '460.01';
    protected const TITULO = 'Parâmetros gerais da Editora';
    protected const PAGINA = 'parameters';
}
