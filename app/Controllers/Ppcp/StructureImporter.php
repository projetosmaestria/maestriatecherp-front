<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * PPCP > Importador de estruturas (424.02): produtos, estrutura e roteiro a partir da planilha da engenharia, para um
 * produto do pedido de venda. A API confere e grava (POST /prod_engenharia/importar/analisar e /importar), exigindo
 * também 009.02 para criar produtos e 009.03 para mudar os que já existem.
 */
class StructureImporter extends BaseController
{
    public function index()
    {
        if ($negado = sem_permissao('424.02', 'ppcp/home')) {
            return $negado;
        }
        helper('url');

        return view('ppcp/structure_importer', [
            'pagetitle' => 'Importador de estruturas',
            'controller' => '\App\Controllers\Ppcp\StructureImporter',
            'method' => 'index',
            'situacoes' => ['EA' => 'Em andamento'] + OpGenerator::SITUACOES,
            'scripts' => [...OpGenerator::scriptsGrid(), 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'],
            'scripts_m' => ['/dist/js/ppcp/structure_importer/index.js'],
        ]);
    }
}
