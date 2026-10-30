<?php

namespace App\Controllers\Crm;
use App\Controllers\Sales\Dashboard_sellers;

/**
 * CRM e BI > Vendas e Faturamento > Dashboard de vendedores: a mesma tela de Vendas > Dashboards > Dashboard
 * Vendedores (permissão 721.01), aberta no menu do CRM e BI.
 */
class Sellers_dashboard extends Dashboard_sellers
{
    public function index()
    {
        if ($negado = sem_permissao('721.01', 'crm/home')) {
            return $negado;
        }
        return parent::index();
    }
}
