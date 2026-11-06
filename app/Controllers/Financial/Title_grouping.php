<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

/**
 * Financeiro > Recebimentos / Pagamentos > Agrupar/desmembrar (TForm_AgrupaDuplicata do desktop): junta ou divide títulos
 * em aberto em parcelas novas. Os dados e a gravação vêm da API /agrupamento_titulos/{R|P}; o cancelamento fica no menu
 * "Mais ações" das listagens de contas a receber e a pagar.
 */
class Title_grouping extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Árvore de permissões do desktop (Financeiro): 135 em Recebimentos e 136 em Pagamentos
    private const TIPOS = [
        'R' => [
            'permissao' => '135.01', 'cancelar' => '102.12', 'titulo' => 'Agrupar/desmembrar recebimentos', 'listagem' => 'financial/receipts',
            'pessoa' => 'Cliente', 'tipo' => 'Tipo de recebimento', 'rota' => 'financial/title_grouping/receipts',
        ],
        'P' => [
            'permissao' => '136.01', 'cancelar' => '115.10', 'titulo' => 'Agrupar/desmembrar pagamentos', 'listagem' => 'financial/payments',
            'pessoa' => 'Fornecedor', 'tipo' => 'Tipo de pagamento', 'rota' => 'financial/title_grouping/payments',
        ],
    ];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    public function receipts() {
        return $this->tela('R');
    }

    public function payments() {
        return $this->tela('P');
    }

    private function tela(string $tipo) {
        $t = self::TIPOS[$tipo];
        if (!has_permission($t['permissao'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['permissao']));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'title_grouping') === false ? $anterior : base_url($t['listagem']));
        }
        $this->scripts_m[] = '/dist/js/financial/title_grouping/index.js';
        $this->context['pagetitle'] = $t['titulo'];
        $this->context['tipo'] = $tipo;
        $this->context['config'] = $t;
        $this->context['titulo_inicial'] = (int) ($this->request->getGet('titulo') ?? 0);
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/title_grouping/index', $this->context);
    }
}
