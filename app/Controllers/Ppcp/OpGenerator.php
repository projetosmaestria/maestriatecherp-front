<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * PPCP > Gerador de OPs (424.02): gera as ordens de produção a partir de um pedido de venda, pela estrutura de cada
 * produto. Os dados e a gravação ficam na API (GET /prod_engenharia/arvore, POST /prod_engenharia/gerar_op).
 */
class OpGenerator extends BaseController
{
    // Situações do pedido que aceitam produção (services/ppcp/ordem_producao.js da API, como o desktop)
    public const SITUACOES = ['AI' => 'Pedido', 'AP' => 'Aprovado parcial', 'FP' => 'Faturado parcial', 'FI' => 'Faturado integral', 'BM' => 'Baixa manual'];

    public function index()
    {
        if ($negado = sem_permissao('424.02', 'ppcp/home')) {
            return $negado;
        }
        helper('url');

        return view('ppcp/op_generator', [
            'pagetitle' => 'Gerador de OPs',
            'controller' => '\App\Controllers\Ppcp\OpGenerator',
            'method' => 'index',
            'situacoes' => self::SITUACOES,
            'scripts' => self::scriptsGrid(),
            'scripts_m' => ['/dist/js/ppcp/op_generator/index.js'],
        ]);
    }

    /** Scripts da grid de escolha do pedido (ppcp/includes/escolha_pedido), usados também pelo Importador de estruturas. */
    public static function scriptsGrid(): array
    {
        return [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
        ];
    }
}
