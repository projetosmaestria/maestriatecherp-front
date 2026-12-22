<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;

/**
 * Pedagogia > Dashboard, a tela inicial do módulo (5). Desktop: u_dashboardpedagogico (decisões de 22/12/2026).
 * View pedagogia/home + dist/js/pedagogia/home.js + dist/css/telas_iniciais.css, com os números de GET /pedagogia/painel.
 * Sem permissão própria: cada bloco segue a tela de origem na API (434.01, 1059.01, 1061.01, 463.01) e, sem ela,
 * aparece com o cadeado.
 */
class Dashboard extends BaseController
{
    /** Atalhos: [rota, título, descrição, ícone, permissão]. Sem a permissão continuam visíveis, com o cadeado. */
    private const ATALHOS = [
        ['pedagogia/cadastros/turmas', 'Turmas', 'Horários, alunos e andamento', 'fa-users', '434.01'],
        ['pedagogia/cadastros/pautas', 'Pautas de chamada', 'Lançar a chamada das aulas', 'fa-clipboard-list', '1059.01'],
        ['pedagogia/cadastros/presencas', 'Aluno x presença', 'Faltas, contato e justificativas', 'fa-user-check', '1059.01'],
        ['pedagogia/cadastros/reposicoes', 'Reposições', 'Agenda de aulas repostas', 'fa-redo', '1059.01'],
        ['pedagogia/cadastros/avaliacoes', 'Avaliações', 'Notas e médias das turmas', 'fa-star-half-alt', '1061.01'],
        ['pedagogia/cadastros/transferencias', 'Transferências', 'Alunos que mudaram de turma', 'fa-exchange-alt', '1062.01'],
        ['pedagogia/cadastros/extra_classes', 'Atividades extra classe', 'Oficinas, palestras e cursos livres', 'fa-running', '463.01'],
        ['pedagogia/cadastros/cursos', 'Cursos', 'Disciplinas, pacotes e mínimos', 'fa-graduation-cap', '1055.01'],
    ];

    public function index()
    {
        return view('pedagogia/home', [
            'pagetitle' => 'Dashboard da Pedagogia',
            'controller' => '\App\Controllers\Pedagogia\Dashboard',
            'method' => 'index',
            'atalhos' => self::ATALHOS,
            'styles' => ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')],
            'scripts' => ['/plugins/chart.js/Chart.min.js'],
            'scripts_m' => ['/dist/js/pedagogia/home.js?' . @filemtime(FCPATH . 'dist/js/pedagogia/home.js')],
        ]);
    }
}
