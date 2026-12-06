<?php

namespace App\Controllers\Crm;

/** CRM e BI > Cadastros do CRM > Eventos — Aba CRM > Cadastro > 195 - Lista de Eventos (TFRM_ConsultaEventos do desktop). */
class Eventos extends CadastroCrm
{
    protected const TIPO = 'evento';
    protected const PERMISSAO = '195';
    protected const ROTA = 'crm/eventos';
    protected const TABELA = 'crm_eventos';
    protected const TEXTOS = ['titulo' => 'Eventos', 'singular' => 'evento', 'novo' => 'Novo evento', 'artigo' => 'o', 'subtitulo' => 'Cada ação de uma mídia (um anúncio, uma live, uma feira), com período, de onde vêm os leads do CRM e a origem de clientes e vendas.'];
}
