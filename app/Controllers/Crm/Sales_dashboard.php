<?php

namespace App\Controllers\Crm;
use App\Controllers\Sales\Dashboard;

/**
 * CRM e BI > Vendas e Faturamento > Dashboard de vendas: o mesmo painel "Visão comercial" da tela inicial de
 * Vendas (GET /painel_vendas; permissões 394), sem os atalhos de cadastro de vendas. Segue o visual escolhido em
 * Dashboard::TELA_NOVA; a tela anterior fica em crm/sales_dashboard/anterior.
 */
class Sales_dashboard extends Dashboard
{
    public function index()
    {
        $this->modoCrm();
        return parent::index();
    }

    public function anterior()
    {
        $this->modoCrm();
        return parent::anterior();
    }

    private function modoCrm(): void
    {
        $this->context['pagetitle'] = 'Dashboard de vendas';
        $this->context['crm'] = true;
    }
}
