<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Conciliations extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/daterangepicker/daterangepicker.css',
            '/plugins/sweetalert2-theme-bootstrap-4/bootstrap-4.min.css',
            '/plugins/toastr/toastr.min.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'
        ];
        $this->scripts = [
            '/plugins/sweetalert2/sweetalert2.all.min.js',
            '/plugins/select2/js/select2.full.min.js',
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
            'pagetitle' => "Conciliações",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > Movimento de contas >
    // 120 - Conciliação / Lançamentos (.01 Consultar; as ações são conferidas na API: .02 importar extratos,
    // .06 Conciliar, .07 Desconciliar, .10 data diferente de hoje, .12 meses anteriores ao atual)
    private const PERMISSAO_CONSULTAR = '120.01';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] = '/dist/js/financial/conciliations/index.js';

        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;

        return view('financial/conciliations/index', $this->context);
    }

    public function ofx($id = null)
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $origem = $this->request->getGet('origem');
        $isOpenFinance = ($origem === 'open_finance');

        $this->context['origem'] = $origem;
        $this->context['isOpenFinance'] = $isOpenFinance;
        $this->context['pagetitle'] = $isOpenFinance ? "Conciliação Bancária Open Finance" : "Conciliação Bancária OFX";
        $this->scripts_m[] = '/dist/js/financial/conciliations/ofx_view.js';
        $this->context['extrato_id'] = $id;

        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;

        return view('financial/conciliations/ofx', $this->context);
    }
}