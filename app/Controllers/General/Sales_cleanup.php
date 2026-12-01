<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

/**
 * Vendas > Otimiza Orçamento, Otimiza Pedido de Venda e Otimiza Faturamento (TForm_ExcluirPed e TForm_ExcluirNotas do
 * desktop): a limpeza da base de vendas. Lista os registros com os filtros do desktop, mostra o que impede excluir
 * cada um e exclui os marcados em lotes, com o alcance do desktop. Os dados e as regras ficam na API /otimizacao.
 *
 * Permissões do desktop: 316.01 (orçamentos), 317.01 (pedidos) e 384.01 (notas fiscais).
 */
class Sales_cleanup extends BaseController
{
    private const TELAS = [
        'quotes' => ['tipo' => 'orcamento', 'permissao' => '316.01', 'titulo' => 'Otimiza Orçamento', 'view' => 'pedidos', 'js' => 'pedidos'],
        'orders' => ['tipo' => 'pedido', 'permissao' => '317.01', 'titulo' => 'Otimiza Pedido de Venda', 'view' => 'pedidos', 'js' => 'pedidos'],
        'invoices' => ['tipo' => 'notas', 'permissao' => '384.01', 'titulo' => 'Otimiza Faturamento', 'view' => 'notas', 'js' => 'notas'],
    ];

    public function quotes()
    {
        return $this->tela('quotes');
    }

    public function orders()
    {
        return $this->tela('orders');
    }

    public function invoices()
    {
        return $this->tela('invoices');
    }

    private function tela(string $chave)
    {
        $t = self::TELAS[$chave];
        if (!has_permission($t['permissao'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['permissao']));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'general/sales_cleanup') === false ? $anterior : base_url('modulos'));
        }
        helper('url');
        return view('general/sales_cleanup/' . $t['view'], [
            'pagetitle' => $t['titulo'],
            'titulo' => $t['titulo'],
            'tipo' => $t['tipo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/general/sales_cleanup/' . $t['js'] . '.js'],
        ]);
    }
}
