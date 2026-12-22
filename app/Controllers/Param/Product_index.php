<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Índice dos produtos indexados (SAX desktop: Configurações > Índice financeiro, Indice.pas): o número que
 * multiplica custos e preços dos produtos indexados. Não é o cadastro de Financeiro > Índice financeiro. API
 * /indice_produtos.
 */
class Product_index extends Supervisor_base
{
    protected const PERMISSAO = '066.01';
    protected const TITULO = 'Índice dos produtos indexados';
    protected const PAGINA = 'product_index';
}
