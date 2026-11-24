<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;

/**
 * Financeiro > Movimentação > Financiamentos e empréstimos (TForm_Emprestimo / Emprestimo.pas do desktop, permissão 124.01):
 * lança o crédito na conta movimento destino, registra os juros na conta caixa padrão (C + D) e gera as parcelas em aberto
 * no contas a pagar. As regras e gravações ficam na API /emprestimo.
 */
class Loans extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > 124 - Financiamentos/empréstimos
    private const PERMISSAO = '124.01';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Financiamentos e empréstimos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'financial/loans') === false ? $anterior : base_url('financial/payments'));
        }
        $this->scripts_m[] = '/dist/js/financial/loans/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/loans/index', $this->context);
    }
}
