<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;

/**
 * Financeiro > Pagamentos > Transação com recebimentos (encontro de contas). No desktop: menu Financeiro > Transação de
 * pagamentos com recebimentos (TFRM_ConsultaTransacaoContaPagarComContaReceber e TFRM_CadastroTransacaoPagamentoComRecebimento).
 * Junta títulos a receber de um cliente e títulos a pagar de um fornecedor e, ao efetuar, um lado baixa o outro até o
 * menor dos dois totais. Dados, gravação, efetivação e estorno pela API /transacao_recebimento.
 *
 * O desktop não pedia permissão. Como a transação baixa títulos dos dois lados, a tela pede as permissões de baixa de
 * recebimentos (102.08) e de pagamentos (115.07); o estorno, as de estorno (102.09 e 115.08), conferidas pela API.
 */
class Payment_receipt_transactions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public const PERMISSOES = ['102.08', '115.07'];
    private const TELA = 'financial/payment_receipt_transactions';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Transação com recebimentos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    /** A tela abre só com as duas permissões de baixa. */
    public static function liberada(): bool
    {
        foreach (self::PERMISSOES as $codigo) {
            if (!has_permission($codigo)) {
                return false;
            }
        }
        return true;
    }

    public function index()
    {
        if (!self::liberada()) {
            $falta = array_values(array_filter(self::PERMISSOES, fn($c) => !has_permission($c)));
            session()->setFlashdata('error_permissao', aviso_permissao($falta[0])
                . '<br><small>A transação com recebimentos baixa títulos a receber e a pagar: ela pede as permissões Baixar de Recebimentos (102.08) e de Pagamentos (115.07).</small>');
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/financial/payment_receipt_transactions/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/payment_receipt_transactions/index', $this->context);
    }
}
