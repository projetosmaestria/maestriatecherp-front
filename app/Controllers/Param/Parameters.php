<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Parâmetros > Parâmetros do sistema: por enquanto só os parâmetros do cadastro e da listagem de clientes,
 * do sistema (todas as empresas) e de cada empresa, com a explicação de cada um. Os valores são os mesmos do
 * SAX desktop (Parâmetros do sistema > Geral > Clientes e Empresa > Parâmetros).
 * Dados e gravação: API /parametros_clientes (076.01 para o sistema, 315.03 para as empresas).
 */
class Parameters extends BaseController
{
    // Aba Venda e Faturamento > Supervisor > 076 - Parâmetros do sistema / 315 - Cadastro/parâmetros de empresas
    private const PERMISSAO_SISTEMA = '076.01';
    private const PERMISSAO_EMPRESAS = '315.03';

    public function index()
    {
        // Consultar fica liberado (a tela só mostra configurações); gravar exige a permissão de cada parte
        return view('param/parameters/index', [
            'pagetitle'   => 'Parâmetros do sistema',
            'controller'  => service('router')->controllerName(),
            'method'      => service('router')->methodName(),
            'styles'      => ['/plugins/toastr/toastr.min.css'],
            'scripts'     => ['/plugins/toastr/toastr.min.js'],
            'scripts_m'   => ['/dist/js/param/parameters/index.js'],
            'permissoes'  => ['sistema' => self::PERMISSAO_SISTEMA, 'empresa' => self::PERMISSAO_EMPRESAS],
        ]);
    }
}
