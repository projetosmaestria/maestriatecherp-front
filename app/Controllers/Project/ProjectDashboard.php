<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;

/**
 * Controlador responsável pelo Dashboard de Projetos do módulo de Projetos.
 */
class ProjectDashboard extends BaseController
{
    /**
     * Tela inicial no visual aprovado para Vendas (view project/home_nova + dist/css/telas_iniciais.css), com o mesmo
     * conteúdo e o mesmo script da tela anterior (dist/project/project_dashboard.js).
     * Para voltar à tela anterior, troque o corpo deste método por `return $this->anterior();`.
     */
    public function index()
    {
        $data = $this->contexto();
        $data['styles'][] = '/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css');
        return view('project/home_nova', $data);
    }

    /**
     * Tela anterior (backup, sem alterações): project/home/anterior.
     */
    public function anterior()
    {
        // Renderiza a view correspondente
        return view('project/project_dashboard', $this->contexto());
    }

    private function contexto(): array
    {
        // Define metadados e ativação do menu lateral com carregamento do Select2
        return [
            'pagetitle' => 'Tela Inicial',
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
    }
}
