<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;

/**
 * CRM > Painel do CRM: tela inicial do módulo CRM, com os indicadores de leads, oportunidades, minhas tarefas e a
 * evolução dos últimos 6 meses (GET /crm_painel na API; public/dist/js/crm/painel.js).
 * A tela abre para qualquer usuário do módulo: cada bloco segue a permissão da tela de origem (191.01 leads, 190.01
 * oportunidades), conferida na API; sem ela o bloco aparece com cadeado e o clique mostra o caminho da liberação.
 */
class Painel extends BaseController
{
    public function index()
    {
        helper(['url']);
        return view('crm/painel', [
            'pagetitle' => 'Painel do CRM',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/crm/painel.js'],
        ]);
    }
}
