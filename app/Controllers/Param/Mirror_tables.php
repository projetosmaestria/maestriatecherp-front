<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Atualizar tabelas espelho (SAX desktop: Configurações > Supervisor, gerarTabelasEspelho em Funcoes.pas):
 * estrutura das tabelas espelho do SPED igual à das tabelas de origem. API /tabelas_espelho.
 */
class Mirror_tables extends Supervisor_base
{
    protected const PERMISSAO = '715.01';
    protected const TITULO = 'Atualizar tabelas espelho';
    protected const PAGINA = 'mirror_tables';
}
