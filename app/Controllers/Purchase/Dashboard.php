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

    public function index()
    {
        $this->scripts_m[] ='/dist/js/purchase/dashboard.js';
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/dashboard', $this->context);
    }
    
}
