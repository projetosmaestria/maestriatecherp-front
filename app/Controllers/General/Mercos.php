<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

/**
 * Venda e Faturamento > Integração Mercos (o grupo Integração Mercos do desktop): Produtos (TFrmProdutosMercos), os
 * produtos cadastrados na Mercos com saldo e preço, separados entre os que existem no Maestria ERP e os que não existem. Os
 * dados e as regras ficam na API /mercos; a sincronização continua no SAX desktop.
 *
 * Permissão: 433.11 (Integrações Maestria ERP > Sincronizar Dados Mercos); o desktop não conferia nenhuma nesta tela.
 */
class Mercos extends BaseController
{
    private const PERMISSAO = '433.11';

    public function produtos()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('general/mercos/produtos', [
            'pagetitle' => 'Produtos Mercos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/toastr/toastr.min.js',
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            ],
            'scripts_m' => ['/dist/js/general/mercos/produtos.js'],
        ]);
    }
}
