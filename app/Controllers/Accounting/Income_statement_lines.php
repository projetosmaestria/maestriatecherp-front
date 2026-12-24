<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;

/**
 * Contábil > Linhas do DRE contábil: as linhas do DRE em ordem, cada uma de contas (somadas) ou subtotal (soma das linhas
 * de contas acima). Um cadastro para todas as empresas. Tudo pelo JS na API (/contabil_dre/linhas), com auditoria.
 *
 * Permissão: 167.06 (167 - Relatório Balancete > Configurar o DRE contábil); a API confere de novo em cada gravação.
 * Quem só tem a 167.05 consulta as linhas e vê o aviso ao gravar.
 */
class Income_statement_lines extends BaseController
{
    private const PERMISSAO = '167.06';
    private const CONSULTA = '167.05';
    private const TELA = 'accounting/income_statement_lines';

    public function __construct()
    {
        helper(['url']);
    }

    /** Lista e edição das linhas; com $linha (link do Log de usuário), abre essa linha. */
    public function index($linha = 0)
    {
        if (!has_permission(self::PERMISSAO) && !has_permission(self::CONSULTA)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/income_statement_lines/index', [
            'pagetitle' => 'Linhas do DRE contábil',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'linha' => (int) $linha,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/income_statement_lines/index.js'],
        ]);
    }
}
