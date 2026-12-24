<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;

/**
 * PPCP > Apontamento direto: o terminal de chão de fábrica do SAX desktop (TFRM_CadastroOperacaoApontamento,
 * PCP/forms_cadastro/u_cadastrooperacao.pas). Lê o código de barras da operação (ou ?cod_barras=, vindo de
 * Operações/Apontamentos) e aponta pela API /apontamento/* (a mesma do aplicativo): entradas, iniciar/finalizar o
 * apontamento, pausas, apontamento manual, observações e finalização da operação, com os cronômetros do desktop.
 *
 * Permissões (Aba PPCP > Cadastro > 400 - Lista de Operações): .01 consultar (abre a tela), .10 iniciar/finalizar
 * (também entradas, pausas, observação e finalizar a operação), .11 apontamento manual, .09 excluir entradas,
 * apontamentos e pausas, .06 alterar o recurso e .07 alterar a célula da operação. Sem a permissão o botão aparece e o clique
 * mostra o aviso (data-aviso-* na .tela); a API confere de novo ao gravar.
 */
class OperationAppointment extends BaseController
{
    /** Ações da tela => permissão (data-aviso-<ação> na .tela, lido por linkPermitido/avisoPermissao no JS). */
    private const AVISOS = [
        'apontar' => '400.10',
        'manual' => '400.11',
        'excluir' => '400.09',
        'recurso' => '400.06',
        'celula' => '400.07',
    ];

    /** Tela do apontamento direto. */
    public function index()
    {
        if ($negado = sem_permissao('400.01', 'ppcp/home')) {
            return $negado;
        }
        helper(['url']);

        $versao = fn($arquivo) => base_url($arquivo) . '?v=' . (@filemtime(FCPATH . $arquivo) ?: time());
        $atributosAvisos = implode(' ', array_filter(array_map(
            fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao),
            array_keys(self::AVISOS),
            self::AVISOS
        )));

        $data = [
            'pagetitle' => 'Apontamento direto',
            'controller' => '\App\Controllers\Ppcp\OperationAppointment',
            'method' => 'index',
            'atributosAvisos' => $atributosAvisos,
            // O template passa os estilos por base_url(): caminho relativo
            'styles' => [
                'dist/css/ppcp_apontamento.css?v=' . (@filemtime(FCPATH . 'dist/css/ppcp_apontamento.css') ?: time()),
            ],
            'scripts_m' => [
                $versao('dist/js/ppcp/operation_appointment.js'),
            ],
        ];

        return view('ppcp/operation_appointment', $data);
    }
}
