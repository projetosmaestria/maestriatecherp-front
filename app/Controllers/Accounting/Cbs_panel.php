<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;

/**
 * Contábil e Escrita > Relatórios gerenciais > Painel da CBS: semáforo por empresa (crítico, atenção, em dia) com os
 * motivos escritos e os blocos Buscas, Débitos, Créditos, DARF e Pagamentos, cada um com atalho para a tela já filtrada.
 * Não consulta a Receita: usa o que as buscas já gravaram. Dados e regras na API GET /painel_cbs
 * (docs/fiscal/painel_cbs.md).
 *
 * Permissão 1064: .01 Consultar. Cada bloco segue a permissão da tela de origem (1052.01 créditos, 1060.01 débitos,
 * 1063.01 pagamentos): sem ela a API devolve o bloco bloqueado e a tela mostra o cadeado com o caminho para liberar.
 */
class Cbs_panel extends BaseController
{
    private const TELA = 'accounting/cbs_panel';

    public function __construct()
    {
        helper(['url']);
    }

    public function index()
    {
        if ($negado = sem_permissao('1064.01')) {
            return $negado;
        }
        return view(self::TELA . '/index', [
            'pagetitle' => 'Painel da CBS',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => [
                '/plugins/toastr/toastr.min.css',
                '/dist/css/painel_cbs.css?' . @filemtime(FCPATH . 'dist/css/painel_cbs.css'),
            ],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/' . self::TELA . '/index.js'],
        ]);
    }
}
