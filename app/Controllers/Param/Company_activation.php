<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Ativar ou atualizar empresa (SAX desktop: Configurações > Supervisor, TCAD.ConsultaDadosEmpresa): atualiza
 * o cadastro da empresa com os dados da MaestriaTech, campo a campo. Gravar exige a 315.03. API /empresa_xkey.
 */
class Company_activation extends Supervisor_base
{
    protected const PERMISSAO = '315.01';
    protected const TITULO = 'Ativar ou atualizar empresa';
    protected const PAGINA = 'company_activation';

    protected function contexto(): array
    {
        return ['aviso_alterar' => bloqueio_permissao('315.03', 'data-aviso-alterar')];
    }
}
