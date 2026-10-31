<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

class OpGenerator extends BaseController
{
    protected $scripts_m = [];

    public function index()
    {
        if ($negado = sem_permissao('424.02', 'ppcp/home')) {
            return $negado;
        }
        helper(['url', 'Form', 'Curl', 'Params']);

        $data = [
            'pagetitle' => 'Gerador de Ordens de Produção',
            'controller' => '\App\Controllers\Ppcp\OpGenerator',
            'method' => 'index',
            'situacoes' => get_situacoes_pedido(),
            'tipos' => get_tipos_pedido(),
            'scripts' => [
                base_url('plugins/moment/moment.min.js'),
                base_url('plugins/select2/js/select2.full.min.js')
            ],
            'scripts_m' => [
                base_url('dist/js/ppcp/op_generator.js')
            ]
        ];

        // Carrega a view correspondente
        return view('ppcp/op_generator', $data);
    }
}
