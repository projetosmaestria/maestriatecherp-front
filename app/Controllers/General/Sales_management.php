<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

/**
 * Venda e Faturamento > Gestão de Vendas (o grupo Gestão Vendas do desktop). Parâmetros
 * (TFRM_CadastroParametrosGestaoVendas): a quantidade múltipla para a impressão de etiquetas e o registro de contato ao
 * efetuar uma venda. Os dados e as regras ficam na API /parametros_gestao_vendas.
 *
 * Permissão: 709.01 (Parâmetros > Acessar); o desktop não conferia nenhuma ao abrir a tela.
 */
class Sales_management extends BaseController
{
    public function parametros()
    {
        if ($negado = sem_permissao('709.01')) {
            return $negado;
        }
        return view('general/sales_management/parametros', [
            'pagetitle' => 'Parâmetros da Gestão de Vendas',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/general/sales_management/parametros.js'],
        ]);
    }
}
