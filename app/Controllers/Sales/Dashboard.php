<?php

namespace App\Controllers\Sales;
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
     * Tela inicial de Vendas (sales/home e sales/dashboard) e CRM e BI > Dashboard de vendas: atalhos e o painel
     * "Visão comercial" (GET /painel_vendas; permissões 394 - Dashboard de Vendas), com o CSS só desta tela, escopado
     * em .vendas-nova. Os atalhos aparecem sempre; sem permissão, o clique mostra o aviso. Com $crm (Sales_dashboard),
     * vira o Dashboard de vendas do CRM e BI (sem as ações de vendas).
     */
    public function index()
    {
        $this->styles[] = '/dist/css/vendas_home_nova.css?' . @filemtime(FCPATH . 'dist/css/vendas_home_nova.css');
        $this->scripts[] = '/plugins/chart.js/Chart.min.js';
        $this->scripts_m[] = '/dist/js/sales/home_nova.js?' . @filemtime(FCPATH . 'dist/js/sales/home_nova.js');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/home_nova', $this->context);
    }

}
