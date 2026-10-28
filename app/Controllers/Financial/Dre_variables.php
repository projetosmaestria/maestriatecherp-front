<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Dre_variables extends BaseController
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
            'pagetitle' => "Variáveis do DRE",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 1006 - Variáveis de DRE
    // A tela é só de consulta (as variáveis são calculadas pela API); a gravação na API exige 1006.02/.03/.04.
    private const PERMISSAO_CONSULTAR = '1006.01';

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/dre_variables'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'financial/dre_variables') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/dre_variables/index.js';
        $this->scripts_m[] = '/dist/js/helpers/filters.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/dre_variables/index', $this->context);
    }

    public function create() {
        return redirect()->to(base_url('financial/dre_variables'));
    }

    public function edit($id) {
        return redirect()->to(base_url('financial/dre_variables/view/' . $id));
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/financial/dre_variables/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('financial/dre_variables/form', $this->context);
    }

}
