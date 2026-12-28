<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

/**
 * Vendas > Ordens de serviço: listagem no padrão de telas, comum a Pedidos, Orçamentos e OS (App\Libraries\ListagemVendas).
 * Novo, editar e visualizar continuam nas telas antigas de Vendas.
 */
class Work_orders extends BaseController
{
    public function __construct() {
        helper(['url']);
    }

    public function index() {
        return ListagemVendas::tela('os');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('os', (string) $formato, $this->request);
    }

    /** Planilha dos produtos e serviços dos registros (filtrados, selecionados ou um só), 017.64 em orçamentos. */
    public function exportarItens($formato = 'xlsx') {
        return ListagemVendas::exportarItens('os', (string) $formato, $this->request);
    }

    /** Relatório de ordens de serviço (relatorioOrdemServico.fr3 do desktop, 017.08): página, geração na hora e em segundo plano. */
    public function relatorio() {
        return \App\Libraries\RelatorioOrcamentos::pagina('os', $this->request);
    }

    public function relatorioGerar($formato = 'pdf') {
        return \App\Libraries\RelatorioOrcamentos::gerarNaHora('os', (string) $formato, $this->request);
    }

    public function relatorioAgendar() {
        return \App\Libraries\RelatorioOrcamentos::agendar('os', $this->request);
    }

    public function relatorioProcessar($id) {
        return \App\Libraries\RelatorioOrcamentos::processar('os', (int) $id);
    }
}
