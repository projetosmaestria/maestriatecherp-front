<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * Controller responsável pelo Painel de Operações estilo Kanban e Lista no módulo PPCP.
 */
class OperationsPanel extends BaseController
{
    /**
     * Carrega a página do Painel de Operações.
     */
    public function index()
    {
        helper(['url', 'Form']);

        $data = [
            'pagetitle' => 'Painel de Operações',
            'controller' => '\App\Controllers\Ppcp\OperationsPanel',
            'method' => 'index',
            'scripts' => [
                base_url('plugins/moment/moment.min.js'),
                base_url('plugins/select2/js/select2.full.min.js')
            ],
            'scripts_m' => [
                base_url('dist/js/ppcp/operations_panel.js')
            ]
        ];

        // Carrega a view correspondente
        return view('ppcp/operations_panel', $data);
    }
}
