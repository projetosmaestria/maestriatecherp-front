<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Parâmetros > Parâmetros da API (SAX desktop: uFrmConsultaParametroAPISAX.pas e uFrmParametrosAPISAX.pas).
 * Tokens de acesso à API Maestria ERP com as permissões por recurso, as liberações (empresas, marcas, fornecedores, setores,
 * centros de custo), a fila de integração e o faturamento de pedido de compra. A listagem e o formulário são feitos
 * pelo JS na API (/parametros_api), que confere as permissões de novo; aqui ficam só as páginas.
 *
 * Permissão 470 (API Maestria ERP): .01 Acessar, .02 Novo, .03 Alterar, .04 Excluir.
 */
class Api_parameters extends BaseController
{
    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];

    private const PERMISSAO = ['acessar' => '470.01', 'novo' => '470.02', 'alterar' => '470.03', 'excluir' => '470.04'];
    private const TELA = 'param/api_parameters';

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Parâmetros da API',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    /** Redireciona com o aviso quando falta a permissão da função; null quando pode. */
    private function semPermissao(string $funcao = 'acessar')
    {
        $codigo = self::PERMISSAO[$funcao];
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        $volta = $funcao === 'acessar' || !has_permission(self::PERMISSAO['acessar']) ? base_url('modulos') : base_url(self::TELA);
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : $volta);
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/param/api_parameters/index.js';
        return $this->tela('param/api_parameters/index');
    }

    public function create()
    {
        return $this->semPermissao('novo') ?? $this->formulario();
    }

    public function edit($id)
    {
        return $this->semPermissao('alterar') ?? $this->formulario((int) $id);
    }

    public function view($id)
    {
        return $this->semPermissao() ?? $this->formulario((int) $id);
    }

    private function formulario(?int $id = null)
    {
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        $this->scripts_m[] = '/dist/js/param/api_parameters/form.js';
        return $this->tela('param/api_parameters/form');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
