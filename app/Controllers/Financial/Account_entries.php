<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;

/**
 * Financeiro > Movimentação > Novo lançamento em conta ("Movimento de Contas > Novo Lançamento" do desktop,
 * FINANCEIRO/CADMOVCONTAS.pas): crédito ou débito direto numa conta movimento, com o saldo acertado. A tela só monta
 * a página; dados, regras e gravação ficam na API (/lancamento_conta). Permissão 120.02 (a do menu do desktop).
 */
class Account_entries extends BaseController
{
    private const PERMISSAO = '120.02';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        return view('financial/account_entries/index', [
            'pagetitle' => 'Novo lançamento em conta',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'verConciliacao' => has_permission('120.01'),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/account_entries/index.js'],
        ]);
    }
}
