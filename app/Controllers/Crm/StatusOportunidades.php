<?php

namespace App\Controllers\Crm;

/**
 * CRM e BI > Configurações > Status de oportunidades — 1049 - Status de oportunidades (código do Maestria ERP: no desktop
 * a tela TFRM_ConsultaStatusOportunidade não tinha permissão). Funções: .01 Consultar, .02 Novo, .03 Alterar,
 * .04 Excluir, .05 Relatórios.
 */
class StatusOportunidades extends CadastroCrm
{
    protected const TIPO = 'status_oportunidade';
    protected const PERMISSAO = '1049';
    protected const ROTA = 'crm/status_oportunidades';
    protected const TABELA = 'status_oportunidade_crm';
    protected const FORM = 'crm/status_oportunidades';
    protected const EXPORTAR = '05';
    public const AJUDA = 'saxweb-estrategias-e-status-de-oportunidades-do-crm';
    protected const AJUDA_ASSUNTO = 'as estratégias e os status de oportunidades do CRM';
    protected const TEXTOS = ['titulo' => 'Status de oportunidades', 'singular' => 'status', 'novo' => 'Novo status', 'artigo' => 'o', 'subtitulo' => 'Situação de cada oportunidade (em andamento, ganha, perdida…), com a cor que aparece nas listas e se ela encerra a oportunidade.'];
}
