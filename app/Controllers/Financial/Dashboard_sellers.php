<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Dashboard_sellers extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/daterangepicker/daterangepicker.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
        ];
        $this->scripts = [
        '/plugins/jquery/jquery.min.js',
        '/plugins/bootstrap/js/bootstrap.bundle.min.js',
        '/plugins/moment/moment.min.js',
        '/plugins/moment/locale/pt-br.js',
        '/plugins/daterangepicker/daterangepicker.js',
        '/plugins/select2/js/select2.full.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/3.7.1/chart.min.js',
        '/plugins/datatables/jquery.dataTables.min.js',
        '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
        '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
        '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
    ];
        $this->context = [
            'pagetitle' => "Dashboard Vendedores",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {   
        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/financial/dashboards/m_dashboard_sellers.js';
        else
            $this->scripts_m[] = '/dist/js/financial/dashboards/dashboard_sellers.js';

        $this->context['scripts_m'] = $this->scripts_m;

        if (session()->get('mobile')) {
            return view('financial/dashboards/m_dashboard_sellers', $this->context);
        }
        return view('financial/dashboards/dashboard_sellers', $this->context);
    }

}
