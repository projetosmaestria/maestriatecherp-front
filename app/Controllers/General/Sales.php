<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

class Sales extends BaseController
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
            '/plugins/toastr/toastr.min.js',
            '/plugins/select2/js/select2.full.min.js',
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Vendas",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
        helper(['url', 'Form', 'Curl', 'Params']);
    }

    // Listagem no padrão de telas (App\Libraries\ListagemVendas); os formulários abaixo continuam os antigos
    public function index() {
        return ListagemVendas::tela('pedidos');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('pedidos', (string) $formato, $this->request);
    }

    public function type()
    {
        return view('general/sales/type', $this->context);
    }

    public function create(){
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/dist/js/pages/sales_contents.js';
        // sales_new.js usa import: precisa ir como módulo (antes ia em scripts e dava "Cannot use import statement outside a module")
        $this->scripts_m[] = '/dist/js/api_config.js';
        $this->scripts_m[] = '/dist/js/pages/sales_new.js';
        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['scripts'] = $this->scripts;

        return view('sales/create', $this->context);
    }

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    // Nova OS: no desktop usa o formulário único (Sales::budget com tipo 3); no celular continua a tela própria
    public function work_order(){
        if (!session()->get('mobile')) {
            return redirect()->to(base_url('sales/budget?tipo=3'));
        }
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        //$this->scripts_m[] = '/dist/js/pages/sales_modules/helper_form_sale.js';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/pages/sales_mobile.js';
        else
            $this->scripts_m[] = '/dist/js/pages/sales_new.js';

        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = api_url_empresa(true);
        
        if (session()->get('mobile')) {
            return view('general/sales/m_work_order', $this->context);
        }
        return view('general/sales/work_order', $this->context);
    }

}
