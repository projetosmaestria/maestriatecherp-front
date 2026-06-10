<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * Controller responsavel pelo painel (Dashboard) do modulo PPCP.
 */
class Dashboard extends BaseController
{
    /**
     * Exibe o painel de informacoes gerais do PPCP.
     */
    public function index()
    {
        // Configura metadados para destaque na barra lateral
        $data = [
            'pagetitle' => 'Dashboard PPCP',
            'controller' => '\App\Controllers\Ppcp\Dashboard',
            'method' => 'index'
        ];

        // Carrega a view de painel do PPCP
        return view('ppcp/dashboard/index', $data);
    }
}
