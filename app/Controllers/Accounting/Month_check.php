<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;

/**
 * Contábil e Escrita > SPED e arquivos > Conferência do mês: o que falta acertar numa empresa antes de gerar os SPEDs e fechar
 * o mês, com o link para a tela que corrige. Só leitura.
 *
 * Dados: GET /contabil_conferencia_mes/:bloco. Sem permissão própria, como a tela inicial: cada item segue a permissão da
 * tela de origem e, sem ela, continua visível com o cadeado.
 */
class Month_check extends BaseController
{
    public function index()
    {
        helper(['url']);
        return view('accounting/month_check/index', [
            'pagetitle' => 'Conferência do mês',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')],
            'scripts_m' => ['/dist/js/accounting/month_check/index.js?' . @filemtime(FCPATH . 'dist/js/accounting/month_check/index.js')],
        ]);
    }
}
