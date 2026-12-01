<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;

/**
 * Imobiliária > Parâmetros gerais (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroParametrosImobiliaria.pas).
 * Configuração por empresa, sem listagem: a página carrega e grava pelo JS na API (/parametros_imobiliaria), que confere
 * a permissão, as empresas liberadas e os códigos de novo.
 * Permissão (Aba Imobiliária > Parâmetros Gerais > 460 - Parâmetros): 460.01 para consultar e gravar, como o desktop.
 */
class General_parameters extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    private const PERMISSAO = '460.01';
    private const TELA = 'realty/general_parameters';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Parâmetros gerais da Imobiliária',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/realty/general_parameters/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('realty/general_parameters/index', $this->context);
    }
}
