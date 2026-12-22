<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Grupos de produtos por empresa (SAX desktop: Configurações > Supervisor,
 * u_cadastroParametrosGruposProdutos.pas): os grupos que o relatório Estoque e entrega futura oferece marcar ao escolher
 * a empresa. API /empresas_grupos.
 */
class Company_groups extends Supervisor_base
{
    protected const PERMISSAO = '076.01';
    protected const TITULO = 'Grupos de produtos por empresa';
    protected const PAGINA = 'company_groups';
}
