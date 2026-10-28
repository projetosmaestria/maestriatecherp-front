<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Dre extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            '/plugins/toastr/toastr.min.css'
        ];
        $this->scripts = [
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "DRE Gerencial",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
    }

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 149 - Análise financeira (função DRE)
    private const PERMISSAO_ACESSAR = '149.01';

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'financial/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/dre/index.js';

        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;

        return view('financial/dre/index', $this->context);
    }

}
