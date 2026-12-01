<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * PPCP > Etiquetas: impressão avulsa das etiquetas das operações de uma ordem de produção (mesma função do app).
 * Abre a OP pelo ID da produção (ou pelo código de barras da operação), mostra as operações para marcar e envia a
 * etiqueta de cada uma para a impressora de rede cadastrada na célula de trabalho do usuário logado
 * (POST /celula_trabalho/impressora/imprimir da API; o endereço nunca vem da tela).
 * Permissão: 400.08 (Imprimir etiquetas). Ler as operações da OP exige também 400.01, conferida pela API.
 */
class OperationLabels extends BaseController
{
    public function index()
    {
        if ($negado = sem_permissao('400.08', 'ppcp/home')) {
            return $negado;
        }
        helper(['url', 'Form']);

        $js = 'dist/js/ppcp/operation_labels.js';
        $data = [
            'pagetitle' => 'Etiquetas',
            'controller' => '\App\Controllers\Ppcp\OperationLabels',
            'method' => 'index',
            'scripts_m' => [
                base_url($js . '?v=' . (file_exists(FCPATH . $js) ? filemtime(FCPATH . $js) : time())),
            ],
        ];

        return view('ppcp/operation_labels', $data);
    }
}
