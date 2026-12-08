<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;

/**
 * Tela inicial do módulo Gerenciamento de Projetos (7): a carteira de projetos (decisões em
 * ../api/docs/projetos/tela_inicial_revisao.md). View project/home_nova + dist/js/project/home_nova.js +
 * dist/css/telas_iniciais.css, com os números de GET /projeto/painel (1023.01; cada bloco conferido pela permissão da
 * tela de origem na API, que também aplica as empresas liberadas).
 */
class ProjectDashboard extends BaseController
{
    /**
     * Atalhos da tela inicial: [rota, título, descrição, ícone, permissão]. Só aparecem as telas que existem nesta
     * instalação; sem a permissão, o atalho continua visível com o cadeado e o clique mostra o aviso.
     */
    private const ATALHOS = [
        ['project/projects', 'Projetos', 'Cadastro, prazos e prévia do projeto', 'fa-hard-hat', '1023.01'],
        ['project/project_activities', 'Atividades', 'Atividades dos projetos', 'fa-tasks', '1033.01'],
        ['project/projects_summary', 'Resumo dos projetos (portfólio)', 'Saúde, avanço, pedidos, contas e saldo de cada projeto', 'fa-table', '1023.01'],
        ['financial/payments', 'Pagamentos', 'Contas a pagar', 'fa-money-bill-wave', '115.01'],
        ['financial/receipts', 'Recebimentos', 'Contas a receber', 'fa-hand-holding-usd', '102.01'],
        ['general/quotes', 'Orçamentos de venda', 'Orçamentos dos projetos', 'fa-file-alt', '017.03'],
        ['general/sales', 'Pedidos de venda', 'Pedidos dos projetos', 'fa-shopping-cart', '019.03'],
        ['ppcp/production_orders', 'Ordens de produção', 'OPs dos pedidos dos projetos', 'fa-industry', '424.01'],
        ['general/collaborators', 'Colaboradores', 'Responsáveis e interessados', 'fa-user-tie', '003.01'],
    ];

    // Ações do menu "Mais ações" e da prévia do projeto (mesmas da listagem de Projetos), com a permissão da tela de destino
    private const AVISOS_ACOES = [
        'alterar' => '1023.03', 'pagar' => '115.01', 'receber' => '102.01', 'orcamentos' => '017.03', 'pedidos' => '019.03',
        'ops' => '424.01', 'atividades' => '1033.01', 'nova-atividade' => '1033.02', 'cronograma' => '1045.01',
    ];

    public function index()
    {
        $rotas = service('routes')->getRoutes('GET');
        return view('project/home_nova', [
            'pagetitle' => 'Tela Inicial',
            'controller' => '\App\Controllers\Project\ProjectDashboard',
            'method' => 'index',
            'atalhos' => array_values(array_filter(self::ATALHOS, fn($a) => array_key_exists($a[0], $rotas))),
            'avisos_acoes' => self::AVISOS_ACOES,
            'styles' => [
                '/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css'),
                '/dist/css/projeto_saude.css?' . @filemtime(FCPATH . 'dist/css/projeto_saude.css'),
            ],
            'scripts' => [],
            'scripts_m' => ['/dist/js/project/home_nova.js?' . @filemtime(FCPATH . 'dist/js/project/home_nova.js')],
        ]);
    }

    /** Endereço antigo (project/project_dashboard): a tela inicial é uma só. */
    public function antiga()
    {
        return redirect()->to(base_url('project/home'));
    }
}
