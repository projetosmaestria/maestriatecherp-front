<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;

/**
 * Controlador responsável pelo Dashboard de Projetos do módulo de Projetos.
 */
class ProjectDashboard extends BaseController
{
    /**
     * Exibe a página do Dashboard de Projetos.
     */
    public function index()
    {
        // Define metadados e ativação do menu lateral com carregamento do Select2
        $data = [
            'pagetitle' => 'Dashboard de Projetos',
            'controller' => '\App\Controllers\Project\ProjectDashboard',
            'method' => 'index',
            'styles' => [
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'
            ],
            'scripts' => [
                '/plugins/select2/js/select2.full.min.js'
            ]
        ];

        // Renderiza a view correspondente
        return view('project/project_dashboard', $data);
    }
}
