<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * Controller responsavel pelas acoes do Importador de Estruturas de Produtos do PPCP.
 */
class StructureImporter extends BaseController
{
    /**
     * Exibe a tela principal do Importador de Estruturas de Produtos.
     */
    public function index()
    {
        // Carrega helpers necessarios para buscar situacoes e tipos
        helper(['url', 'Form', 'Curl', 'Params']);

        // Define as variaveis de configuracao e scripts
        $data = [
            'pagetitle' => 'Importador de Estruturas',
            'controller' => '\App\Controllers\Ppcp\StructureImporter',
            'method' => 'index',
            'situacoes' => get_situacoes_pedido(),
            'tipos' => get_tipos_pedido(),
            'scripts' => [
                base_url('plugins/moment/moment.min.js'),
                base_url('plugins/select2/js/select2.full.min.js'),
                base_url('dist/js/ppcp/mockOrders.js')
            ],
            'scripts_m' => [
                base_url('dist/js/ppcp/structure_importer.js')
            ]
        ];

        // Carrega a view correspondente
        return view('ppcp/cadastros/structure_importer', $data);
    }
}
