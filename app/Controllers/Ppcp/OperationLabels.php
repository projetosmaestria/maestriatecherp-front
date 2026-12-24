<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * PPCP > Etiquetas: impressão da etiqueta da ordem de produção (uma por OP, não por etapa; a mesma do aplicativo).
 * Abre a OP pelo número, pela busca ou pelo código de barras de uma operação e envia a etiqueta para a impressora
 * cadastrada na célula de trabalho do usuário logado (POST /celula_trabalho/impressora/imprimir da API; o endereço da
 * impressora nunca vem da tela).
 * Permissões: 400.08 (Imprimir etiquetas) para abrir a tela; a API pede 424.01 para ler a OP e 400.01 para achar a OP
 * pelo código de barras da operação.
 */
class OperationLabels extends BaseController
{
    public function index()
    {
        if ($negado = sem_permissao('400.08', 'ppcp/home')) {
            return $negado;
        }
        helper(['url']);

        $versao = fn($arquivo) => $arquivo . '?v=' . (@filemtime(FCPATH . $arquivo) ?: time());
        $data = [
            'pagetitle' => 'Etiquetas',
            'controller' => '\App\Controllers\Ppcp\OperationLabels',
            'method' => 'index',
            // O template passa os estilos por base_url(): caminho relativo
            'styles' => [
                $versao('dist/css/ppcp_apontamento.css'),
            ],
            'scripts_m' => [
                base_url($versao('dist/js/ppcp/operation_labels.js')),
            ],
        ];

        return view('ppcp/operation_labels', $data);
    }
}
