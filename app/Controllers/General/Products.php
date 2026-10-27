<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;

class Products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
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
            'pagetitle' => "Produtos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    public function index_simple() {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] ='/dist/js/general/products/simple/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/products/index_simple', $this->context);
    }

    public function index_configurable() {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] ='/dist/js/general/products/configurable/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/products/index_configurable', $this->context);
    }

    public function type()
    {
        return view('general/products/type', $this->context);
    }

    public function create_simple()
    {
        $this->styles[] = '/plugins/datatables-select/css/select.bootstrap4.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/plugins/datatables-select/js/dataTables.select.min.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/create.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/1.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/2.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/3.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/4.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/5.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;

        return view('general/products/form_simple', $this->context);
    }

    public function create_configurable()
    {
        $this->styles[] = '/plugins/datatables-select/css/select.bootstrap4.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/plugins/datatables-select/js/dataTables.select.min.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/create.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/1.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/2.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/3.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/4.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/5.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/6.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;

        return view('general/products/form_configurable', $this->context);
    }

    public function edit_simple($id)
    {
        $this->styles[] = '/plugins/datatables-select/css/select.bootstrap4.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/plugins/datatables-select/js/dataTables.select.min.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/edit.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/1.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/2.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/3.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/4.js';
        $this->scripts_m[] = '/dist/js/general/products/simple/5.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;

        return view('general/products/form_simple', $this->context);
    }

    public function edit_configurable($id)
    {
        $this->styles[] = '/plugins/datatables-select/css/select.bootstrap4.min.css';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/plugins/datatables-select/js/dataTables.select.min.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/edit.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/1.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/2.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/3.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/4.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/5.js';
        $this->scripts_m[] = '/dist/js/general/products/configurable/6.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;

        return view('general/products/form_configurable', $this->context);
    }

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/products/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/products/form', $this->context);
    }

    public function integrations($id, $type) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/integrations.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['type'] = $type;
        $this->context['id'] = $id;
        return view('general/products/integrations', $this->context);
    }

}
