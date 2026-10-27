<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;

class Addressing extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/sweetalert2/sweetalert2.min.css'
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
            '/plugins/toastr/toastr.min.js',
            '/plugins/sweetalert2/sweetalert2.all.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Endereçamento",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    public function index() {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] ='/dist/js/purchase/addressing/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/addressing/index', $this->context);
    }

    public function create() {
        $this->styles[] = '/plugins/bootstrap-switch/css/bootstrap3/bootstrap-switch.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/purchase/addressing/create.js';
        $this->context['method'] = 'create';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/addressing/form', $this->context);
    }

    public function edit($id) {
        $this->styles[] = '/plugins/bootstrap-switch/css/bootstrap3/bootstrap-switch.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/purchase/addressing/edit.js';
        $this->context['method'] = 'edit';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('purchase/addressing/form', $this->context);
    }

    public function view($id) {
        $this->styles[] = '/plugins/bootstrap-switch/css/bootstrap3/bootstrap-switch.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/purchase/addressing/view.js';
        $this->context['method'] = 'view';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('purchase/addressing/form', $this->context);
    }

    public function linkProduct() {
        $this->scripts_m[] = '/dist/js/purchase/addressing/link_product.js';
        $this->context['pagetitle'] = "Vínculo de Produtos ao Endereçamento";
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/addressing/link_product', $this->context);
    }

    public function link_product_req() {
        $this->scripts_m[] = '/dist/js/purchase/addressing/link_product_req.js';
        $this->context['pagetitle'] = "Requisições Solicitadas";
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/addressing/link_product_req', $this->context);
    }
}
