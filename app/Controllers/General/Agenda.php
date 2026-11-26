<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

/**
 * Venda e Faturamento > Utilitários > Agenda (TfrmAgenda do desktop): o calendário dos compromissos por colaborador
 * ou departamento, com o cadastro do compromisso (envolvidos, lead, "relativo a" e lembrete). Os dados e as regras
 * ficam na API /agenda.
 *
 * Permissões (578 - Agenda - Vendas > Utilitários): 578.01 para a tela; 578.02 novo, 578.03 alterar, 578.04 excluir;
 * 578.05 ver a agenda de outros colaboradores.
 */
class Agenda extends BaseController
{
    private const PERMISSAO = '578.01';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/agenda/index', [
            'pagetitle' => 'Agenda',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/fullcalendar/main.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js', '/plugins/fullcalendar/main.min.js', '/plugins/fullcalendar/locales/pt-br.js'],
            'scripts_m' => ['/dist/js/general/agenda/index.js'],
        ]);
    }
}
