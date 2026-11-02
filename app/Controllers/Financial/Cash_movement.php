<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;

/**
 * Financeiro > Movimentação > Movimento de caixa/balcão (permissão 156), a tela "Meu caixa": abrir o caixa (ou
 * reabrir um fechado), ver os saldos (156.03) e o movimento do caixa aberto, transferir para outro caixa, fechar e
 * emitir o relatório (156.02) e o recibo de resumo em 80 colunas (Cash_summary::relatorio). Contrato: /caixa_balcao/meu,
 * /caixas_disponiveis, /fechados, /abrir, /:id/fechar, /:id/reabrir e /:id/transferencias na API.
 */
class Cash_movement extends BaseController
{
    protected $context = [];

    // Parâmetros > Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > 156 - Movimento de caixa
    private const ABRIR = '156.01';

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Movimento de caixa/balcão',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/financial/cash_movement/index.js'],
        ];
    }

    public function index()
    {
        if ($negado = sem_permissao(self::ABRIR, 'financial/home')) {
            return $negado;
        }
        return view('financial/cash_movement/index', $this->context);
    }
}
