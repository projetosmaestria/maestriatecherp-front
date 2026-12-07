<?php

namespace App\Controllers\Crm;

/** CRM e BI > Cadastros do CRM > Campanhas — Aba CRM > Cadastro > 196 - Lista de Campanhas (TFRM_ConsultaCampanhas do desktop). */
class Campanhas extends CadastroCrm
{
    protected const TIPO = 'campanha';
    protected const PERMISSAO = '196';
    protected const ROTA = 'crm/campanhas';
    protected const TABELA = 'crm_campanhas';
    protected const TEXTOS = ['titulo' => 'Campanhas', 'singular' => 'campanha', 'novo' => 'Nova campanha', 'artigo' => 'a', 'subtitulo' => 'Ações de marketing com período definido, que agrupam os eventos e aparecem no cadastro de clientes e nas vendas.'];
}
