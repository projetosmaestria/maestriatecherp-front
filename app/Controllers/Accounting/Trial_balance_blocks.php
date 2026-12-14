<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;

/**
 * Contábil > Blocos do resumo do balancete (SAX desktop: CONTABIL/forms_cadastro/u_cadastroContasResumo.pas): os blocos
 * do resumo, em ordem, cada um com a operação no resultado (soma, subtrai ou não entra), a linha de diferença mostrada
 * depois dele e as contas do plano contábil. Tudo pelo JS na API (/contabil_resumo_balancete/blocos), com auditoria e o
 * histórico de alterações do bloco.
 *
 * Permissão: 167.03 (167 - Relatório Balancete > Configurar o resumo); a API confere de novo em cada gravação.
 */
class Trial_balance_blocks extends BaseController
{
    private const PERMISSAO = '167.03';
    private const TELA = 'accounting/trial_balance_blocks';

    public function __construct()
    {
        helper(['url']);
    }

    /** Lista e edição dos blocos; com $bloco (link do Log de usuário), abre esse bloco. */
    public function index($bloco = 0)
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/trial_balance_blocks/index', [
            'pagetitle' => 'Blocos do resumo do balancete',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'bloco' => (int) $bloco,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/trial_balance_blocks/index.js'],
        ]);
    }
}
