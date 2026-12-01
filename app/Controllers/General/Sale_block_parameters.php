<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;

/**
 * Venda e Faturamento > Cadastros > Parâmetros de bloqueio de vendas (TForm_ParametrosBloqueiaVenda do desktop,
 * permissão 362): o que bloqueia a venda de um cliente (cadastro, atrasos, cheques, limite de crédito, preços e grupo
 * de empresas), em que etapas da venda isso é conferido (só mensagem ou bloqueio) e o que mostrar ao bloquear.
 * Os casos que podem passar mesmo assim ficam nas Exceções de bloqueio de vendas.
 * Dados e gravação: API /bloqueio_venda (os mesmos parâmetros do SAX desktop).
 */
class Sale_block_parameters extends BaseController
{
    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > 362 - Parâmetros de bloqueio de vendas
    private const PERMISSAO = '362.01';

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'general/sale_block_parameters') === false ? $anterior : base_url('modulos'));
        }
        return view('general/sale_block_parameters/index', [
            'pagetitle'  => 'Parâmetros de bloqueio de vendas',
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => ['/plugins/toastr/toastr.min.css'],
            'scripts'    => ['/plugins/toastr/toastr.min.js'],
            'scripts_m'  => ['/dist/js/general/sale_block_parameters/index.js'],
        ]);
    }
}
