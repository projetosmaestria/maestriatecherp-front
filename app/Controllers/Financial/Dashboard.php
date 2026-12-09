<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Dashboard extends BaseController
{
    protected $context = [];

    /**
     * Atalhos da tela inicial: [rota, título, descrição, ícone, permissão]. Primeiro as telas do dia a dia, depois os
     * painéis. Só aparecem as telas que existem nesta instalação; sem a permissão, o atalho continua visível com o
     * cadeado e o clique mostra o aviso.
     */
    private const ATALHOS = [
        ['financial/receipts', 'Recebimentos', 'Contas a receber e baixas', 'fa-hand-holding-usd', '102.01'],
        ['financial/payments', 'Pagamentos', 'Contas a pagar e aprovação', 'fa-money-bill-wave', '115.01'],
        ['financial/collections', 'Cobranças', 'Boletos, cartas e WhatsApp', 'fa-envelope-open-text', '113.01'],
        ['financial/conciliations', 'Conciliação bancária', 'Extrato OFX/Open Finance e lançamentos', 'fa-university', '120.01'],
        ['financial/movement_accounts', 'Contas movimento', 'Contas e saldos', 'fa-wallet', '122.01'],
        ['financial/cash_flow', 'Fluxo de caixa', 'Previsto e realizado por dia', 'fa-stream', '150.01'],
        ['financial/received_checks', 'Cheques recebidos', 'Em carteira, depositados e devolvidos', 'fa-money-check', '103.01'],
        ['financial/card_reconciliation', 'Conciliação de cartões', 'Vendas e recebimentos de cartão', 'fa-credit-card', '433.87'],
        ['financial/billings', 'Faturamentos', 'Gerenciador de faturamentos', 'fa-file-invoice', '033.01'],
        ['financial/financial_plan', 'Plano financeiro', 'Contas do plano financeiro', 'fa-sitemap', '064.01'],
        ['financial/dre', 'DRE Gerencial', 'Resultado do período', 'fa-chart-area', '149.01'],
        ['financial/dashboard_financial', 'Dashboard Financeiro', 'Realizado, previsto e saldo das contas', 'fa-chart-line', '720.01'],
        ['financial/dashboard_competence', 'Dashboard Competência', 'Receitas e despesas por competência', 'fa-balance-scale', '722.01'],
        ['financial/annual_competent', 'Dashboard Competência Anual', 'Planos financeiros nos 12 meses', 'fa-clipboard-check', '723.01'],
        ['financial/dashboard_cashier', 'Dashboard Caixa', 'Extrato conciliado por plano financeiro', 'fa-chart-bar', '724.01'],
        ['financial/annual_cashier', 'Dashboard Caixa Anual', 'Extrato conciliado nos 12 meses', 'fa-cash-register', '725.01'],
    ];

    public function __construct() {
        $this->context = [
            'pagetitle' => "Tela Inicial",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
    }

    /**
     * Tela inicial do Financeiro no visual das telas iniciais (view financial/dashboards/home_nova +
     * dist/js/financial/home_nova.js + dist/css/telas_iniciais.css): ações de criar, atalhos (telas e painéis), o saldo
     * das contas de hoje (GET /contas_movimento: saldo do sistema e conciliado, contas e empresas liberadas; cartões
     * com a permissão 122.01) e os indicadores de GET /analise_contas_receber (102.01) e GET /analise_contas_pagar
     * (115.01), conferidos na API, que também aplica as empresas liberadas. Indicadores e listas abrem Recebimentos,
     * Pagamentos ou Contas movimento já filtrados.
     */
    public function index()
    {
        $rotas = service('routes')->getRoutes('GET');
        $this->context['atalhos'] = array_values(array_filter(self::ATALHOS, fn($a) => self::telaExiste($a[0], $rotas)));
        $this->context['styles'] = ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js'];
        $this->context['scripts_m'] = ['/dist/js/financial/home_nova.js?' . @filemtime(FCPATH . 'dist/js/financial/home_nova.js')];
        return view('financial/dashboards/home_nova', $this->context);
    }

    /** A tela existe nesta instalação: rota explícita ou controller da rota automática (ex.: financial/receipts). */
    private static function telaExiste(string $rota, array $rotas): bool
    {
        if (array_key_exists($rota, $rotas)) {
            return true;
        }
        [$pasta, $tela] = array_pad(explode('/', $rota, 2), 2, '');
        $pastas = ['financial' => 'Financial', 'general' => 'General'];
        return $tela !== '' && isset($pastas[$pasta]) && class_exists('App\\Controllers\\' . $pastas[$pasta] . '\\' . ucfirst($tela));
    }
}
