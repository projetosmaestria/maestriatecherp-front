<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;

/**
 * Compras > Conferência do recebimento: conferir o que chegou do fornecedor antes da nota de entrada (a "Separar
 * produtos" dos pedidos de compra do SAX desktop, VENDAS/SeparPedido.pas com COMP_VEND = 'C'), com as mesmas condições
 * do aplicativo: leitor ou digitação do código, quantidade da embalagem, lotes/séries, avaria com fotos, gravação
 * parcial e encerramento com o resumo das diferenças.
 *   purchase/receiving_check        busca do pedido (leitor, digitação ou modal de busca)
 *   purchase/receiving_check/:id    a conferência do pedido
 * Dados e regras na API (/conferencia_recebimento, api/services/compra/conferencia_recebimento.js), que confere de novo
 * as permissões: 028.09 Separar produtos (conferir) e 028.10 Alterar Setor durante a separação.
 */
class Receiving_check extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 028 - Pedidos
    private const PERMISSAO_CONFERIR = '028.09';
    private const PERMISSAO_SETOR = '028.10';
    private const ROTA = 'purchase/receiving_check';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Conferência do recebimento',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    /** Sem a permissão, volta para a página anterior (ou para Pedidos de compra) com a mensagem padrão. */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        if ($anterior && strpos($anterior, self::ROTA) === false) {
            return redirect()->to($anterior);
        }
        return redirect()->to(base_url(has_permission('028.01') ? 'purchase/purchase_orders' : 'modulos'));
    }

    /** Busca do pedido a conferir. */
    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONFERIR)) {
            return $negado;
        }
        $this->context['id'] = 0;
        return $this->tela();
    }

    /** Conferência do pedido. */
    public function conferir($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONFERIR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->tela();
    }

    private function tela()
    {
        $this->context['aviso_setor'] = bloqueio_permissao(self::PERMISSAO_SETOR, 'data-aviso-setor');
        $this->scripts_m[] = self::versao('/dist/js/purchase/receiving_check/principal.js');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/receiving_check/index', $this->context);
    }

    private static function versao(string $arquivo): string
    {
        return $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
    }
}
