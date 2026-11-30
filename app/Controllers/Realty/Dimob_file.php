<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;

/**
 * Imobiliária > Imposto de renda > Dimob (arquivo da Receita) (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroDimob.pas):
 * página de geração. Os dados do declarante, a prévia e o arquivo DimobAAAA.txt vêm da API (/dimob_arquivo), que confere
 * a permissão, as empresas liberadas e as validações de novo.
 * Permissão: 461.01 (Aba Imobiliária > Imposto de Renda > 461 - Dimob), a mesma do menu do desktop.
 */
class Dimob_file extends BaseController
{
    protected $context = [];

    private const PERMISSAO = '461.01';
    private const TELA = 'realty/dimob_file';

    public function __construct() {
        $this->context = [
            'pagetitle' => 'Arquivo da Dimob',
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
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js', '/plugins/inputmask/jquery.inputmask.min.js'];
        $this->context['scripts_m'] = ['/dist/js/realty/dimob_file/index.js'];
        return view('realty/dimob_file/index', $this->context);
    }
}
