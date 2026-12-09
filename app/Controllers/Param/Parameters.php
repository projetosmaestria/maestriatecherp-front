<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Parâmetros > Parâmetros do sistema: parâmetros do desktop usados pelas telas do Maestria ERP que valem para a
 * aplicação inteira, por assunto, com a explicação de cada um (os por empresa ficam em Empresas > Parâmetros da
 * empresa, aba Regras das telas). Os valores são os mesmos do SAX desktop.
 * Dados e gravação: API /parametros_sistema (076.01).
 */
class Parameters extends BaseController
{
    // Aba Venda e Faturamento > Supervisor > 076 - Parâmetros do sistema
    private const PERMISSAO_SISTEMA = '076.01';

    public function index()
    {
        // Consultar fica liberado (a tela só mostra configurações); gravar exige a permissão de cada parte
        return view('param/parameters/index', [
            'pagetitle'   => 'Parâmetros do sistema',
            'controller'  => service('router')->controllerName(),
            'method'      => service('router')->methodName(),
            // select2: listas de vários valores (ex.: transações do ranqueamento de vendas)
            'styles'      => ['/plugins/toastr/toastr.min.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'],
            'scripts'     => ['/plugins/toastr/toastr.min.js', '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js'],
            'scripts_m'   => ['/dist/js/param/parameters/index.js'],
            'permissoes'  => ['sistema' => self::PERMISSAO_SISTEMA],
        ]);
    }
}
