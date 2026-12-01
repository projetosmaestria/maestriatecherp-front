<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

class Pending_separation extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct()
    {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [
            '/dist/js/general/pending_separation/index.js'
        ];

        $this->context = [
            'pagetitle' => "Spr. Pendentes",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    public function index()
    {
        return view('general/pending_separation/index', $this->context);
    }
}
