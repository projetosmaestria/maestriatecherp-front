<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;

class TagliariSheets extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl = null;

    public function __construct() {
        // Tela feita só para a Tagliari (app/Config/Empresas.php): nas demais empresas a rota não existe
        if (!empresa_recurso('planilhas_tagliari')) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }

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
            'pagetitle' => "Tagliari",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index($upload = null) {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] ='/dist/js/general/tagliarisheets/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['upload'] = $upload;

        return view('general/tagliarisheets/index', $this->context);
    }

    public function create() {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        return view('general/tagliarisheets/form', $this->context);
    }

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        return view('general/tagliarisheets/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        return view('general/tagliarisheets/form', $this->context);
    }

    public function upload() {
        $curlFile = new \CURLFile($_FILES['planilha']['tmp_name'], $_FILES['planilha']['type'], $_FILES['planilha']['name']);

        $ch = curl_init(api_url_empresa() . '/tagliari_planilha/planilha');
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, [
            'planilha' => $curlFile,
        ]);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'token-api-sax: ' . curl_opts()["headers"]["token-api-sax"],
            'x-empresa: ' . empresa_cnpj(),
            'x-access-token: ' . curl_opts()["headers"]["x-access-token"]
        ]);
        
        $result = curl_exec($ch);

        return redirect()->to(base_url('general/TagliariSheets')); 
    }
}
