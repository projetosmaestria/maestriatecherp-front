<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

/**
 * Financeiro > Utilitários (u_menufinanceiro do desktop): Recalcular crédito dos clientes (132), Recalcular crédito de
 * fornecedores (133) e Recalcular saldo das contas/movimento (131). A tela confere primeiro (registros com o saldo gravado
 * diferente da soma dos lançamentos) e recalcula os escolhidos ou todos. Dados e gravação pela API /recalculo/:tipo.
 */
class Recalculations extends BaseController
{
    protected $context = [];

    private const TIPOS = [
        'clients' => [
            'api' => 'clientes', 'permissao' => '132.01', 'titulo' => 'Recalcular crédito dos clientes',
            'subtitulo' => 'Confere o saldo de crédito de cada cliente com a soma dos lançamentos de crédito e débito e corrige as diferenças.',
            'pessoa' => 'Cliente', 'relacionada' => ['financial/client_credits', 'Créditos de clientes', '123.01'],
        ],
        'providers' => [
            'api' => 'fornecedores', 'permissao' => '133.01', 'titulo' => 'Recalcular crédito de fornecedores',
            'subtitulo' => 'Confere o saldo de crédito de cada fornecedor com a soma dos lançamentos de crédito e débito e corrige as diferenças.',
            'pessoa' => 'Fornecedor', 'relacionada' => ['financial/provider_credits', 'Créditos de fornecedores', '111.01'],
        ],
        'accounts' => [
            'api' => 'contas', 'permissao' => '131.01', 'titulo' => 'Recalcular saldo das contas',
            'subtitulo' => 'Confere o saldo do sistema e o saldo conciliado de cada conta movimento com a soma dos lançamentos e corrige as diferenças.',
            'pessoa' => '', 'relacionada' => ['financial/movement_accounts', 'Contas movimento', '122.01'],
        ],
    ];

    public function __construct() {
        $this->context = [
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    public function clients() { return $this->tela('clients'); }
    public function providers() { return $this->tela('providers'); }
    public function accounts() { return $this->tela('accounts'); }

    private function tela(string $tipo) {
        $t = self::TIPOS[$tipo];
        if (!has_permission($t['permissao'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['permissao']));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'recalculations') === false ? $anterior : base_url('modulos'));
        }
        $this->context['pagetitle'] = $t['titulo'];
        $this->context['tipo'] = $tipo;
        $this->context['config'] = $t;
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/financial/recalculations/index.js'];
        return view('financial/recalculations/index', $this->context);
    }
}
