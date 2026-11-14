<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;

class Dashboard extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/daterangepicker/daterangepicker.css',
        ];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/moment/locale/pt-br.js'
        ];
        $this->context = [
            'pagetitle' => "Tela Inicial",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Atalhos da tela inicial: [rota, título, descrição, ícone, permissão]. Só aparecem as rotas que existem nesta
     * instalação; sem a permissão, o atalho continua visível com o cadeado e o clique mostra o aviso.
     */
    private const ATALHOS = [
        ['purchase/quotations', 'Cotações de compra', 'Preços dos fornecedores e mapa comparativo', 'fa-balance-scale', '029.01'],
        ['purchase/purchase_quotes', 'Orçamentos de compra', 'Em aberto, reprovados e cancelados', 'fa-file-invoice-dollar', '027.01'],
        ['purchase/purchase_orders', 'Pedidos de compra', 'Aprovados, a receber e recebidos', 'fa-truck-loading', '028.01'],
        ['purchase/receiving_check', 'Conferência do recebimento', 'Conferir o que chegou do fornecedor', 'fa-barcode', '028.09'],
        ['purchase/purchase_requests', 'Solicitações de compra', 'Pedidos internos de compra', 'fa-clipboard-list', '343.01'],
        ['purchase/supplier_rating', 'Avaliação de fornecedores', 'Nota (IQF) e classe A, B, C ou D de cada fornecedor', 'fa-medal', '1029.01'],
        ['purchase/supplier_occurrences', 'Ocorrências de fornecedor', 'Reclamações, não conformidades e planos de ação', 'fa-exclamation-triangle', '1030.01'],
        ['purchase/assembly_batch', 'Lotes de montagem', 'Consultar e acompanhar os lotes', 'fa-tasks', '063.01'],
        ['purchase/stock_movement', 'Movimentação de estoque', 'Entradas e saídas por produto', 'fa-exchange-alt', '051.01'],
        ['general/products', 'Produtos', 'Cadastro, estoque e custos', 'fa-box', '009.01'],
        ['general/providers', 'Fornecedores', 'Cadastro e prévia do fornecedor', 'fa-truck', '002.01'],
        ['purchase/price_tables', 'Tabelas de preços', 'Preços por tabela', 'fa-tags', '024.01'],
        ['purchase/margin_levels', 'Níveis de margem', 'Margens por nível', 'fa-layer-group', '372.01'],
        ['purchase/additional_margins', 'Margens adicionais', 'Acréscimos sobre a margem', 'fa-percentage', '339.01'],
        ['purchase/product_unlock', 'Desbloqueio de produtos', 'Produtos bloqueados para venda', 'fa-unlock-alt', '302.01'],
    ];

    /**
     * Tela inicial de Compras no visual aprovado para Vendas (view purchase/home_nova + dist/js/purchase/home_nova.js +
     * dist/css/telas_iniciais.css): ações de criar, atalhos e indicadores dos orçamentos de compra (GET /orcamentos_compra
     * com somente_total=1; 027.01 conferida na API, que também aplica as empresas liberadas).
     */
    public function index()
    {
        $rotas = service('routes')->getRoutes('GET');
        $this->context['atalhos'] = array_values(array_filter(self::ATALHOS, fn($a) => self::telaExiste($a[0], $rotas)));
        $this->context['styles'] = ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js'];
        $this->context['scripts_m'] = ['/dist/js/purchase/home_nova.js?' . @filemtime(FCPATH . 'dist/js/purchase/home_nova.js')];
        return view('purchase/home_nova', $this->context);
    }

    /** A tela existe nesta instalação: rota explícita ou controller da rota automática (ex.: purchase/stock_movement). */
    private static function telaExiste(string $rota, array $rotas): bool
    {
        if (array_key_exists($rota, $rotas)) {
            return true;
        }
        [$pasta, $tela] = array_pad(explode('/', $rota, 2), 2, '');
        return $tela !== '' && class_exists('App\\Controllers\\' . ucfirst($pasta) . '\\' . ucfirst($tela));
    }

}
