<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > Mercos (força de vendas, app.mercos.com).
 *
 * param/integracoes/mercos[/empresa]: os parâmetros da integração da empresa, os mesmos da tela "Integração MERCOS" do
 * SAX desktop (acesso com ApplicationToken e CompanyToken, quem processa, produtos, estoque, tabelas de preço, clientes e
 * financeiro, pedidos e status por tipo de pedido). Os vínculos de cada cadastro (códigos na Mercos) ficam no
 * "Mais ações > Mercos" de Clientes, Fornecedores, Produtos, Formas de pagamento, Tipos de recebimento, Status e Tipos
 * de pedido (helpers/mercos_vinculo.js).
 * Permissões: 1014 - Parâmetros das integrações (.01 consultar, .03 alterar, .06 testar) ou 315 na transição.
 * A API confere de novo.
 */
class Mercos extends BaseController
{
    protected $context = [];

    private static function algumaPermissao(array $codigos): bool
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private static function bloqueioAlguma(array $codigos): string
    {
        return self::algumaPermissao($codigos) ? '' : bloqueio_permissao($codigos[0]);
    }

    /** GET param/integracoes/mercos[/empresa] */
    public function index($empresa = null)
    {
        helper(['url', 'Curl']);
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context = [
            'pagetitle' => 'Mercos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'empresa' => $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null,
            'bloqueio_alterar' => self::bloqueioAlguma(['1014.03', '315.03']),
            'bloqueio_testar' => self::bloqueioAlguma(['1014.06', '315.03']),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/param/integracoes/mercos.js'],
        ];
        return view('param/integracoes/mercos', $this->context);
    }
}
