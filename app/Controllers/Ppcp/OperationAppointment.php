<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * Controller responsável pela tela de Apontamento de Produção (bipagem de operação,
 * entradas de material, apontamentos de tempo e paradas) no módulo PPCP.
 */
class OperationAppointment extends BaseController
{
    /**
     * Carrega a página de Apontamento de Produção.
     */
    public function index()
    {
        if ($negado = sem_permissao('400.01', 'ppcp/home')) {
            return $negado;
        }
        helper(['url', 'Form']);

        $data = [
            'pagetitle' => 'Apontamento de Produção',
            'controller' => '\App\Controllers\Ppcp\OperationAppointment',
            'method' => 'index',
            'styles' => [
                base_url('plugins/select2/css/select2.min.css'),
                base_url('plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css')
            ],
            'scripts' => [
                base_url('plugins/select2/js/select2.full.min.js')
            ],
            'scripts_m' => [
                base_url('dist/js/ppcp/operation_appointment.js?v=' . (file_exists(FCPATH . 'dist/js/ppcp/operation_appointment.js') ? filemtime(FCPATH . 'dist/js/ppcp/operation_appointment.js') : time()))
            ]
        ];

        return view('ppcp/operation_appointment', $data);
    }
}
