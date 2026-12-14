<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;

/**
 * Contábil > Linhas do demonstrativo anual (no desktop as linhas eram fixas no código do relatório do ALAC,
 * u_relDemonstrativoAnualCondominio.pas): as linhas do demonstrativo, em ordem, cada uma de um tipo — contas (uma ou
 * várias somadas), líquido (soma das N linhas de contas logo acima), subtotal (todas as linhas de contas acima) ou
 * informativa (fora do total). Tudo pelo JS na API (/contabil_demonstrativo_anual/linhas), com auditoria e o histórico
 * de alterações da linha.
 *
 * Permissão: 169.03 (169 - Previsão e Realização de receitas e despesas > Configurar o demonstrativo anual); a API
 * confere de novo em cada gravação. Quem só tem a 169.02 consulta as linhas e vê o aviso ao gravar.
 */
class Annual_statement_lines extends BaseController
{
    private const PERMISSAO = '169.03';
    private const CONSULTA = '169.02';
    private const TELA = 'accounting/annual_statement_lines';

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
        return view('accounting/annual_statement_lines/index', [
            'pagetitle' => 'Linhas do demonstrativo anual',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'linha' => (int) $linha,
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/annual_statement_lines/index.js'],
        ]);
    }
}
