<?php

namespace App\Controllers\General;

/**
 * Venda e Faturamento > Serviços > Serviços padronizados (TForm_Padronizados com Tag = 2 no desktop, permissão 015):
 * o mesmo cadastro dos padronizados de produtos, com os itens vindos do cadastro de serviços (sem unidade e sem
 * tabela de preço). Só o tipo, a rota e os textos mudam; o resto é o Standard_kits (mesmas views e scripts).
 */
class Service_kits extends Standard_kits
{
    protected const TIPO = 'S';
    protected const ROTA = 'general/service_kits';
    protected const TITULO = 'Serviços padronizados';
    protected const TELA_GRID = 'padronizados_servicos';
    protected const AJUDA = 'saxweb-servicos-padronizados';
    protected const ITEM = 'serviço';
    protected const ARQUIVO = 'servicos-padronizados';
}
