<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;

class Clients extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];

    public function __construct() {
        $this->styles = [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Clientes",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];

        helper(['Form']);
    }

    public function index() {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/clients/index', $this->context);
    }

    public function create() {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['styles'] = $this->styles;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        return view('general/clients/form', $this->context);
    }

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['styles'] = $this->styles;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        return view('general/clients/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['styles'] = $this->styles;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        return view('general/clients/form', $this->context);
    }

}
