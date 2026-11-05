<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;

/**
 * Financeiro > Cadastros > Talões de cheques (SAX desktop: FINANCEIRO/CadCheq.pas).
 * Só monta a página; a prévia e a gravação são feitas pelo JS na API (/talao_cheque), que confere a permissão de novo.
 */
class Check_books extends BaseController
{
    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 109 - Talão de cheques
    private const PERMISSAO = '109.01';

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }

        return view('financial/check_books/form', [
            'pagetitle' => 'Talões de cheques',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/check_books/index.js'],
        ]);
    }
}
