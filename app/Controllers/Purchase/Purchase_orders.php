<?php

namespace App\Controllers\Purchase;

/**
 * Compras > Pedidos de compra (028): a aba Pedidos da consulta de orçamentos e pedidos de compra do desktop
 * (VENDAS/ORCA_PED_COMPRA.pas, RadioButton2Click) — pedidos aprovados, aprovados em parte, faturados em parte,
 * finalizados, baixados e os cancelados que já eram pedido. Mesma tela, endpoint e JS dos orçamentos
 * (Purchase_quotes), parametrizados pelo tipo: permissões 028 (.01 Consultar, .03 Relatórios, .04 Visualizar),
 * filtros salvos e colunas da grid próprios (tela "pedidos_compra") e período pela data do pedido.
 * Pedido não é criado nem alterado aqui: nasce de um orçamento aprovado ou finalizado.
 */
class Purchase_orders extends Purchase_quotes
{
    protected $tipo = 'pedido';
}
