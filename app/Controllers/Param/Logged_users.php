<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Usuários logados (SAX desktop: Configurações > Supervisor, uComputadoresLogados.pas): acessos do Maestria ERP
 * desktop e conexões do banco de dados. Limpar os acessos e encerrar conexões é só do supervisor. API /usuarios_logados.
 */
class Logged_users extends Supervisor_base
{
    protected const PERMISSAO = '065.01';
    protected const TITULO = 'Usuários logados';
    protected const PAGINA = 'logged_users';

    private const AVISO_SUPERVISOR = 'Somente um supervisor (ou o acesso restrito) pode limpar os acessos ou encerrar conexões do banco.';

    protected function contexto(): array
    {
        return ['bloqueio' => Novidades::supervisor() ? '' : 'data-sem-permissao="' . esc(self::AVISO_SUPERVISOR, 'attr') . '"'];
    }
}
