<?php

namespace App\Controllers\Crm;

/**
 * CRM e BI > Cadastros > Estratégias — Aba CRM > Cadastro > 194 - Lista de Estratégias (TFRM_ConsultaEstrategia e
 * TFRM_CadastroEstrategia do desktop). Funções: .01 Visualizar, .02 Inserir, .03 Alterar, .04 Excluir, .05 Inativar.
 */
class Estrategias extends CadastroCrm
{
    protected const TIPO = 'estrategia';
    protected const PERMISSAO = '194';
    protected const ROTA = 'crm/estrategias';
    protected const TABELA = 'crm_estrategia';
    protected const FORM = 'crm/estrategias';
    public const AJUDA = 'saxweb-estrategias-e-status-de-oportunidades-do-crm';
    protected const AJUDA_ASSUNTO = 'as estratégias e os status de oportunidades do CRM';
    protected const TEXTOS = ['titulo' => 'Estratégias', 'singular' => 'estratégia', 'novo' => 'Nova estratégia', 'artigo' => 'a', 'subtitulo' => 'Sequência de fases por onde passam os leads e as oportunidades de cada empresa, do primeiro contato ao fechamento.'];
}
