<?php

namespace App\Controllers\Crm;

/** CRM e BI > Cadastros do CRM > Midias — Aba CRM > Cadastro > 197 - Lista de Mídias (TFRM_ConsultaMidia do desktop). */
class Midias extends CadastroCrm
{
    protected const TIPO = 'midia';
    protected const PERMISSAO = '197';
    protected const ROTA = 'crm/midias';
    protected const TABELA = 'crm_midias';
    protected const TEXTOS = ['titulo' => 'Mídias', 'singular' => 'mídia', 'novo' => 'Nova mídia', 'artigo' => 'a', 'subtitulo' => 'Canais por onde os clientes e leads chegam (Instagram, Google, feira, indicação…), usados nos eventos, no cadastro de clientes e nas vendas.'];
}
