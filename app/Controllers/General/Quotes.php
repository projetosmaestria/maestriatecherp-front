<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

/**
 * Vendas > Orçamentos: listagem no padrão de telas, comum a Pedidos, Orçamentos e OS (App\Libraries\ListagemVendas).
 * Novo, editar e visualizar continuam nas telas antigas de Vendas.
 */
class Quotes extends BaseController
{
    public function __construct() {
        helper(['url']);
    }

    public function index() {
        return ListagemVendas::tela('orcamentos');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('orcamentos', (string) $formato, $this->request);
    }
}
