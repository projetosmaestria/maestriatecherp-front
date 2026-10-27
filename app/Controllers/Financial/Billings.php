<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Billings extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    private const PERMISSAO_NOTA_ENTRADA = '032.01'; // 032 - Nota fiscal - entrada > Acessar

    public function __construct() {
        $this->styles = [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
            '/plugins/bs-stepper/css/bs-stepper.min.css',
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/bs-stepper/js/bs-stepper.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/pdfmake.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Ger. de Faturamentos",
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
        $this->scripts_m[] ='/dist/js/financial/billings/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/billings/index', $this->context);
    }

    public function type_note()
    {
        $this->context['bloqueio_nota_entrada'] = bloqueio_permissao(self::PERMISSAO_NOTA_ENTRADA);
        return view('financial/billings/type_note', $this->context);
    }

    public function entry_note(){
        if ($negado = sem_permissao(self::PERMISSAO_NOTA_ENTRADA, 'financial/billings')) {
            return $negado;
        }

        $this->styles[]= '/plugins/bs-stepper/css/bs-stepper.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/financial/billings/m_entry_note.js';
        else
            $this->scripts_m[] = '/dist/js/financial/billings/entry_note.js';

        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = curl_opts()['baseURI'];
        
        if (session()->get('mobile')) {
            return view('financial/billings/m_entry_note', $this->context);
        }
        return view('/financial/billings/entry_note', $this->context);
    }
    
    public function exit_note(){
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/financial/billings/m_exit_note.js';
        else
            $this->scripts_m[] = '/dist/js/financial/billings/exit_note.js';

        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = curl_opts()['baseURI'];
        
        if (session()->get('mobile')) {
            return view('financial/billings/m_exit_note', $this->context);
        }
        return view('/financial/billings/exit_note', $this->context);
    }


}
