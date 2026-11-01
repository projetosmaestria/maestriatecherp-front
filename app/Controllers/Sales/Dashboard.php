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
     * Visual da tela inicial de Vendas (sales/home e sales/dashboard) e do CRM e BI > Dashboard de vendas.
     * true = tela nova (view sales/home_nova + dist/js/sales/home_nova.js, aprovada em 01/11/2026);
     * false = volta para a tela anterior (view sales/dashboard + dist/js/sales/painel_vendas.js), que segue intacta
     * e acessível em sales/home/anterior e crm/sales_dashboard/anterior. Para voltar, troque só esta linha.
     */
    protected const TELA_NOVA = true;

    /**
     * Tela inicial de Vendas: atalhos e o painel "Visão comercial" (GET /painel_vendas; permissões 394 - Dashboard de
     * Vendas). Os atalhos aparecem sempre; sem permissão, o clique mostra o aviso.
     */
    public function index()
    {
        return static::TELA_NOVA ? $this->telaNova() : $this->anterior();
    }

    /**
     * Tela anterior (backup), mantida sem alterações: sales/home/anterior (e crm/sales_dashboard/anterior).
     */
    public function anterior()
    {
        $this->scripts[] = '/plugins/chart.js/Chart.min.js';
        $this->scripts_m[] = '/dist/js/sales/painel_vendas.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/dashboard', $this->context);
    }

    /**
     * Endereço da prévia (sales/home/nova): a tela nova virou a oficial, então só redireciona.
     */
    public function nova()
    {
        return redirect()->to(base_url('sales/home'));
    }

    /**
     * Tela nova: mesmos dados e permissões da anterior, com o visual da tela de módulos e do menu lateral (CSS só
     * desta tela, escopado em .vendas-nova). Com $crm, vira o Dashboard de vendas do CRM e BI (sem as ações de vendas).
     */
    protected function telaNova()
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
